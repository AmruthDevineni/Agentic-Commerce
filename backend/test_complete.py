"""
Comprehensive Test Suite for Agentic Commerce API
Tests all 16 endpoints in proper sequence
Windows PowerShell compatible
"""

import httpx
import asyncio
import json
from datetime import datetime
import sys

# Configuration
BASE_URL = "http://localhost:8000"
TEST_SESSION_ID = "test_session_001"
TEST_CART_ID = "test_cart_001"

# Test results tracker
test_results = {
    "passed": 0,
    "failed": 0,
    "tests": []
}

def print_header(text):
    """Print formatted header"""
    print("\n" + "=" * 80)
    print(f"  {text}")
    print("=" * 80)

def print_test(test_name, status, details=""):
    """Print test result"""
    status_emoji = "✓" if status == "PASS" else "✗"
    status_text = f"[{status}]"
    
    print(f"\n{status_emoji} {test_name:.<60} {status_text}")
    
    if details:
        print(f"   └─ {details}")
    
    # Track results
    test_results["tests"].append({
        "name": test_name,
        "status": status,
        "details": details
    })
    
    if status == "PASS":
        test_results["passed"] += 1
    else:
        test_results["failed"] += 1

async def test_health():
    """Test 1: GET /health"""
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(f"{BASE_URL}/health", timeout=10.0)
            
            if response.status_code == 200:
                data = response.json()
                print_test(
                    "1. Health Check",
                    "PASS",
                    f"Status: {data['status']}, Ollama: {data['ollama_configured']}"
                )
                return True
            else:
                print_test("1. Health Check", "FAIL", f"Status: {response.status_code}")
                return False
    
    except Exception as e:
        print_test("1. Health Check", "FAIL", str(e))
        return False

async def test_costs():
    """Test 2: GET /api/costs"""
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(f"{BASE_URL}/api/costs", timeout=10.0)
            
            if response.status_code == 200:
                data = response.json()
                print_test(
                    "2. API Costs",
                    "PASS",
                    f"SerpAPI: {data['serpapi_calls']}, Ollama: {data['ollama_calls']}"
                )
                return True
            else:
                print_test("2. API Costs", "FAIL", f"Status: {response.status_code}")
                return False
    
    except Exception as e:
        print_test("2. API Costs", "FAIL", str(e))
        return False

async def test_save_location():
    """Test 3: POST /api/location/{session_id}"""
    try:
        async with httpx.AsyncClient() as client:
            payload = {
                "zip_code": "02101",
                "country": "US"
            }
            
            response = await client.post(
                f"{BASE_URL}/api/location/{TEST_SESSION_ID}",
                json=payload,
                timeout=10.0
            )
            
            if response.status_code == 200:
                data = response.json()
                print_test(
                    "3. Save Location",
                    "PASS",
                    f"Saved ZIP: {data['zip_code']}"
                )
                return True
            else:
                print_test("3. Save Location", "FAIL", f"Status: {response.status_code}")
                return False
    
    except Exception as e:
        print_test("3. Save Location", "FAIL", str(e))
        return False

async def test_get_location():
    """Test 4: GET /api/location/{session_id}"""
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{BASE_URL}/api/location/{TEST_SESSION_ID}",
                timeout=10.0
            )
            
            if response.status_code == 200:
                data = response.json()
                print_test(
                    "4. Get Location",
                    "PASS",
                    f"Retrieved ZIP: {data['zip_code']}"
                )
                return True
            else:
                print_test("4. Get Location", "FAIL", f"Status: {response.status_code}")
                return False
    
    except Exception as e:
        print_test("4. Get Location", "FAIL", str(e))
        return False

async def test_intake():
    """Test 5: POST /api/intake"""
    try:
        async with httpx.AsyncClient() as client:
            payload = {
                "user_message": "I need a downhill skiing outfit - jacket and pants. Size M, warm and waterproof. Budget $400, need it delivered within 5 days.",
                "session_id": TEST_SESSION_ID
            }
            
            response = await client.post(
                f"{BASE_URL}/api/intake",
                json=payload,
                timeout=60.0  # Ollama can be slow
            )
            
            if response.status_code == 200:
                data = response.json()
                print_test(
                    "5. Intent Extraction (Ollama)",
                    "PASS",
                    f"Extracted {len(data['items_needed'])} items, Budget: ${data['budget_usd']}"
                )
                
                # Save for later tests
                global intake_data
                intake_data = data
                return True
            else:
                print_test("5. Intent Extraction", "FAIL", f"Status: {response.status_code}")
                return False
    
    except Exception as e:
        print_test("5. Intent Extraction", "FAIL", str(e))
        return False

async def test_search():
    """Test 6: POST /api/search"""
    try:
        async with httpx.AsyncClient() as client:
            payload = {
                "category": "ski jacket",
                "max_results": 10
            }
            
            response = await client.post(
                f"{BASE_URL}/api/search",
                json=payload,
                timeout=30.0
            )
            
            if response.status_code == 200:
                products = response.json()
                
                if len(products) > 0:
                    print_test(
                        "6. Product Search (SerpAPI)",
                        "PASS",
                        f"Found {len(products)} products"
                    )
                    
                    # Show first product
                    first = products[0]
                    print(f"      First product: {first['title'][:50]}... ${first['price']}")
                    
                    # Save for later tests
                    global search_products
                    search_products = products
                    return True
                else:
                    print_test(
                        "6. Product Search",
                        "FAIL",
                        "SerpAPI returned 0 products! Check SERPAPI_API_KEY"
                    )
                    return False
            else:
                print_test("6. Product Search", "FAIL", f"Status: {response.status_code}")
                return False
    
    except Exception as e:
        print_test("6. Product Search", "FAIL", str(e))
        return False

async def test_batch_search():
    """Test 7: POST /api/search/batch"""
    try:
        async with httpx.AsyncClient() as client:
            payload = {
                "categories": ["ski jacket", "ski pants"],
                "max_results_per_category": 5
            }
            
            response = await client.post(
                f"{BASE_URL}/api/search/batch",
                json=payload,
                timeout=30.0
            )
            
            if response.status_code == 200:
                results = response.json()
                total = sum(len(products) for products in results.values())
                
                print_test(
                    "7. Batch Search",
                    "PASS",
                    f"Found {total} products across {len(results)} categories"
                )
                return True
            else:
                print_test("7. Batch Search", "FAIL", f"Status: {response.status_code}")
                return False
    
    except Exception as e:
        print_test("7. Batch Search", "FAIL", str(e))
        return False

async def test_rank():
    """Test 8: POST /api/rank"""
    try:
        if not search_products:
            print_test("8. Ranking (Ollama + Rules)", "SKIP", "No products to rank")
            return False
        
        async with httpx.AsyncClient() as client:
            payload = {
                "products": search_products[:5],  # Rank top 5
                "constraints": {
                    "budget": 200,
                    "deadline_days": 5,
                    "preferences": {
                        "waterproof": True
                    }
                },
                "session_id": TEST_SESSION_ID
            }
            
            response = await client.post(
                f"{BASE_URL}/api/rank",
                json=payload,
                timeout=60.0  # Ollama reasoning can be slow
            )
            
            if response.status_code == 200:
                ranked = response.json()
                
                if len(ranked) > 0:
                    top = ranked[0]
                    print_test(
                        "8. Ranking (Ollama + Rules)",
                        "PASS",
                        f"Top product score: {top['score']:.1f}/130"
                    )
                    
                    # Show scoring breakdown
                    breakdown = top['score_breakdown']
                    print(f"      Delivery: {breakdown['delivery']:.1f}, Price: {breakdown['price']:.1f}, Quality: {breakdown['quality']:.1f}")
                    
                    # Save for cart tests
                    global ranked_products
                    ranked_products = ranked
                    return True
                else:
                    print_test("8. Ranking", "FAIL", "No ranked products")
                    return False
            else:
                print_test("8. Ranking", "FAIL", f"Status: {response.status_code}")
                return False
    
    except Exception as e:
        print_test("8. Ranking", "FAIL", str(e))
        return False

async def test_add_to_cart():
    """Test 9: POST /api/cart/{cart_id}/add"""
    try:
        if not ranked_products:
            print_test("9. Add to Cart", "SKIP", "No products to add")
            return False
        
        async with httpx.AsyncClient() as client:
            # Add top ranked product
            product = ranked_products[0]["product"]
            
            payload = {
                "product": product,
                "category": "ski jacket",
                "priority": "must-have"
            }
            
            response = await client.post(
                f"{BASE_URL}/api/cart/{TEST_CART_ID}/add",
                json=payload,
                timeout=10.0
            )
            
            if response.status_code == 200:
                cart = response.json()
                print_test(
                    "9. Add to Cart",
                    "PASS",
                    f"Cart has {cart['total_items']} items, Total: ${cart['total_cost']:.2f}"
                )
                return True
            else:
                print_test("9. Add to Cart", "FAIL", f"Status: {response.status_code}")
                return False
    
    except Exception as e:
        print_test("9. Add to Cart", "FAIL", str(e))
        return False

async def test_get_cart():
    """Test 10: GET /api/cart/{cart_id}"""
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{BASE_URL}/api/cart/{TEST_CART_ID}",
                timeout=10.0
            )
            
            if response.status_code == 200:
                cart = response.json()
                print_test(
                    "10. Get Cart",
                    "PASS",
                    f"Retrieved cart with {cart['total_items']} items"
                )
                return True
            else:
                print_test("10. Get Cart", "FAIL", f"Status: {response.status_code}")
                return False
    
    except Exception as e:
        print_test("10. Get Cart", "FAIL", str(e))
        return False

async def test_get_alternatives():
    """Test 11: GET /api/cart/{cart_id}/alternatives/{index}"""
    try:
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{BASE_URL}/api/cart/{TEST_CART_ID}/alternatives/0",
                timeout=30.0
            )
            
            if response.status_code == 200:
                data = response.json()
                alternatives = data.get("alternatives", [])
                print_test(
                    "11. Get Alternatives",
                    "PASS",
                    f"Found {len(alternatives)} alternatives"
                )
                
                # Save first alternative for replace test
                if alternatives:
                    global alternative_product
                    alternative_product = alternatives[0]
                
                return True
            else:
                print_test("11. Get Alternatives", "FAIL", f"Status: {response.status_code}")
                return False
    
    except Exception as e:
        print_test("11. Get Alternatives", "FAIL", str(e))
        return False

async def test_replace_item():
    """Test 12: POST /api/cart/{cart_id}/replace/{index}"""
    try:
        if not alternative_product:
            print_test("12. Replace Item", "SKIP", "No alternative available")
            return False
        
        async with httpx.AsyncClient() as client:
            payload = {
                "alternative_product": alternative_product,
                "category": "ski jacket"
            }
            
            response = await client.post(
                f"{BASE_URL}/api/cart/{TEST_CART_ID}/replace/0",
                json=payload,
                timeout=10.0
            )
            
            if response.status_code == 200:
                data = response.json()
                print_test(
                    "12. Replace Item",
                    "PASS",
                    f"Replaced with: {data['new_item']['product']['title'][:40]}..."
                )
                return True
            else:
                print_test("12. Replace Item", "FAIL", f"Status: {response.status_code}")
                return False
    
    except Exception as e:
        print_test("12. Replace Item", "FAIL", str(e))
        return False

async def test_optimize_cart():
    """Test 13: POST /api/cart/{cart_id}/optimize"""
    try:
        async with httpx.AsyncClient() as client:
            # Add another item first (nice-to-have)
            if ranked_products and len(ranked_products) > 1:
                product = ranked_products[1]["product"]
                await client.post(
                    f"{BASE_URL}/api/cart/{TEST_CART_ID}/add",
                    json={
                        "product": product,
                        "category": "ski pants",
                        "priority": "nice-to-have"
                    },
                    timeout=10.0
                )
            
            # Now optimize to low budget
            response = await client.post(
                f"{BASE_URL}/api/cart/{TEST_CART_ID}/optimize?target_budget=100",
                timeout=10.0
            )
            
            if response.status_code == 200:
                data = response.json()
                print_test(
                    "13. Optimize Cart",
                    "PASS",
                    f"Removed {len(data.get('removed_items', []))} items, Saved: ${data.get('savings', 0):.2f}"
                )
                return True
            else:
                print_test("13. Optimize Cart", "FAIL", f"Status: {response.status_code}")
                return False
    
    except Exception as e:
        print_test("13. Optimize Cart", "FAIL", str(e))
        return False

async def test_remove_item():
    """Test 14: DELETE /api/cart/{cart_id}/remove/{index}"""
    try:
        async with httpx.AsyncClient() as client:
            response = await client.delete(
                f"{BASE_URL}/api/cart/{TEST_CART_ID}/remove/0",
                timeout=10.0
            )
            
            if response.status_code == 200:
                data = response.json()
                cart = data["cart"]
                print_test(
                    "14. Remove Item",
                    "PASS",
                    f"Cart now has {cart['total_items']} items"
                )
                return True
            else:
                print_test("14. Remove Item", "FAIL", f"Status: {response.status_code}")
                return False
    
    except Exception as e:
        print_test("14. Remove Item", "FAIL", str(e))
        return False

async def test_checkout():
    """Test 15: POST /api/checkout/simulate/{cart_id}"""
    try:
        # Add items back to cart for checkout
        async with httpx.AsyncClient() as client:
            if ranked_products:
                for i in range(min(2, len(ranked_products))):
                    await client.post(
                        f"{BASE_URL}/api/cart/{TEST_CART_ID}/add",
                        json={
                            "product": ranked_products[i]["product"],
                            "category": "ski gear",
                            "priority": "must-have"
                        },
                        timeout=10.0
                    )
            
            # Simulate checkout
            response = await client.post(
                f"{BASE_URL}/api/checkout/simulate/{TEST_CART_ID}",
                timeout=10.0
            )
            
            if response.status_code == 200:
                checkout = response.json()
                print_test(
                    "15. Simulate Checkout",
                    "PASS",
                    f"{len(checkout['steps'])} retailers, Total: ${checkout['total_cost']:.2f}"
                )
                
                # Show retailers
                retailers = [step["retailer"] for step in checkout["steps"]]
                print(f"      Retailers: {', '.join(retailers)}")
                
                return True
            else:
                print_test("15. Simulate Checkout", "FAIL", f"Status: {response.status_code}")
                return False
    
    except Exception as e:
        print_test("15. Simulate Checkout", "FAIL", str(e))
        return False

async def test_clear_cart():
    """Test 16: DELETE /api/cart/{cart_id}"""
    try:
        async with httpx.AsyncClient() as client:
            response = await client.delete(
                f"{BASE_URL}/api/cart/{TEST_CART_ID}",
                timeout=10.0
            )
            
            if response.status_code == 200:
                print_test(
                    "16. Clear Cart",
                    "PASS",
                    "Cart cleared successfully"
                )
                return True
            else:
                print_test("16. Clear Cart", "FAIL", f"Status: {response.status_code}")
                return False
    
    except Exception as e:
        print_test("16. Clear Cart", "FAIL", str(e))
        return False

async def run_all_tests():
    """Run all tests in sequence"""
    print_header("AGENTIC COMMERCE API - COMPREHENSIVE TEST SUITE")
    print(f"Testing: {BASE_URL}")
    print(f"Time: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    
    # Initialize globals
    global intake_data, search_products, ranked_products, alternative_product
    intake_data = None
    search_products = []
    ranked_products = []
    alternative_product = None
    
    # Run tests in order
    tests = [
        ("System Endpoints", [test_health, test_costs]),
        ("Location Endpoints", [test_save_location, test_get_location]),
        ("Shopping Flow", [test_intake, test_search, test_batch_search, test_rank]),
        ("Cart Management", [
            test_add_to_cart,
            test_get_cart,
            test_get_alternatives,
            test_replace_item,
            test_optimize_cart,
            test_remove_item
        ]),
        ("Checkout", [test_checkout, test_clear_cart])
    ]
    
    for category, test_funcs in tests:
        print_header(category)
        for test_func in test_funcs:
            await test_func()
    
    # Print summary
    print_header("TEST SUMMARY")
    print(f"\n✓ Passed: {test_results['passed']}")
    print(f"✗ Failed: {test_results['failed']}")
    print(f"Total: {test_results['passed'] + test_results['failed']}")
    
    success_rate = (test_results['passed'] / (test_results['passed'] + test_results['failed'])) * 100
    print(f"\nSuccess Rate: {success_rate:.1f}%")
    
    if test_results['failed'] > 0:
        print("\n⚠️  FAILED TESTS:")
        for test in test_results['tests']:
            if test['status'] == 'FAIL':
                print(f"  - {test['name']}: {test['details']}")
    
    print("\n" + "=" * 80)
    
    return test_results['failed'] == 0

if __name__ == "__main__":
    print("\n🚀 Starting Agentic Commerce API Tests...\n")
    
    try:
        success = asyncio.run(run_all_tests())
        
        if success:
            print("\n✅ ALL TESTS PASSED!")
            sys.exit(0)
        else:
            print("\n❌ SOME TESTS FAILED - Check details above")
            sys.exit(1)
    
    except KeyboardInterrupt:
        print("\n\n⚠️  Tests interrupted by user")
        sys.exit(1)
    except Exception as e:
        print(f"\n\n❌ Test suite error: {str(e)}")
        sys.exit(1)