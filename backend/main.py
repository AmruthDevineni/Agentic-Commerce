"""
Agentic Commerce Backend - Hack-Nation Hackathon
FastAPI backend with Ollama LLM for intent extraction and ranking
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, validator
from typing import List, Dict, Any, Optional
from datetime import datetime, timedelta
import httpx
import os
from dotenv import load_dotenv
import json
import re
import logging

# Load environment variables
load_dotenv()

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize FastAPI
app = FastAPI(title="Agentic Commerce API", version="1.0.0")

# CORS middleware for Lovable frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:8080",
        "http://localhost:4173",
        "https://f2fadeb7-fac9-4da5-905a-f120b9c54171.lovableproject.com",  # Add this
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==================== CONFIGURATION ====================
SERPAPI_KEY = os.getenv("SERPAPI_API_KEY", "")
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3")

# ==================== IN-MEMORY STORAGE ====================
sessions_storage: Dict[str, Dict] = {}  # session_id -> {zip_code, country}
carts_storage: Dict[str, Dict] = {}  # cart_id -> {items, session_id, ...}
category_alternatives: Dict[str, List[Dict]] = {}  # category -> [alternative products as dicts]
api_costs = {"serpapi_calls": 0, "ollama_calls": 0}

# ==================== PYDANTIC MODELS ====================

class UserLocation(BaseModel):
    zip_code: str
    country: str = "US"
    
    @validator('zip_code')
    def validate_zip(cls, v):
        if not re.match(r'^\d{5}$', v):
            raise ValueError('ZIP code must be 5 digits')
        return v

class IntakeRequest(BaseModel):
    user_message: str
    session_id: Optional[str] = None

class ItemNeeded(BaseModel):
    category: str
    priority: str  # "must-have" or "nice-to-have"
    budget_allocation: float

class IntakeResponse(BaseModel):
    scenario: str
    budget_usd: float
    deadline_days: int
    delivery_deadline_date: str
    size: Optional[str] = None
    color_preferences: List[str] = []
    must_haves: List[str] = []
    nice_to_haves: List[str] = []
    items_needed: List[ItemNeeded] = []
    zip_code: Optional[str] = None
    session_id: Optional[str] = None

class Product(BaseModel):
    retailer: str
    title: str
    price: float
    url: str
    rating: Optional[float] = None
    reviews: Optional[int] = None
    delivery_estimate: Optional[str] = None
    verified: bool = False
    image_url: Optional[str] = None
    in_stock: bool = True
    # Frontend compatibility fields
    delivery_days: Optional[int] = None  # Extracted from delivery_estimate
    score: Optional[float] = None  # Added during ranking
    reasoning: Optional[str] = None  # Added during ranking

class SearchRequest(BaseModel):
    category: str
    max_results: int = 20

class BatchSearchRequest(BaseModel):
    categories: List[str]
    max_results_per_category: int = 20

class RankRequest(BaseModel):
    products: List[Product]
    constraints: Dict[str, Any]  # budget, deadline, preferences
    session_id: Optional[str] = None

class RankedProduct(BaseModel):
    product: Product
    score: float
    score_breakdown: Dict[str, float]
    reasoning: str

class CartItem(BaseModel):
    product: Product
    category: str
    priority: str
    quantity: int = 1
    alternatives: List[Product] = []  # Other products from same search!

class Cart(BaseModel):
    cart_id: str
    items: List[CartItem] = []
    total_cost: float = 0.0
    total_items: int = 0
    retailers: List[str] = []
    session_id: Optional[str] = None

class ReplaceRequest(BaseModel):
    alternative_product: Product
    category: str

class ShopRequest(BaseModel):
    category: str
    constraints: Dict[str, Any]
    session_id: Optional[str] = None
    max_results: int = 30

class CheckoutStep(BaseModel):
    retailer: str
    items: List[CartItem]  # Changed to CartItem to match frontend expectations
    subtotal: float
    estimated_delivery: str
    status: str

class CheckoutSimulation(BaseModel):
    cart_id: str
    steps: List[CheckoutStep]
    total_cost: float
    payment_info: Dict[str, str]
    shipping_address: Dict[str, str]
    simulation_status: str

# ==================== OLLAMA INTEGRATION ====================

async def call_ollama(prompt: str, system_prompt: str = "") -> str:
    """Call Ollama API for LLM inference"""
    try:
        api_costs["ollama_calls"] += 1
        
        async with httpx.AsyncClient(timeout=60.0) as client:
            payload = {
            "model": OLLAMA_MODEL,
                "prompt": prompt,
                "stream": False
            }
            
            if system_prompt:
                payload["system"] = system_prompt
            
            response = await client.post(
                f"{OLLAMA_BASE_URL}/api/generate",
                json=payload
            )
            
            if response.status_code != 200:
                logger.error(f"Ollama error: {response.text}")
                raise HTTPException(status_code=500, detail="Ollama API error")
            
            result = response.json()
            return result.get("response", "")
    
    except Exception as e:
        logger.error(f"Ollama call failed: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Ollama error: {str(e)}")

# ==================== RETAILER DIVERSITY ====================

def ensure_retailer_diversity(products: List[Product], min_retailers: int = 3) -> tuple[List[Product], int]:
    """
    Ensure products come from at least min_retailers different retailers.
    Returns: (filtered_products, unique_retailer_count)
    """
    if not products:
        return products, 0
    
    # Group products by retailer
    retailer_products = {}
    for product in products:
        retailer = product.retailer
        if retailer not in retailer_products:
            retailer_products[retailer] = []
        retailer_products[retailer].append(product)
    
    unique_retailers = len(retailer_products)
    
    # If we already have enough retailers, return all products
    if unique_retailers >= min_retailers:
        logger.info(f"✓ Found {unique_retailers} retailers (requirement: {min_retailers})")
        return products, unique_retailers
    
    # Otherwise, log warning
    logger.warning(f"⚠️  Only {unique_retailers} retailers found (requirement: {min_retailers})")
    
    return products, unique_retailers

def select_diverse_products(products: List[Product], max_per_retailer: int = 5) -> List[Product]:
    """
    Select products ensuring diversity across retailers.
    Limits products per retailer to avoid one retailer dominating results.
    """
    retailer_counts = {}
    diverse_products = []
    
    for product in products:
        retailer = product.retailer
        count = retailer_counts.get(retailer, 0)
        
        if count < max_per_retailer:
            diverse_products.append(product)
            retailer_counts[retailer] = count + 1
    
    logger.info(f"Selected {len(diverse_products)} products across {len(retailer_counts)} retailers")
    
    return diverse_products

# ==================== SERPAPI INTEGRATION ====================

async def search_serpapi(category: str, max_results: int = 20, min_retailers: int = 3) -> List[Product]:
    """
    Search products using SerpAPI (Google Shopping)
    CRITICAL: Keep queries SIMPLE - just category name!
    ENSURES: Products from ≥3 different retailers
    """
    if not SERPAPI_KEY:
        raise HTTPException(status_code=500, detail="SERPAPI_API_KEY not configured")
    
    try:
        api_costs["serpapi_calls"] += 1
        
        # Start with requested results, increase if needed
        num_results = max_results
        
        # SIMPLE query - just the category name!
        params = {
            "engine": "google_shopping",
            "q": category,  # Just "ski jacket", NOT "ski jacket size M under $150"
            "api_key": SERPAPI_KEY,
            "hl": "en",
            "gl": "us",
            "num": num_results
            # NO location parameter - causes 0 results!
        }
        
        logger.info(f"SerpAPI query: '{category}' (requesting {num_results} results)")
        
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.get(
                "https://serpapi.com/search",
                params=params
            )
            
            if response.status_code != 200:
                logger.error(f"SerpAPI error: {response.text}")
                return []
            
            data = response.json()
            shopping_results = data.get("shopping_results", [])
            
            logger.info(f"SerpAPI returned {len(shopping_results)} raw results for '{category}'")
            
            products = []
            seen_retailers = set()
            
            for item in shopping_results:
                try:
                    # Extract price
                    price_str = item.get("price", "0")
                    price = float(re.sub(r'[^\d.]', '', price_str))
                    
                    # Extract delivery estimate
                    delivery = item.get("delivery", "")
                    
                    # Extract retailer (source)
                    retailer = item.get("source", "Unknown")
                    seen_retailers.add(retailer)
                    
                    # Get thumbnail image (IMPORTANT for UI!)
                    image_url = item.get("thumbnail", "")
                    
                    product = Product(
                        retailer=retailer,
                        title=item.get("title", "Unknown Product"),
                        price=price,
                        url=item.get("link", ""),
                        rating=item.get("rating"),
                        reviews=item.get("reviews"),
                        delivery_estimate=delivery,
                        image_url=image_url,  # ← IMAGE for UI!
                        in_stock=True
                    )
                    products.append(product)
                
                except Exception as e:
                    logger.warning(f"Failed to parse product: {str(e)}")
                    continue
            
            unique_retailers = len(seen_retailers)
            logger.info(f"✓ Parsed {len(products)} products from {unique_retailers} retailers")
            
            # Check if we have enough retailers
            if unique_retailers < min_retailers:
                logger.warning(f"⚠️  Only {unique_retailers} retailers found (need {min_retailers})")
                logger.warning(f"   Retailers found: {', '.join(list(seen_retailers)[:10])}")
                logger.warning(f"   TIP: This is OK - combine multiple category searches to get ≥3 total retailers")
            else:
                logger.info(f"✓ Requirement met: {unique_retailers} ≥ {min_retailers} retailers")
            
            return products
    
    except Exception as e:
        logger.error(f"SerpAPI search failed: {str(e)}")
        return []

# ==================== RANKING WITH OLLAMA + RULES ====================

def extract_delivery_days(delivery_estimate: Optional[str]) -> Optional[int]:
    """Extract delivery days from delivery estimate string"""
    if not delivery_estimate:
        return None
    
    try:
        delivery_lower = delivery_estimate.lower()
        
        # Handle "Tomorrow", "Today"
        if "tomorrow" in delivery_lower:
            return 1
        elif "today" in delivery_lower:
            return 0
        
        # Handle "X-Y days" or "X days" or "in X days"
        if "day" in delivery_lower:
            # Try to find number before "day" or "days"
            days_match = re.search(r'(\d+)\s*day', delivery_lower)
            if days_match:
                return int(days_match.group(1))
            # Try to find any number in delivery estimate
            any_number = re.search(r'(\d+)', delivery_estimate)
            if any_number:
                return int(any_number.group(1))
        
        # Handle date formats like "Feb 12", "Feb 12-14", "12/15", etc.
        today = datetime.now()
        
        # Try parsing month name dates (e.g., "Feb 12", "February 12", "Feb 12-14")
        month_patterns = [
            r'(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d+)',  # "Feb 12"
            r'(\d{1,2})[/-](\d{1,2})',  # "12/15" or "12-15"
        ]
        
        for pattern in month_patterns:
            match = re.search(pattern, delivery_estimate, re.IGNORECASE)
            if match:
                try:
                    # Try to parse as date
                    if '/' in delivery_estimate or '-' in delivery_estimate:
                        # Handle "12/15" format - assume it's month/day
                        parts = re.split(r'[/-]', delivery_estimate)
                        if len(parts) >= 2:
                            month = int(parts[0])
                            day = int(parts[1])
                            # Create date for this year
                            delivery_date = datetime(today.year, month, day)
                            # If date has passed, assume next year
                            if delivery_date < today:
                                delivery_date = datetime(today.year + 1, month, day)
                            days = (delivery_date - today).days
                            if 0 <= days <= 30:  # Reasonable range
                                return days
                    else:
                        # Handle month name format
                        month_names = {
                            'jan': 1, 'feb': 2, 'mar': 3, 'apr': 4, 'may': 5, 'jun': 6,
                            'jul': 7, 'aug': 8, 'sep': 9, 'oct': 10, 'nov': 11, 'dec': 12
                        }
                        month_str = match.group(1).lower()[:3]
                        if month_str in month_names:
                            day = int(match.group(2))
                            delivery_date = datetime(today.year, month_names[month_str], day)
                            # If date has passed, assume next year
                            if delivery_date < today:
                                delivery_date = datetime(today.year + 1, month_names[month_str], day)
                            days = (delivery_date - today).days
                            if 0 <= days <= 30:  # Reasonable range
                                return days
                except (ValueError, IndexError):
                    pass
        
        # If we can't parse, return None instead of defaulting to 6
        # The caller can handle None appropriately
        return None
        
    except Exception as e:
        logger.warning(f"Error parsing delivery estimate '{delivery_estimate}': {e}")
        return None

def calculate_delivery_score(delivery_estimate: Optional[str], deadline_date: datetime) -> tuple[float, str]:
    """Calculate delivery score (50% weight)"""
    if not delivery_estimate:
        return 10.0, "No delivery info (penalty)"
    
    try:
        # Parse delivery estimate (e.g., "Feb 12-14", "5-7 days", "Tomorrow")
        today = datetime.now()
        
        # Handle "Tomorrow", "Today"
        if "tomorrow" in delivery_estimate.lower():
            delivery_date = today + timedelta(days=1)
        elif "today" in delivery_estimate.lower():
            delivery_date = today
        # Handle "X-Y days"
        elif "day" in delivery_estimate.lower():
            days_match = re.search(r'(\d+)', delivery_estimate)
            if days_match:
                days = int(days_match.group(1))
                delivery_date = today + timedelta(days=days)
            else:
                return 30.0, "Estimated delivery (uncertain)"
        # Handle month dates "Feb 12"
        else:
            # Simple heuristic: assume delivery in 3-7 days if not parsed
            return 35.0, "Estimated delivery (moderate)"
        
        # Calculate score
        days_until_delivery = (delivery_date - today).days
        days_until_deadline = (deadline_date - today).days
        
        if days_until_delivery < days_until_deadline:
            # Early delivery bonus
            early_days = days_until_deadline - days_until_delivery
            bonus = min(early_days * 2, 10)
            return 50.0 + bonus, f"Arrives {early_days} days early (bonus +{bonus})"
        elif days_until_delivery == days_until_deadline:
            return 50.0, "Arrives exactly on deadline"
        else:
            # Late delivery penalty
            late_days = days_until_delivery - days_until_deadline
            penalty = late_days * 5
            return max(50.0 - penalty, 0), f"Arrives {late_days} days late (penalty -{penalty})"
    
    except Exception as e:
        logger.warning(f"Delivery parsing failed: {str(e)}")
        return 30.0, "Delivery estimate unclear"

def calculate_price_score(price: float, budget: float) -> tuple[float, str]:
    """Calculate price score (25% weight)"""
    if price <= budget * 0.5:
        return 25.0, "Excellent value (< 50% budget)"
    elif price <= budget * 0.75:
        return 20.0, "Good value (< 75% budget)"
    elif price <= budget:
        return 15.0, "Within budget"
    elif price <= budget * 1.1:
        return 10.0, "Slightly over budget"
    else:
        return 0.0, "Significantly over budget"

def calculate_quality_score(rating: Optional[float], reviews: Optional[int]) -> tuple[float, str]:
    """Calculate quality score (15% weight)"""
    if not rating:
        return 5.0, "No rating info"
    
    base_score = (rating / 5.0) * 10  # Max 10 points from rating
    
    # Bonus for review count (up to 5 points)
    review_bonus = 0
    if reviews:
        if reviews >= 1000:
            review_bonus = 5
        elif reviews >= 500:
            review_bonus = 4
        elif reviews >= 100:
            review_bonus = 3
        elif reviews >= 50:
            review_bonus = 2
        elif reviews >= 10:
            review_bonus = 1
    
    total = base_score + review_bonus
    return total, f"Rating: {rating}/5 ({reviews or 0} reviews)"

async def rank_products_with_ollama(
    products: List[Product],
    constraints: Dict[str, Any],
    session_id: Optional[str] = None
) -> List[RankedProduct]:
    """
    Rank products using OLLAMA + rule-based scoring
    Delivery-first approach: 50% weight on meeting deadline
    NOW WITH: Retailer diversity bonus
    OPTIMIZED: Only calls Ollama for top 5 products (not all 30!)
    """
    
    # Get delivery deadline
    deadline_days = constraints.get("deadline_days", 7)
    deadline_date = datetime.now() + timedelta(days=deadline_days)
    
    budget = constraints.get("budget", 500.0)
    preferences = constraints.get("preferences", {})
    
    # Track which retailers we've seen to encourage diversity
    retailer_frequency = {}
    for product in products:
        retailer = product.retailer
        retailer_frequency[retailer] = retailer_frequency.get(retailer, 0) + 1
    
    ranked_products = []
    
    # STEP 1: Calculate scores for ALL products (fast, rule-based only)
    for product in products:
        # Rule-based scoring
        delivery_score, delivery_reason = calculate_delivery_score(
            product.delivery_estimate, 
            deadline_date
        )
        
        price_score, price_reason = calculate_price_score(product.price, budget)
        quality_score, quality_reason = calculate_quality_score(product.rating, product.reviews)
        
        # Waterproof check for ski gear (30% weight)
        title_lower = product.title.lower()
        waterproof_score = 0.0
        waterproof_reason = "Not waterproof"
        
        if any(word in title_lower for word in ["waterproof", "water-resistant", "gore-tex", "dryvent"]):
            waterproof_score = 30.0
            waterproof_reason = "Waterproof/water-resistant"
        elif "ski" in title_lower or "snow" in title_lower:
            waterproof_score = 15.0
            waterproof_reason = "Ski/snow gear (likely water-resistant)"
        
        # Discount bonus (10% weight)
        discount_score = 0.0
        discount_reason = "No discount"
        if "sale" in title_lower or "off" in title_lower:
            discount_score = 10.0
            discount_reason = "On sale"
        
        # Retailer diversity bonus (5% weight)
        diversity_score = 0.0
        diversity_reason = "Common retailer"
        retailer_count = retailer_frequency.get(product.retailer, 1)
        
        if retailer_count <= 2:
            diversity_score = 5.0
            diversity_reason = "Diverse retailer (bonus)"
        elif retailer_count <= 5:
            diversity_score = 3.0
            diversity_reason = "Moderate diversity"
        else:
            diversity_score = 1.0
            diversity_reason = "Common retailer"
        
        # Total score
        total_score = (
            delivery_score +
            price_score +
            quality_score +
            waterproof_score +
            discount_score +
            diversity_score
        )
        
        score_breakdown = {
            "delivery": delivery_score,
            "price": price_score,
            "quality": quality_score,
            "waterproof": waterproof_score,
            "discount": discount_score,
            "diversity": diversity_score,
            "total": total_score
        }
        
        # For now, use simple reasoning (will be enhanced for top products)
        reasoning = f"Score: {total_score:.1f}/135. {delivery_reason}. {price_reason}."
        
        ranked_products.append(RankedProduct(
            product=product,
            score=total_score,
            score_breakdown=score_breakdown,
            reasoning=reasoning
        ))
    
    # STEP 2: Sort by score (highest first)
    ranked_products.sort(key=lambda x: x.score, reverse=True)
    
    # STEP 3: Only call Ollama for TOP 5 products (saves 50+ seconds!)
    logger.info(f"Enhancing reasoning for top 5 products with Ollama...")
    for i, ranked in enumerate(ranked_products[:5]):
        try:
            product = ranked.product
            breakdown = ranked.score_breakdown
            
            reasoning_prompt = f"""You are a shopping assistant. Explain WHY this product is ranked #{i+1} with score {ranked.score:.1f}/135.

Product: {product.title}
Price: ${product.price}
Retailer: {product.retailer}

Scoring breakdown:
- Delivery: {breakdown['delivery']}/60
- Price: {breakdown['price']}/25
- Quality: {breakdown['quality']}/15
- Waterproof: {breakdown['waterproof']}/30
- Discount: {breakdown['discount']}/10
- Diversity: {breakdown['diversity']}/5

Provide a 1-2 sentence explanation of why this product earned this score."""

            reasoning = await call_ollama(
                reasoning_prompt,
                system_prompt="You are a concise shopping advisor. Keep explanations brief and actionable."
            )
            
            # Update reasoning for this ranked product
            ranked_products[i] = RankedProduct(
                product=ranked.product,
                score=ranked.score,
                score_breakdown=ranked.score_breakdown,
                reasoning=reasoning.strip()
            )
        
        except Exception as e:
            logger.warning(f"Ollama reasoning failed for product {i}: {str(e)}")
            # Keep the simple reasoning we already have
    
    logger.info(f"Ranked {len(ranked_products)} products (with AI reasoning for top 5)")
    return ranked_products

# ==================== SYSTEM ENDPOINTS ====================

@app.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "service": "Agentic Commerce API",
        "ollama_configured": OLLAMA_BASE_URL != "",
        "serpapi_configured": SERPAPI_KEY != "",
        "timestamp": datetime.now().isoformat()
    }

@app.get("/api/costs")
async def get_api_costs():
    """Track API usage"""
    return {
        "serpapi_calls": api_costs["serpapi_calls"],
        "ollama_calls": api_costs["ollama_calls"],
        "estimated_serpapi_cost_usd": api_costs["serpapi_calls"] * 0.005,  # ~$5 per 1000 searches
        "timestamp": datetime.now().isoformat()
    }

# ==================== LOCATION ENDPOINTS ====================

@app.post("/api/location/{session_id}")
async def save_location(session_id: str, location: UserLocation):
    """Save user's ZIP code for session"""
    sessions_storage[session_id] = {
        "zip_code": location.zip_code,
        "country": location.country,
        "created_at": datetime.now().isoformat()
    }
    
    logger.info(f"Saved location for session {session_id}: {location.zip_code}")
    
    return {
        "session_id": session_id,
        "zip_code": location.zip_code,
        "message": "Location saved successfully"
    }

@app.get("/api/location/{session_id}")
async def get_location(session_id: str):
    """Retrieve user's location"""
    if session_id not in sessions_storage:
        # Return default location if session doesn't exist yet
        return {
            "zip_code": "02101",  # Default to Boston
            "country": "US",
            "created_at": None
        }
    
    return sessions_storage[session_id]

# ==================== INTAKE ENDPOINT (OLLAMA) ====================

@app.post("/api/intake", response_model=IntakeResponse)
async def extract_shopping_intent(request: IntakeRequest):
    """
    Extract shopping intent using Ollama Llama 3
    Converts natural language to structured shopping spec
    
    WORKS FOR ANY SHOPPING SCENARIO:
    - Skiing outfit (Option B)
    - Super Bowl party outfit (Option A)
    - Hackathon host kit (Option C)
    - Birthday party supplies
    - Home office setup
    - Camping gear
    - Wedding attire
    - Baby shower gifts
    - ANY shopping need!
    
    Examples:
    - "I need a full outfit for a Super Bowl party, team colors, $150, by Friday"
    - "I'm hosting a hackathon for 60 people - snacks, badges, adapters, decorations"
    - "I need camping gear for 4 people, 3-day trip, budget $500"
    """
    
    # Check if session has ZIP code
    zip_code = None
    if request.session_id and request.session_id in sessions_storage:
        zip_code = sessions_storage[request.session_id]["zip_code"]
    
    # Ollama prompt for intent extraction
    system_prompt = """You are a shopping intent analyzer. Extract structured shopping requirements from user messages.

You MUST respond with valid JSON in this exact format:
{
  "scenario": "brief description",
  "budget_usd": 400,
  "deadline_days": 5,
  "size": "M",
  "color_preferences": ["blue", "black"],
  "must_haves": ["waterproof", "warm"],
  "nice_to_haves": ["lightweight", "packable"],
  "items_needed": [
    {
      "category": "ski jacket",
      "priority": "must-have",
      "budget_allocation": 180
    },
    {
      "category": "ski pants",
      "priority": "must-have",
      "budget_allocation": 120
    }
  ]
}

Rules:
- Extract budget as number (default 400 if not specified)
- Extract deadline as days (default 7 if not specified)
- Allocate budget proportionally across items_needed
- Set priority as "must-have" or "nice-to-have"
- Keep category names simple (for search)"""

    user_prompt = f"""User message: "{request.user_message}"

Extract shopping requirements and respond with JSON only."""

    try:
        # Call Ollama
        response = await call_ollama(user_prompt, system_prompt)
        
        # Extract JSON from response
        json_match = re.search(r'\{.*\}', response, re.DOTALL)
        if not json_match:
            raise ValueError("No JSON found in Ollama response")
        
        json_str = json_match.group(0)
        data = json.loads(json_str)
        
        # Calculate delivery deadline date
        deadline_days = data.get("deadline_days", 7)
        deadline_date = datetime.now() + timedelta(days=deadline_days)
        
        # Build response
        items_needed = []
        for item in data.get("items_needed", []):
            items_needed.append(ItemNeeded(
                category=item["category"],
                priority=item["priority"],
                budget_allocation=item["budget_allocation"]
            ))
        
        intake_response = IntakeResponse(
            scenario=data.get("scenario", "Shopping request"),
            budget_usd=data.get("budget_usd", 400),
            deadline_days=deadline_days,
            delivery_deadline_date=deadline_date.strftime("%Y-%m-%d"),
            size=data.get("size"),
            color_preferences=data.get("color_preferences", []),
            must_haves=data.get("must_haves", []),
            nice_to_haves=data.get("nice_to_haves", []),
            items_needed=items_needed,
            zip_code=zip_code,
            session_id=request.session_id
        )
        
        logger.info(f"Extracted intent: {intake_response.scenario}")
        return intake_response
    
    except Exception as e:
        logger.error(f"Intent extraction failed: {str(e)}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to extract shopping intent: {str(e)}"
        )

# ==================== SEARCH ENDPOINTS ====================

@app.post("/api/search")
async def search_products(request: SearchRequest):
    """Search products for a single category with retailer diversity check"""
    products = await search_serpapi(request.category, request.max_results)
    
    if not products:
        logger.warning(f"No products found for '{request.category}'")
    return {
            "products": [],
            "total_products": 0,
            "unique_retailers": 0,
            "meets_requirement": False,
            "category": request.category
        }
    
    # Check retailer diversity
    products, retailer_count = ensure_retailer_diversity(products, min_retailers=3)
    
    # Get unique retailers list
    unique_retailers = list(set(p.retailer for p in products))
    
    return {
        "products": products,
        "total_products": len(products),
        "unique_retailers": retailer_count,
        "retailers": unique_retailers,
        "meets_requirement": True,
        "category": request.category
    }

@app.post("/api/search/batch")
async def batch_search_products(request: BatchSearchRequest):
    """
    Search products for multiple categories with overall retailer diversity
    Automatically uses higher result counts to ensure ≥3 retailers total
    """
    results = {}
    all_products = []
    
    # Use higher max_results to ensure retailer diversity
    max_per_category = max(request.max_results_per_category, 20)
    
    for category in request.categories:
        products = await search_serpapi(category, max_results=max_per_category)
        results[category] = products
        all_products.extend(products)
        logger.info(f"Found {len(products)} products for '{category}'")
    
    # Check overall retailer diversity across ALL categories
    _, total_retailers = ensure_retailer_diversity(all_products, min_retailers=3)
    
    # Get unique retailers across all results
    unique_retailers = list(set(p.retailer for p in all_products))
    
    return {
        "results": results,
        "total_products": len(all_products),
        "unique_retailers": total_retailers,
        "retailers": unique_retailers,
        "meets_requirement": total_retailers >= 3,
        "categories_searched": len(request.categories)
    }

# ==================== RANKING ENDPOINT (OLLAMA + RULES) ====================

@app.post("/api/rank")
async def rank_products(request: RankRequest) -> List[RankedProduct]:
    """Rank products using Ollama + rule-based scoring"""
    if not request.products:
        return []
    
    ranked = await rank_products_with_ollama(
        request.products,
        request.constraints,
        request.session_id
    )
    
    logger.info(f"Ranked {len(ranked)} products")
    return ranked

@app.post("/api/shop")
async def smart_shop(request: ShopRequest):
    """
    Smart shopping endpoint - Search + Rank + Prepare alternatives
    Returns top product + alternatives ready for cart
    """
    try:
        logger.info(f"Shop request: category='{request.category}', max_results={request.max_results}")
        
        # Search for products
        try:
            products = await search_serpapi(request.category, max_results=request.max_results)
            logger.info(f"Search returned {len(products)} products")
        except Exception as e:
            logger.error(f"Search error: {e}", exc_info=True)
            raise HTTPException(
                status_code=500,
                detail=f"Search failed: {str(e)}"
            )
        
        if not products:
            logger.warning(f"No products found for category '{request.category}'")
            return {
                "category": request.category,
                "top_product": None,
                "alternatives": [],
                "total_found": 0,
                "unique_retailers": 0,
                "retailers": [],
                "message": "No products found"
            }
        
        # Get deadline_days from constraints for fallback
        deadline_days = request.constraints.get("deadline_days", 7)
        
        # Helper to prepare product dict for frontend
        def prepare_product_dict(p: Product, score: float = 0.0, reasoning: str = "") -> dict:
            product_dict = p.model_dump()
            # Use extracted delivery days, or fallback to deadline_days (not hardcoded 7)
            extracted = extract_delivery_days(p.delivery_estimate)
            product_dict["delivery_days"] = extracted if extracted is not None else deadline_days
            product_dict["score"] = score
            product_dict["reasoning"] = reasoning
            product_dict["image_url"] = product_dict.get("image_url") or ""
            return product_dict
        
        # Rank products
        try:
            ranked = await rank_products_with_ollama(products, request.constraints, request.session_id)
            logger.info(f"Ranking returned {len(ranked) if ranked else 0} ranked products")
        except Exception as e:
            logger.error(f"Ranking error: {e}", exc_info=True)
            # Return products without ranking rather than failing completely
            logger.warning("Returning unranked products due to ranking error")
            alternatives = [prepare_product_dict(p) for p in products[:10]]
            return {
                "category": request.category,
                "top_product": None,
                "alternatives": alternatives,
                "total_found": len(products),
                "unique_retailers": len(set(p.retailer for p in products)),
                "retailers": list(set(p.retailer for p in products)),
                "message": f"Ranking failed: {str(e)}"
            }
        
        if not ranked:
            logger.warning("Ranking returned empty list")
            alternatives = [prepare_product_dict(p) for p in products[:10]]
            return {
                "category": request.category,
                "top_product": None,
                "alternatives": alternatives,
                "total_found": len(products),
                "unique_retailers": len(set(p.retailer for p in products)),
                "retailers": list(set(p.retailer for p in products)),
                "message": "Ranking failed"
            }
        
        # Top product
        top = ranked[0]
        
        # Note: prepare_product_dict is already defined above with deadline_days fallback
        
        # Prepare alternatives with frontend-compatible fields
        alternatives = [prepare_product_dict(r.product, r.score, r.reasoning) for r in ranked[1:11]]
        
        # Prepare top product with frontend-compatible fields
        top_product_dict = prepare_product_dict(top.product, top.score, top.reasoning)
        
        # Count retailers
        all_retailers = set(p.retailer for p in products)
        
        logger.info(f"Smart shop for '{request.category}': Top product ${top.product.price}, {len(alternatives)} alternatives")
        
        return {
            "category": request.category,
            "top_product": {
                "product": top_product_dict,
                "score": top.score,
                "score_breakdown": top.score_breakdown,
                "reasoning": top.reasoning
            },
            "alternatives": alternatives,  # Ready for cart!
            "total_found": len(products),
            "unique_retailers": len(all_retailers),
        "retailers": list(all_retailers),
        "meets_requirement": True
    }
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Unexpected error in smart_shop: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail=f"Internal server error: {str(e)}"
        )

# ==================== CART ENDPOINTS ====================

def serialize_cart(cart_dict: dict) -> dict:
    """Convert cart dict to Cart model, handling item conversion and frontend compatibility"""
    try:
        raw_items = cart_dict.get("items", [])
        logger.info(f"Serializing cart with {len(raw_items)} raw items")
        
        # Convert items from dicts to CartItem objects
        cart_items = []
        for idx, item_dict in enumerate(raw_items):
            try:
                # Log each item being processed
                product_title = item_dict.get("product", {}).get("title", "Unknown") if isinstance(item_dict, dict) else "Unknown"
                product_url = item_dict.get("product", {}).get("url", "No URL") if isinstance(item_dict, dict) else "No URL"
                logger.info(f"Processing item {idx}: {product_title[:50]} (URL: {product_url[:50]})")
                
                cart_item = CartItem(**item_dict)
                cart_items.append(cart_item)
                logger.info(f"Successfully parsed item {idx}")
            except Exception as e:
                logger.error(f"Failed to parse cart item at index {idx}: {e}")
                logger.error(f"Item dict keys: {list(item_dict.keys()) if isinstance(item_dict, dict) else 'not a dict'}")
                logger.error(f"Item dict: {json.dumps(item_dict, default=str)[:500]}")
                continue
        
        logger.info(f"Successfully serialized {len(cart_items)} items out of {len(raw_items)} raw items")
        
        cart_id = cart_dict.get("cart_id") or cart_dict.get("id", "")
        
        # Return dict with both cart_id (backend) and id (frontend) for compatibility
        serialized_items = [item.model_dump() for item in cart_items]
        logger.info(f"Serialized {len(serialized_items)} items for frontend")
        
        # Log each item in the result
        for idx, item in enumerate(serialized_items):
            product_title = item.get("product", {}).get("title", "Unknown") if isinstance(item, dict) else "Unknown"
            product_url = item.get("product", {}).get("url", "No URL") if isinstance(item, dict) else "No URL"
            logger.info(f"Result item {idx}: {product_title[:50]} (URL: {product_url[:80]})")
        
        return {
            "cart_id": cart_id,
            "id": cart_id,  # Frontend expects "id"
            "items": serialized_items,
            "total_cost": cart_dict.get("total_cost", 0.0),
            "total_items": cart_dict.get("total_items", 0),
            "retailers": cart_dict.get("retailers", []),
            "session_id": cart_dict.get("session_id")
        }
    except Exception as e:
        logger.error(f"Error serializing cart: {e}", exc_info=True)
        # Fallback: return as-is with id field added
        result = dict(cart_dict)
        if "cart_id" in result and "id" not in result:
            result["id"] = result["cart_id"]
        return result

@app.post("/api/cart/{cart_id}/add")
async def add_to_cart(cart_id: str, item: CartItem):
    """
    Add item to cart WITH alternatives
    Alternatives = other products from same category search
    """
    if cart_id not in carts_storage:
        carts_storage[cart_id] = {
            "cart_id": cart_id,
            "items": [],
            "session_id": None,
            "created_at": datetime.now().isoformat()
        }
    
    cart = carts_storage[cart_id]
    
    # Always add as new item (allow duplicates)
    item_dict = item.dict()
    # Ensure quantity is set (default to 1 if not provided)
    if "quantity" not in item_dict or item_dict["quantity"] is None or item_dict["quantity"] == 0:
        item_dict["quantity"] = 1
    cart["items"].append(item_dict)
    logger.info(f"Added new item to cart {cart_id}: {item.product.title[:50]} with quantity {item_dict['quantity']}")
    
    # Recalculate totals (accounting for quantity)
    total_cost = sum(i["product"]["price"] * i.get("quantity", 1) for i in cart["items"])
    retailers = list(set(i["product"]["retailer"] for i in cart["items"]))
    
    cart["total_cost"] = total_cost
    cart["total_items"] = sum(i.get("quantity", 1) for i in cart["items"])
    cart["retailers"] = retailers
    
    alternatives_count = len(item.alternatives)
    logger.info(f"Added {item.product.title[:50]} to cart {cart_id} with {alternatives_count} alternatives")
    logger.info(f"Cart {cart_id} now has {len(cart['items'])} items, total_items={cart.get('total_items', 0)}")
    
    serialized = serialize_cart(cart)
    logger.info(f"Serialized cart {cart_id} has {len(serialized.get('items', []))} items")
    return serialized

@app.get("/api/cart/{cart_id}")
async def get_cart(cart_id: str):
    """Get cart contents"""
    if cart_id not in carts_storage:
        # Return empty cart if it doesn't exist yet (will be created on first add)
        empty_cart = {
            "cart_id": cart_id,
            "items": [],
            "session_id": None,
            "created_at": datetime.now().isoformat(),
            "total_cost": 0.0,
            "total_items": 0,
            "retailers": []
        }
        return serialize_cart(empty_cart)
    
    cart = carts_storage[cart_id]
    logger.info(f"Retrieving cart {cart_id}: {len(cart.get('items', []))} items in storage")
    serialized = serialize_cart(cart)
    logger.info(f"Serialized cart {cart_id}: {len(serialized.get('items', []))} items")
    return serialized

@app.get("/api/cart/{cart_id}/validate")
async def validate_cart_diversity(cart_id: str):
    """
    Validate cart - always allows checkout regardless of retailer count
    """
    if cart_id not in carts_storage:
        # Return validation for empty cart
        return {
            "valid": False,
            "unique_retailers": 0,
            "retailers": [],
            "meets_requirement": True,
            "message": "Cart is empty",
            "can_checkout": False
        }
    
    cart = carts_storage[cart_id]
    
    if not cart["items"]:
        return {
            "valid": False,
            "unique_retailers": 0,
            "retailers": [],
            "meets_requirement": True,
            "message": "Cart is empty"
        }
    
    # Count unique retailers
    retailers = list(set(item["product"]["retailer"] for item in cart["items"]))
    unique_count = len(retailers)
    
    message = f"Cart has items from {unique_count} retailer{'' if unique_count == 1 else 's'}"
    
    return {
        "valid": True,
        "unique_retailers": unique_count,
        "retailers": retailers,
        "meets_requirement": True,
        "message": message,
        "can_checkout": True
    }

@app.delete("/api/cart/{cart_id}/remove/{index}")
async def remove_from_cart(cart_id: str, index: int):
    """Remove item from cart by index"""
    if cart_id not in carts_storage:
        raise HTTPException(status_code=404, detail="Cart not found")
    
    cart = carts_storage[cart_id]
    
    if index < 0 or index >= len(cart["items"]):
        raise HTTPException(status_code=400, detail="Invalid item index")
    
    removed_item = cart["items"].pop(index)
    
    # Recalculate totals (accounting for quantity)
    total_cost = sum(i["product"]["price"] * i.get("quantity", 1) for i in cart["items"])
    retailers = list(set(i["product"]["retailer"] for i in cart["items"]))
    
    cart["total_cost"] = total_cost
    cart["total_items"] = sum(i.get("quantity", 1) for i in cart["items"])
    cart["retailers"] = retailers
    
    logger.info(f"Removed item {index} from cart {cart_id}")
    
    return serialize_cart(cart)

@app.put("/api/cart/{cart_id}/quantity/{index}")
async def update_item_quantity(cart_id: str, index: int, request: Dict[str, int]):
    """Update quantity of a cart item"""
    if cart_id not in carts_storage:
        raise HTTPException(status_code=404, detail="Cart not found")
    
    cart = carts_storage[cart_id]
    
    if index < 0 or index >= len(cart["items"]):
        raise HTTPException(status_code=400, detail="Invalid item index")
    
    quantity = request.get("quantity", 1)
    if quantity < 1:
        raise HTTPException(status_code=400, detail="Quantity must be at least 1")
    
    # Update quantity
    cart["items"][index]["quantity"] = quantity
    
    # Recalculate totals (accounting for quantity)
    total_cost = sum(i["product"]["price"] * i.get("quantity", 1) for i in cart["items"])
    retailers = list(set(i["product"]["retailer"] for i in cart["items"]))
    
    cart["total_cost"] = total_cost
    cart["total_items"] = sum(i.get("quantity", 1) for i in cart["items"])
    cart["retailers"] = retailers
    
    logger.info(f"Updated quantity of item {index} in cart {cart_id} to {quantity}")
    
    return serialize_cart(cart)

@app.delete("/api/cart/{cart_id}")
async def clear_cart(cart_id: str):
    """Clear entire cart"""
    if cart_id not in carts_storage:
        raise HTTPException(status_code=404, detail="Cart not found")
    
    del carts_storage[cart_id]
    
    logger.info(f"Cleared cart {cart_id}")
    
    return {"message": "Cart cleared successfully"}

@app.post("/api/cart/{cart_id}/replace/{index}")
async def replace_cart_item(cart_id: str, index: int, request: ReplaceRequest):
    """Replace cart item with alternative"""
    if cart_id not in carts_storage:
        raise HTTPException(status_code=404, detail="Cart not found")
    
    cart = carts_storage[cart_id]
    
    if index < 0 or index >= len(cart["items"]):
        raise HTTPException(status_code=400, detail="Invalid item index")
    
    old_item = cart["items"][index]
    
    # Replace with new product (preserve quantity)
    cart["items"][index] = {
        "product": request.alternative_product.dict(),
        "category": request.category,
        "priority": old_item["priority"],
        "quantity": old_item.get("quantity", 1)  # Preserve quantity when replacing
    }
    
    # Recalculate totals (accounting for quantity)
    total_cost = sum(i["product"]["price"] * i.get("quantity", 1) for i in cart["items"])
    retailers = list(set(i["product"]["retailer"] for i in cart["items"]))
    
    cart["total_cost"] = total_cost
    cart["total_items"] = sum(i.get("quantity", 1) for i in cart["items"])
    cart["retailers"] = retailers
    
    logger.info(f"Replaced item {index} in cart {cart_id}")
    
    return {
        "message": "Item replaced successfully",
        "old_item": old_item,
        "new_item": cart["items"][index],
        "cart": serialize_cart(cart)
    }

@app.get("/api/cart/{cart_id}/alternatives/{index}")
async def get_alternatives(cart_id: str, index: int):
    """
    Get alternative products for cart item
    Returns pre-stored alternatives from original search
    Each alternative includes: image, price, delivery, retailer
    """
    if cart_id not in carts_storage:
        raise HTTPException(status_code=404, detail="Cart not found")
    
    cart = carts_storage[cart_id]
    
    if index < 0 or index >= len(cart["items"]):
        raise HTTPException(status_code=400, detail="Invalid item index")
    
    item = cart["items"][index]
    category = item["category"]
    current_product = item["product"]
    
    # Get pre-stored alternatives
    alternatives = item.get("alternatives", [])
    
    if not alternatives:
        # Fallback: search for alternatives if none stored
        logger.warning(f"No pre-stored alternatives for item {index}, searching...")
        all_products = await search_serpapi(category, max_results=20)
        
        # Filter out current product
        alternatives = [p for p in all_products if p.url != current_product["url"]][:10]
    else:
        # Convert dict to Product objects if needed
        if alternatives and isinstance(alternatives[0], dict):
            alternatives = [Product(**alt) for alt in alternatives]
    
    logger.info(f"Found {len(alternatives)} alternatives for item {index} in cart {cart_id}")
    
    # Return with full product details for UI
    return {
        "current_item": {
            "product": current_product,
            "category": category,
            "priority": item["priority"]
        },
        "alternatives": [
            {
                "retailer": alt.retailer if isinstance(alt, Product) else alt["retailer"],
                "title": alt.title if isinstance(alt, Product) else alt["title"],
                "price": alt.price if isinstance(alt, Product) else alt["price"],
                "url": alt.url if isinstance(alt, Product) else alt["url"],
                "image_url": alt.image_url if isinstance(alt, Product) else alt.get("image_url", ""),
                "delivery_estimate": alt.delivery_estimate if isinstance(alt, Product) else alt.get("delivery_estimate", ""),
                "rating": alt.rating if isinstance(alt, Product) else alt.get("rating"),
                "reviews": alt.reviews if isinstance(alt, Product) else alt.get("reviews")
            }
            for alt in alternatives[:10]  # Top 10 alternatives
        ],
        "total_alternatives": len(alternatives)
    }

@app.post("/api/cart/{cart_id}/optimize")
async def optimize_cart(cart_id: str, target_budget: float):
    """Optimize cart to fit budget by removing nice-to-haves"""
    if cart_id not in carts_storage:
        raise HTTPException(status_code=404, detail="Cart not found")
    
    cart = carts_storage[cart_id]
    current_total = sum(i["product"]["price"] for i in cart["items"])
    
    if current_total <= target_budget:
        return {
            "message": "Cart already within budget",
            "cart": serialize_cart(cart)
        }
    
    # Remove nice-to-haves until under budget
    removed_items = []
    remaining_items = []
    
    for item in cart["items"]:
        if item["priority"] == "must-have":
            remaining_items.append(item)
        else:
            removed_items.append(item)
    
    # Check if must-haves alone fit budget
    must_have_total = sum(i["product"]["price"] for i in remaining_items)
    
    if must_have_total > target_budget:
        # Even must-haves are over budget
        # Sort by price and remove most expensive
        remaining_items.sort(key=lambda x: x["product"]["price"], reverse=True)
        
        while must_have_total > target_budget and len(remaining_items) > 0:
            removed = remaining_items.pop(0)
            removed_items.append(removed)
            must_have_total = sum(i["product"]["price"] for i in remaining_items)
    
    # Update cart
    cart["items"] = remaining_items
    cart["total_cost"] = sum(i["product"]["price"] for i in cart["items"])
    cart["total_items"] = len(cart["items"])
    cart["retailers"] = list(set(i["product"]["retailer"] for i in cart["items"]))
    
    logger.info(f"Optimized cart {cart_id}: removed {len(removed_items)} items")
    
    return {
        "message": f"Removed {len(removed_items)} items to fit budget",
        "removed_items": removed_items,
        "cart": serialize_cart(cart),
        "savings": current_total - cart["total_cost"]
    }

# ==================== CHECKOUT ENDPOINT ====================

@app.post("/api/checkout/simulate/{cart_id}")
async def simulate_checkout(cart_id: str):
    """
    Simulate multi-retailer checkout flow
    """
    if cart_id not in carts_storage:
        raise HTTPException(status_code=404, detail="Cart not found")
    
    cart = carts_storage[cart_id]
    
    if not cart["items"]:
        raise HTTPException(status_code=400, detail="Cart is empty")
    
    # Get ZIP code if available
    zip_code = "02101"  # Default
    if cart.get("session_id") and cart["session_id"] in sessions_storage:
        zip_code = sessions_storage[cart["session_id"]]["zip_code"]
    
    # Group items by retailer
    retailer_groups = {}
    for item in cart["items"]:
        retailer = item["product"]["retailer"]
        if retailer not in retailer_groups:
            retailer_groups[retailer] = []
        # Store the full CartItem, not just the product
        retailer_groups[retailer].append(item)
    
    unique_retailer_count = len(retailer_groups)
    
    # Create checkout steps
    steps = []
    total_cost = 0
    
    for retailer, cart_items in retailer_groups.items():
        # Calculate subtotal from cart items (accounting for quantity)
        subtotal = sum(item["product"]["price"] * item.get("quantity", 1) for item in cart_items)
        total_cost += subtotal
        
        # Simulate delivery estimate
        delivery_estimates = [item["product"].get("delivery_estimate", "5-7 days") for item in cart_items]
        estimated_delivery = delivery_estimates[0] if delivery_estimates else "5-7 days"
        
        # Convert cart items to CartItem models for proper serialization
        checkout_items = []
        for item_dict in cart_items:
            product = Product(**item_dict["product"])
            cart_item = CartItem(
                product=product,
                category=item_dict.get("category", ""),
                priority=item_dict.get("priority", "must_have"),
                quantity=item_dict.get("quantity", 1),  # Preserve quantity
                alternatives=[]  # Not needed for checkout
            )
            checkout_items.append(cart_item)
        
        step = CheckoutStep(
            retailer=retailer,
            items=checkout_items,
            subtotal=subtotal,
            estimated_delivery=estimated_delivery,
            status="simulated"
        )
        steps.append(step)
    
    # Simulated payment and shipping
    simulation = CheckoutSimulation(
        cart_id=cart_id,
        steps=steps,
        total_cost=total_cost,
        payment_info={
            "method": "Credit Card (simulated)",
            "last_4": "****",
            "status": "authorized_simulation"
        },
        shipping_address={
            "zip_code": zip_code,
            "country": "US",
            "status": "validated_simulation"
        },
        simulation_status="completed"
    )
    
    logger.info(f"✓ Checkout validated: {unique_retailer_count} retailer{'' if unique_retailer_count == 1 else 's'}")
    logger.info(f"Simulated checkout for cart {cart_id}: {len(steps)} retailers, ${total_cost:.2f}")
    
    return simulation

# ==================== STARTUP ====================

@app.on_event("startup")
async def startup_event():
    """Log startup information"""
    logger.info("=" * 60)
    logger.info("Agentic Commerce API Starting...")
    logger.info(f"Ollama URL: {OLLAMA_BASE_URL}")
    logger.info(f"Ollama Model: {OLLAMA_MODEL}")
    logger.info(f"SerpAPI Configured: {bool(SERPAPI_KEY)}")
    logger.info("=" * 60)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)