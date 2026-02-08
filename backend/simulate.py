"""
COMPREHENSIVE AGENTIC COMMERCE SIMULATION
Tests the ENTIRE shopping flow with detailed logging
Shows every step, every check, every piece of data
"""

import httpx
import asyncio
import json
from datetime import datetime
import sys

# Configuration
BASE_URL = "http://localhost:8000"
SESSION_ID = f"sim_session_{datetime.now().strftime('%Y%m%d_%H%M%S')}"
CART_ID = f"sim_cart_{datetime.now().strftime('%Y%m%d_%H%M%S')}"

# Colors for terminal output
class Colors:
    HEADER = '\033[95m'
    BLUE = '\033[94m'
    CYAN = '\033[96m'
    GREEN = '\033[92m'
    YELLOW = '\033[93m'
    RED = '\033[91m'
    END = '\033[0m'
    BOLD = '\033[1m'

def log_section(title):
    """Print a section header"""
    print(f"\n{'='*80}")
    print(f"{Colors.HEADER}{Colors.BOLD}{title}{Colors.END}")
    print(f"{'='*80}\n")

def log_step(step_num, description):
    """Print a step header"""
    print(f"\n{Colors.BLUE}{'─'*80}{Colors.END}")
    print(f"{Colors.CYAN}STEP {step_num}: {description}{Colors.END}")
    print(f"{Colors.BLUE}{'─'*80}{Colors.END}\n")

def log_success(message):
    """Print success message"""
    print(f"{Colors.GREEN}✓ {message}{Colors.END}")

def log_warning(message):
    """Print warning message"""
    print(f"{Colors.YELLOW}⚠ {message}{Colors.END}")

def log_error(message):
    """Print error message"""
    print(f"{Colors.RED}✗ {message}{Colors.END}")

def log_info(message):
    """Print info message"""
    print(f"  {message}")

def log_data(label, data, indent=2):
    """Print data in a formatted way"""
    indent_str = " " * indent
    if isinstance(data, (dict, list)):
        print(f"{indent_str}{Colors.BOLD}{label}:{Colors.END}")
        json_str = json.dumps(data, indent=2)
        for line in json_str.split('\n'):
            print(f"{indent_str}  {line}")
    else:
        print(f"{indent_str}{Colors.BOLD}{label}:{Colors.END} {data}")

async def check_server_health():
    """Check if server is running and healthy"""
    log_step(0, "Server Health Check")
    
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            log_info("Pinging server...")
            response = await client.get(f"{BASE_URL}/health")
            
            if response.status_code == 200:
                data = response.json()
                log_success("Server is healthy!")
                log_data("Status", data['status'])
                log_data("Ollama Configured", data['ollama_configured'])
                log_data("SerpAPI Configured", data['serpapi_configured'])
                log_data("Timestamp", data['timestamp'])
                
                if not data['ollama_configured']:
                    log_error("Ollama is not configured! Start it with: ollama serve")
                    return False
                
                if not data['serpapi_configured']:
                    log_error("SerpAPI key not configured! Add SERPAPI_API_KEY to .env")
                    return False
                
                return True
            else:
                log_error(f"Server returned status {response.status_code}")
                return False
    
    except httpx.ConnectError:
        log_error("Cannot connect to server!")
        log_info("Make sure the server is running: python main.py")
        return False
    except Exception as e:
        log_error(f"Health check failed: {str(e)}")
        return False

async def save_location():
    """Save user's ZIP code"""
    log_step(1, "Save User Location (ZIP Code)")
    
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            payload = {
                "zip_code": "02101",
                "country": "US"
            }
            
            log_info("Saving ZIP code: 02101 (Boston, MA)")
            log_data("Request payload", payload)
            
            response = await client.post(
                f"{BASE_URL}/api/location/{SESSION_ID}",
                json=payload
            )
            
            if response.status_code == 200:
                data = response.json()
                log_success("Location saved successfully!")
                log_data("Session ID", data['session_id'])
                log_data("ZIP Code", data['zip_code'])
                log_data("Message", data['message'])
                return True
            else:
                log_error(f"Failed with status {response.status_code}")
                log_data("Error", response.text)
                return False
    
    except Exception as e:
        log_error(f"Location save failed: {str(e)}")
        return False

async def extract_shopping_intent(scenario_name, user_message):
    """Extract shopping intent using Ollama"""
    log_step(2, f"Extract Shopping Intent - {scenario_name}")
    
    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            payload = {
                "user_message": user_message,
                "session_id": SESSION_ID
            }
            
            log_info("Sending user message to Ollama...")
            log_data("User message", user_message)
            log_info("⏳ Waiting for Ollama to process (this may take 10-20 seconds)...")
            
            response = await client.post(
                f"{BASE_URL}/api/intake",
                json=payload
            )
            
            if response.status_code == 200:
                data = response.json()
                log_success("Intent extracted successfully!")
                
                # Show extracted information
                log_data("Scenario", data['scenario'])
                log_data("Budget", f"${data['budget_usd']}")
                log_data("Deadline", f"{data['deadline_days']} days")
                log_data("Delivery deadline date", data['delivery_deadline_date'])
                
                if data.get('size'):
                    log_data("Size", data['size'])
                
                if data.get('color_preferences'):
                    log_data("Color preferences", data['color_preferences'])
                
                log_data("Must-haves", data['must_haves'])
                log_data("Nice-to-haves", data['nice_to_haves'])
                
                print(f"\n  {Colors.BOLD}Items needed ({len(data['items_needed'])}):{Colors.END}")
                for i, item in enumerate(data['items_needed'], 1):
                    print(f"    {i}. {item['category']}")
                    print(f"       Priority: {item['priority']}")
                    print(f"       Budget allocation: ${item['budget_allocation']}")
                
                log_data("Linked to ZIP", data['zip_code'])
                
                return data
            else:
                log_error(f"Failed with status {response.status_code}")
                log_data("Error", response.text)
                return None
    
    except Exception as e:
        log_error(f"Intent extraction failed: {str(e)}")
        return None

async def search_products(category, max_results=30):
    """Search for products in a category"""
    log_step(3, f"Search Products - '{category}'")
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            payload = {
                "category": category,
                "max_results": max_results
            }
            
            log_info(f"Searching for '{category}' via SerpAPI...")
            log_data("Max results", max_results)
            log_info("⏳ Waiting for SerpAPI response...")
            
            response = await client.post(
                f"{BASE_URL}/api/search",
                json=payload
            )
            
            if response.status_code == 200:
                data = response.json()
                products = data.get('products', [])
                
                log_success(f"Found {len(products)} products!")
                log_data("Total products", data['total_products'])
                log_data("Unique retailers", data['unique_retailers'])
                log_data("Retailers", data.get('retailers', []))
                log_data("Meets ≥3 requirement", data['meets_requirement'])
                
                if data['meets_requirement']:
                    log_success(f"✓ Retailer diversity requirement MET ({data['unique_retailers']} ≥ 3)")
                else:
                    log_warning(f"⚠ Only {data['unique_retailers']} retailer(s) - may need more categories")
                
                # Show sample products
                if products:
                    print(f"\n  {Colors.BOLD}Sample products:{Colors.END}")
                    for i, product in enumerate(products[:3], 1):
                        print(f"    {i}. {product['title'][:60]}...")
                        print(f"       Retailer: {product['retailer']}")
                        print(f"       Price: ${product['price']}")
                        print(f"       Delivery: {product.get('delivery_estimate', 'N/A')}")
                        print(f"       Image: {'✓' if product.get('image_url') else '✗'}")
                        print(f"       Rating: {product.get('rating', 'N/A')}")
                
                return data
            else:
                log_error(f"Failed with status {response.status_code}")
                log_data("Error", response.text)
                return None
    
    except Exception as e:
        log_error(f"Product search failed: {str(e)}")
        return None

async def smart_shop(category, constraints):
    """Smart shop - Search + Rank + Get alternatives in one call"""
    log_step(4, f"Smart Shop - '{category}'")
    
    try:
        async with httpx.AsyncClient(timeout=90.0) as client:
            payload = {
                "category": category,
                "constraints": constraints,
                "session_id": SESSION_ID,
                "max_results": 30
            }
            
            log_info("Performing smart shop (search + rank + alternatives)...")
            log_data("Constraints", constraints)
            log_info("⏳ This will take 20-30 seconds (SerpAPI + Ollama ranking)...")
            
            response = await client.post(
                f"{BASE_URL}/api/shop",
                json=payload
            )
            
            if response.status_code == 200:
                data = response.json()
                
                log_success("Smart shop completed!")
                log_data("Total products found", data['total_found'])
                log_data("Unique retailers", data['unique_retailers'])
                log_data("Retailers", data['retailers'])
                log_data("Meets ≥3 requirement", data['meets_requirement'])
                
                # Show top product
                if data.get('top_product'):
                    top = data['top_product']
                    print(f"\n  {Colors.BOLD}🏆 TOP RANKED PRODUCT:{Colors.END}")
                    print(f"    Title: {top['product']['title'][:70]}")
                    print(f"    Retailer: {top['product']['retailer']}")
                    print(f"    Price: ${top['product']['price']}")
                    print(f"    Delivery: {top['product'].get('delivery_estimate', 'N/A')}")
                    print(f"    Score: {top['score']:.1f}/135")
                    print(f"    Image: {'✓' if top['product'].get('image_url') else '✗'}")
                    
                    print(f"\n    {Colors.BOLD}Score breakdown:{Colors.END}")
                    for key, value in top['score_breakdown'].items():
                        print(f"      {key}: {value:.1f}")
                    
                    print(f"\n    {Colors.BOLD}AI Reasoning:{Colors.END}")
                    print(f"      {top['reasoning']}")
                
                # Show alternatives
                alternatives = data.get('alternatives', [])
                log_data("Alternatives available", len(alternatives))
                
                if alternatives:
                    print(f"\n  {Colors.BOLD}Top 3 Alternatives:{Colors.END}")
                    for i, alt in enumerate(alternatives[:3], 1):
                        print(f"    {i}. {alt['title'][:60]}...")
                        print(f"       Retailer: {alt['retailer']}")
                        print(f"       Price: ${alt['price']}")
                        print(f"       Delivery: {alt.get('delivery_estimate', 'N/A')}")
                        print(f"       Image: {'✓' if alt.get('image_url') else '✗'}")
                
                return data
            else:
                log_error(f"Failed with status {response.status_code}")
                log_data("Error", response.text)
                return None
    
    except Exception as e:
        log_error(f"Smart shop failed: {str(e)}")
        return None

async def add_to_cart(product, category, priority, alternatives):
    """Add product to cart with alternatives"""
    log_step(5, f"Add to Cart - {category}")
    
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            payload = {
                "product": product,
                "category": category,
                "priority": priority,
                "alternatives": alternatives
            }
            
            log_info(f"Adding product to cart...")
            log_data("Product", product['title'][:60])
            log_data("Price", f"${product['price']}")
            log_data("Retailer", product['retailer'])
            log_data("Alternatives stored", len(alternatives))
            
            response = await client.post(
                f"{BASE_URL}/api/cart/{CART_ID}/add",
                json=payload
            )
            
            if response.status_code == 200:
                cart = response.json()
                log_success("Product added to cart!")
                log_data("Cart ID", cart['cart_id'])
                log_data("Total items", cart['total_items'])
                log_data("Total cost", f"${cart['total_cost']:.2f}")
                log_data("Retailers in cart", cart['retailers'])
                
                return cart
            else:
                log_error(f"Failed with status {response.status_code}")
                log_data("Error", response.text)
                return None
    
    except Exception as e:
        log_error(f"Add to cart failed: {str(e)}")
        return None

async def validate_cart():
    """Validate cart has ≥3 retailers"""
    log_step(6, "Validate Cart Diversity")
    
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            log_info("Checking cart diversity...")
            
            response = await client.get(
                f"{BASE_URL}/api/cart/{CART_ID}/validate"
            )
            
            if response.status_code == 200:
                data = response.json()
                
                log_data("Unique retailers", data['unique_retailers'])
                log_data("Retailers", data['retailers'])
                log_data("Can checkout", data['can_checkout'])
                log_data("Message", data['message'])
                
                if data['can_checkout']:
                    log_success(f"✓ Cart validation PASSED! ({data['unique_retailers']} retailers)")
                else:
                    log_warning(f"⚠ Cart validation FAILED! Need {3 - data['unique_retailers']} more retailer(s)")
                
                return data
            else:
                log_error(f"Failed with status {response.status_code}")
                return None
    
    except Exception as e:
        log_error(f"Cart validation failed: {str(e)}")
        return None

async def get_cart_alternatives(item_index):
    """Get alternatives for a cart item"""
    log_step(7, f"Get Alternatives for Cart Item #{item_index}")
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            log_info(f"Retrieving alternatives for item {item_index}...")
            
            response = await client.get(
                f"{BASE_URL}/api/cart/{CART_ID}/alternatives/{item_index}"
            )
            
            if response.status_code == 200:
                data = response.json()
                
                log_success("Alternatives retrieved!")
                log_data("Total alternatives", data['total_alternatives'])
                
                # Show current item
                current = data['current_item']
                print(f"\n  {Colors.BOLD}Current item:{Colors.END}")
                print(f"    {current['product']['title'][:60]}")
                print(f"    Price: ${current['product']['price']}")
                print(f"    Retailer: {current['product']['retailer']}")
                
                # Show alternatives
                alternatives = data['alternatives']
                if alternatives:
                    print(f"\n  {Colors.BOLD}Alternatives with full details:{Colors.END}")
                    for i, alt in enumerate(alternatives[:5], 1):
                        print(f"    {i}. {alt['title'][:60]}...")
                        print(f"       Retailer: {alt['retailer']}")
                        print(f"       Price: ${alt['price']}")
                        print(f"       Delivery: {alt.get('delivery_estimate', 'N/A')}")
                        print(f"       Image URL: {'✓ Present' if alt.get('image_url') else '✗ Missing'}")
                        print(f"       Rating: {alt.get('rating', 'N/A')}/5")
                
                return data
            else:
                log_error(f"Failed with status {response.status_code}")
                return None
    
    except Exception as e:
        log_error(f"Get alternatives failed: {str(e)}")
        return None

async def checkout():
    """Simulate checkout"""
    log_step(8, "Simulate Multi-Retailer Checkout")
    
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            log_info("Attempting checkout...")
            log_info("⏳ Validating retailer diversity...")
            
            response = await client.post(
                f"{BASE_URL}/api/checkout/simulate/{CART_ID}"
            )
            
            if response.status_code == 200:
                data = response.json()
                
                log_success("Checkout simulation completed!")
                log_data("Cart ID", data['cart_id'])
                log_data("Total cost", f"${data['total_cost']:.2f}")
                log_data("Simulation status", data['simulation_status'])
                
                # Show checkout steps
                steps = data['steps']
                print(f"\n  {Colors.BOLD}Checkout steps ({len(steps)} retailers):{Colors.END}")
                for i, step in enumerate(steps, 1):
                    print(f"    {i}. {step['retailer']}")
                    print(f"       Items: {len(step['items'])}")
                    print(f"       Subtotal: ${step['subtotal']:.2f}")
                    print(f"       Delivery: {step['estimated_delivery']}")
                    print(f"       Status: {step['status']}")
                
                # Show payment info
                print(f"\n  {Colors.BOLD}Payment (simulated):{Colors.END}")
                print(f"    Method: {data['payment_info']['method']}")
                print(f"    Status: {data['payment_info']['status']}")
                
                # Show shipping
                print(f"\n  {Colors.BOLD}Shipping:{Colors.END}")
                print(f"    ZIP: {data['shipping_address']['zip_code']}")
                print(f"    Country: {data['shipping_address']['country']}")
                print(f"    Status: {data['shipping_address']['status']}")
                
                log_success(f"✓ Multi-retailer checkout SUCCESSFUL! ({len(steps)} retailers)")
                
                return data
            
            elif response.status_code == 400:
                # Expected if <3 retailers
                error = response.json()
                detail = error.get('detail', {})
                
                log_error("Checkout BLOCKED!")
                log_data("Error", detail.get('error', 'Unknown'))
                log_data("Message", detail.get('message', ''))
                log_data("Current retailers", detail.get('current_retailers', []))
                log_data("Suggestion", detail.get('suggestion', ''))
                
                log_warning("⚠ This is EXPECTED behavior if cart has <3 retailers")
                
                return None
            else:
                log_error(f"Failed with status {response.status_code}")
                log_data("Error", response.text)
                return None
    
    except Exception as e:
        log_error(f"Checkout failed: {str(e)}")
        return None

async def run_complete_simulation(scenario_name, user_message, categories_to_shop):
    """Run a complete shopping simulation"""
    log_section(f"🛍️ COMPLETE SHOPPING SIMULATION: {scenario_name}")
    
    print(f"{Colors.BOLD}Scenario:{Colors.END} {scenario_name}")
    print(f"{Colors.BOLD}User message:{Colors.END} {user_message}")
    print(f"{Colors.BOLD}Categories to shop:{Colors.END} {', '.join(categories_to_shop)}")
    print(f"{Colors.BOLD}Session ID:{Colors.END} {SESSION_ID}")
    print(f"{Colors.BOLD}Cart ID:{Colors.END} {CART_ID}")
    
    # Step 0: Health check
    healthy = await check_server_health()
    if not healthy:
        log_error("Server is not healthy! Stopping simulation.")
        return False
    
    # Step 1: Save location
    location_saved = await save_location()
    if not location_saved:
        log_error("Failed to save location! Stopping simulation.")
        return False
    
    # Step 2: Extract intent
    intent = await extract_shopping_intent(scenario_name, user_message)
    if not intent:
        log_error("Failed to extract intent! Stopping simulation.")
        return False
    
    # Step 3-5: Shop for each category
    cart_items = []
    for category in categories_to_shop:
        # Smart shop
        shop_result = await smart_shop(
            category,
            constraints={
                "budget": intent['budget_usd'] / len(categories_to_shop),
                "deadline_days": intent['deadline_days'],
                "preferences": {"waterproof": True} if "ski" in category else {}
            }
        )
        
        if shop_result and shop_result.get('top_product'):
            # Add to cart
            cart = await add_to_cart(
                shop_result['top_product']['product'],
                category,
                "must-have",
                shop_result.get('alternatives', [])
            )
            
            if cart:
                cart_items.append({
                    "category": category,
                    "product": shop_result['top_product']['product'],
                    "alternatives_count": len(shop_result.get('alternatives', []))
                })
        
        # Small delay between categories
        await asyncio.sleep(1)
    
    # Step 6: Validate cart
    validation = await validate_cart()
    
    # Step 7: Get alternatives for first item
    if cart_items:
        await get_cart_alternatives(0)
    
    # Step 8: Try checkout
    checkout_result = await checkout()
    
    # Final summary
    log_section("📊 SIMULATION SUMMARY")
    
    print(f"{Colors.BOLD}Results:{Colors.END}")
    print(f"  ✓ Server health: {'PASS' if healthy else 'FAIL'}")
    print(f"  ✓ Location saved: {'PASS' if location_saved else 'FAIL'}")
    print(f"  ✓ Intent extracted: {'PASS' if intent else 'FAIL'}")
    print(f"  ✓ Items added to cart: {len(cart_items)}/{len(categories_to_shop)}")
    print(f"  ✓ Cart validation: {'PASS' if validation and validation['can_checkout'] else 'FAIL'}")
    print(f"  ✓ Checkout: {'PASS' if checkout_result else 'FAIL'}")
    
    if validation:
        print(f"\n{Colors.BOLD}Cart Status:{Colors.END}")
        print(f"  Unique retailers: {validation['unique_retailers']}")
        print(f"  Retailers: {', '.join(validation['retailers'])}")
        print(f"  Can checkout: {validation['can_checkout']}")
    
    if checkout_result:
        print(f"\n{Colors.BOLD}Checkout Summary:{Colors.END}")
        print(f"  Total cost: ${checkout_result['total_cost']:.2f}")
        print(f"  Retailers: {len(checkout_result['steps'])}")
        print(f"  Status: {checkout_result['simulation_status']}")
    
    success = (
        healthy and
        location_saved and
        intent and
        len(cart_items) > 0 and
        validation and
        validation['can_checkout'] and
        checkout_result
    )
    
    if success:
        log_success("\n🎉 SIMULATION COMPLETED SUCCESSFULLY! 🎉")
    else:
        log_warning("\n⚠️  SIMULATION COMPLETED WITH ISSUES")
    
    return success

async def main():
    """Main entry point - run multiple scenario simulations"""
    print(f"\n{Colors.HEADER}{Colors.BOLD}")
    print("╔════════════════════════════════════════════════════════════════════════════╗")
    print("║                   AGENTIC COMMERCE - FULL SIMULATION                       ║")
    print("║                  Tests EVERYTHING with detailed logging                    ║")
    print("╚════════════════════════════════════════════════════════════════════════════╝")
    print(f"{Colors.END}\n")
    
    print(f"{Colors.BOLD}Server:{Colors.END} {BASE_URL}")
    print(f"{Colors.BOLD}Time:{Colors.END} {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n")
    
    # Choose scenario
    print(f"{Colors.BOLD}Available scenarios:{Colors.END}")
    print("  1. Skiing Outfit (Option B)")
    print("  2. Super Bowl Party (Option A)")
    print("  3. Hackathon Kit (Option C)")
    print("  4. Run all scenarios")
    
    choice = input(f"\n{Colors.CYAN}Choose scenario (1-4):{Colors.END} ").strip()
    
    scenarios = []
    
    if choice == "1" or choice == "4":
        scenarios.append({
            "name": "Skiing Outfit",
            "message": "I need a downhill skiing outfit - jacket and pants. Size M, warm and waterproof. Budget $400, need it delivered within 5 days.",
            "categories": ["ski jacket", "ski pants"]
        })
    
    if choice == "2" or choice == "4":
        scenarios.append({
            "name": "Super Bowl Party Outfit",
            "message": "I need a full outfit for the Super Bowl - jersey, hat, team colors. Budget $150, delivered by Friday.",
            "categories": ["team jersey", "team hat"]
        })
    
    if choice == "3" or choice == "4":
        scenarios.append({
            "name": "Hackathon Host Kit",
            "message": "I'm hosting a hackathon for 60 people - need snacks, name badges, and USB adapters. Budget $300.",
            "categories": ["snacks variety pack", "name badge holders", "USB-C adapters"]
        })
    
    if not scenarios:
        print(f"{Colors.RED}Invalid choice!{Colors.END}")
        return
    
    # Run scenarios
    results = []
    for i, scenario in enumerate(scenarios, 1):
        print(f"\n{Colors.HEADER}{'='*80}{Colors.END}")
        print(f"{Colors.HEADER}RUNNING SCENARIO {i}/{len(scenarios)}{Colors.END}")
        print(f"{Colors.HEADER}{'='*80}{Colors.END}\n")
        
        success = await run_complete_simulation(
            scenario["name"],
            scenario["message"],
            scenario["categories"]
        )
        
        results.append({
            "scenario": scenario["name"],
            "success": success
        })
        
        if i < len(scenarios):
            print(f"\n{Colors.YELLOW}⏳ Waiting 3 seconds before next scenario...{Colors.END}")
            await asyncio.sleep(3)
    
    # Final results
    print(f"\n\n{Colors.HEADER}{Colors.BOLD}")
    print("╔════════════════════════════════════════════════════════════════════════════╗")
    print("║                          FINAL RESULTS                                     ║")
    print("╚════════════════════════════════════════════════════════════════════════════╝")
    print(f"{Colors.END}\n")
    
    for result in results:
        status = f"{Colors.GREEN}✓ PASS{Colors.END}" if result["success"] else f"{Colors.RED}✗ FAIL{Colors.END}"
        print(f"  {result['scenario']:.<50} {status}")
    
    total = len(results)
    passed = sum(1 for r in results if r["success"])
    
    print(f"\n{Colors.BOLD}Overall:{Colors.END} {passed}/{total} scenarios passed")
    
    if passed == total:
        print(f"\n{Colors.GREEN}{Colors.BOLD}✓ ALL SCENARIOS PASSED!{Colors.END}")
    else:
        print(f"\n{Colors.YELLOW}{Colors.BOLD}⚠ SOME SCENARIOS FAILED{Colors.END}")
    
    print("\n")

if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print(f"\n\n{Colors.YELLOW}⚠️  Simulation interrupted by user{Colors.END}\n")
        sys.exit(0)
    except Exception as e:
        print(f"\n\n{Colors.RED}✗ Simulation error: {str(e)}{Colors.END}\n")
        sys.exit(1)