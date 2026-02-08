# main.py - MINIMAL VERSION WITH SERPAPI DEBUGGING
import os
import re
import json
import logging
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
from collections import defaultdict

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger("agentic-commerce")

load_dotenv()

app = FastAPI(title="Agentic Commerce")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Simple models
class UserLocation(BaseModel):
    zip_code: str
    country: str = "US"

class Product(BaseModel):
    retailer: str
    title: str
    price: float
    url: str
    rating: Optional[float] = None
    reviews: Optional[int] = None

class SearchRequest(BaseModel):
    category: str
    size: str
    budget_usd: float
    max_results: int = 8

# Storage
user_locations = {}
carts = {}

@app.get("/health")
def health():
    return {
        "status": "ok",
        "services": {
            "serpapi": "configured" if os.getenv("SERPAPI_API_KEY") else "missing"
        }
    }

@app.post("/api/location/{session_id}")
def save_location(session_id: str, location: UserLocation):
    user_locations[session_id] = location
    logger.info(f"Saved ZIP {location.zip_code} for {session_id}")
    return {"message": "Saved", "zip_code": location.zip_code}

@app.get("/api/location/{session_id}")
def get_location(session_id: str):
    if session_id not in user_locations:
        raise HTTPException(404, "Not found")
    return user_locations[session_id].model_dump()

@app.post("/api/intake")
def intake(request: dict):
    """Simple intake - just returns structure"""
    deadline = (datetime.now() + timedelta(days=5)).strftime('%Y-%m-%d')
    
    return {
        "scenario": "ski_outfit",
        "budget_usd": 400,
        "deadline_days": 5,
        "delivery_deadline_date": deadline,
        "size": "M",
        "items_needed": [
            {"category": "ski jacket", "priority": "must_have", "budget_allocation": 150},
            {"category": "ski pants", "priority": "must_have", "budget_allocation": 120},
            {"category": "ski gloves", "priority": "must_have", "budget_allocation": 40},
        ],
        "original_message": request.get("message", "")
    }

@app.post("/api/search")
async def search(req: SearchRequest):
    """MINIMAL SEARCH WITH MAXIMUM DEBUGGING"""
    
    api_key = os.getenv("SERPAPI_API_KEY")
    if not api_key:
        raise HTTPException(500, "SERPAPI_API_KEY missing in .env")
    
    # VERY SIMPLE QUERY
    query = req.category
    
    logger.info("="*70)
    logger.info(f"SEARCH REQUEST RECEIVED")
    logger.info(f"Category: {req.category}")
    logger.info(f"Budget: {req.budget_usd}")
    logger.info(f"Query to use: {query}")
    logger.info("="*70)
    
    params = {
        "engine": "google_shopping",
        "q": query,
        "api_key": api_key,
        "hl": "en",
        "gl": "us",
    }
    
    logger.info(f"SerpAPI URL: https://serpapi.com/search.json")
    logger.info(f"SerpAPI Params (without key): {json.dumps({k:v for k,v in params.items() if k != 'api_key'}, indent=2)}")
    
    try:
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.get("https://serpapi.com/search.json", params=params)
            
            logger.info(f"SerpAPI Response Status: {response.status_code}")
            
            if response.status_code != 200:
                logger.error(f"SerpAPI returned status {response.status_code}")
                logger.error(f"Response text: {response.text[:500]}")
                raise HTTPException(500, f"SerpAPI error: {response.status_code}")
            
            data = response.json()
            
            # LOG EVERYTHING ABOUT THE RESPONSE
            logger.info(f"SerpAPI Response Type: {type(data)}")
            logger.info(f"SerpAPI Response Keys: {list(data.keys())}")
            
            # Check for errors
            if "error" in data:
                logger.error(f"SerpAPI ERROR IN RESPONSE: {data['error']}")
                raise HTTPException(500, f"SerpAPI error: {data['error']}")
            
            # Get shopping results
            shopping_results = data.get("shopping_results")
            logger.info(f"shopping_results type: {type(shopping_results)}")
            logger.info(f"shopping_results length: {len(shopping_results) if shopping_results else 'None'}")
            
            if not shopping_results:
                logger.warning("⚠️  SerpAPI returned empty shopping_results!")
                logger.info("Full SerpAPI response:")
                logger.info(json.dumps(data, indent=2)[:2000])
                
                # Return empty but valid response
                return {
                    "query": query,
                    "count": 0,
                    "retailers_found": [],
                    "products": [],
                    "debug": {
                        "serp_response_keys": list(data.keys()),
                        "has_shopping_results": "shopping_results" in data,
                        "shopping_results_value": shopping_results
                    }
                }
            
            # Log first result
            if len(shopping_results) > 0:
                logger.info("First SerpAPI result:")
                logger.info(json.dumps(shopping_results[0], indent=2)[:500])
            
            # Process products
            products = []
            for i, item in enumerate(shopping_results[:req.max_results]):
                logger.info(f"\nProcessing item {i}:")
                logger.info(f"  Title: {item.get('title', 'MISSING')}")
                logger.info(f"  Price (extracted_price): {item.get('extracted_price')}")
                logger.info(f"  Source: {item.get('source', 'MISSING')}")
                logger.info(f"  Link: {item.get('link', 'MISSING')[:60] if item.get('link') else 'MISSING'}")
                
                # Normalize
                title = item.get("title")
                retailer = item.get("source") or item.get("merchant") or "Unknown"
                price = item.get("extracted_price")
                url = item.get("link")
                
                if not title:
                    logger.warning(f"  ❌ Skipped: No title")
                    continue
                if price is None:
                    logger.warning(f"  ❌ Skipped: No price")
                    continue
                if not url:
                    logger.warning(f"  ❌ Skipped: No URL")
                    continue
                
                logger.info(f"  ✓ Valid product")
                
                products.append(Product(
                    retailer=str(retailer),
                    title=str(title),
                    price=float(price),
                    url=str(url),
                    rating=float(item.get("rating")) if item.get("rating") else None,
                    reviews=int(item.get("reviews")) if item.get("reviews") else None
                ))
            
            logger.info(f"\n{'='*70}")
            logger.info(f"SEARCH RESULTS SUMMARY:")
            logger.info(f"  SerpAPI raw results: {len(shopping_results)}")
            logger.info(f"  Products normalized: {len(products)}")
            logger.info(f"{'='*70}\n")
            
            retailers = sorted(list(set(p.retailer for p in products)))
            
            return {
                "query": query,
                "count": len(products),
                "retailers_found": retailers,
                "products": [p.model_dump() for p in products],
                "debug": {
                    "serp_raw_count": len(shopping_results),
                    "normalized_count": len(products)
                }
            }
            
    except httpx.HTTPError as e:
        logger.error(f"HTTP Error calling SerpAPI: {e}")
        raise HTTPException(500, str(e))
    except Exception as e:
        logger.error(f"Search error: {e}", exc_info=True)
        raise HTTPException(500, str(e))

@app.post("/api/rank")
def rank(request: dict):
    """Simple ranking"""
    products = request.get("products", [])
    
    scored = []
    for p in products:
        score = 50 if p.get("price", 999) <= request.get("budget_usd", 0) else 20
        if p.get("rating"):
            score += p["rating"] * 5
        
        scored.append({
            "product": p,
            "score": score,
            "rank": 0
        })
    
    scored.sort(key=lambda x: x["score"], reverse=True)
    for i, item in enumerate(scored, 1):
        item["rank"] = i
    
    return {
        "mode_used": "rules",
        "top_picks": scored[:3],
        "all_scored": scored
    }

# Simple cart endpoints
@app.post("/api/cart/{cart_id}/add")
def add_cart(cart_id: str, request: dict):
    if cart_id not in carts:
        carts[cart_id] = {"items": [], "total": 0}
    
    carts[cart_id]["items"].append(request.get("product"))
    carts[cart_id]["total"] += request.get("product", {}).get("price", 0)
    
    return carts[cart_id]

@app.get("/api/cart/{cart_id}")
def get_cart(cart_id: str):
    return carts.get(cart_id, {"items": [], "total": 0})

@app.post("/api/checkout/simulate/{cart_id}")
def checkout(cart_id: str):
    cart = carts.get(cart_id, {"items": [], "total": 0})
    return {
        "steps": [{"retailer": "Test", "items": cart["items"], "subtotal": cart["total"], "action": "fill_form", "estimated_time_seconds": 60}],
        "total_cost": cart["total"],
        "total_time_estimate_minutes": 1,
        "meets_deadline": True,
        "success_probability": 0.9
    }

@app.get("/api/costs")
def costs():
    return {"calls": {}, "note": "Debug version"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000, log_level="info")