"""
Quick test for the smart_shop endpoint fix
Tests the endpoint that was failing with 422 error
"""

import httpx
import asyncio

BASE_URL = "http://localhost:8000"

async def test_smart_shop():
    """Test the fixed smart_shop endpoint"""
    
    print("\n" + "="*60)
    print("Testing Smart Shop Endpoint Fix")
    print("="*60 + "\n")
    
    print("⏳ Testing /api/shop endpoint...")
    
    try:
        async with httpx.AsyncClient(timeout=120.0) as client:  # Increased from 60 to 120
            # This is the exact request that was failing
            payload = {
                "category": "ski jacket",
                "constraints": {
                    "budget": 200,
                    "deadline_days": 5,
                    "preferences": {"waterproof": True}
                },
                "session_id": "test_session",
                "max_results": 30
            }
            
            print(f"Request payload:")
            print(f"  Category: {payload['category']}")
            print(f"  Budget: ${payload['constraints']['budget']}")
            print(f"  Deadline: {payload['constraints']['deadline_days']} days")
            print(f"  Max results: {payload['max_results']}\n")
            
            print("⏳ Calling API (this takes 25-30 seconds)...\n")
            
            response = await client.post(
                f"{BASE_URL}/api/shop",
                json=payload
            )
            
            print(f"Response status: {response.status_code}")
            
            if response.status_code == 200:
                data = response.json()
                
                print("\n✓ SUCCESS! Endpoint is working!\n")
                print("Results:")
                print(f"  Total products found: {data.get('total_found', 0)}")
                print(f"  Unique retailers: {data.get('unique_retailers', 0)}")
                print(f"  Meets ≥3 requirement: {data.get('meets_requirement', False)}")
                
                if data.get('top_product'):
                    top = data['top_product']
                    print(f"\n  Top product:")
                    print(f"    Title: {top['product']['title'][:60]}...")
                    print(f"    Retailer: {top['product']['retailer']}")
                    print(f"    Price: ${top['product']['price']}")
                    print(f"    Score: {top['score']:.1f}/135")
                
                alt_count = len(data.get('alternatives', []))
                print(f"\n  Alternatives: {alt_count}")
                
                print("\n✅ The 422 error is FIXED!")
                print("✅ You can now run the full simulation!")
                
                return True
            
            elif response.status_code == 422:
                print("\n✗ Still getting 422 error!")
                print("\nError details:")
                try:
                    error_data = response.json()
                    import json
                    print(json.dumps(error_data, indent=2))
                except:
                    print(response.text)
                print("\n💡 This means the server is still running OLD code!")
                print("   Solution: RESTART the server (Ctrl+C, then python main.py)")
                return False
            
            else:
                print(f"\n✗ Unexpected status code: {response.status_code}")
                print("\nResponse:")
                print(response.text)
                return False
    
    except httpx.ConnectError as e:
        print(f"\n✗ Cannot connect to server!")
        print(f"   Error: {str(e)}")
        print("\n💡 Make sure the server is running:")
        print("   python main.py")
        return False
    
    except httpx.TimeoutException as e:
        print(f"\n✗ Request timed out!")
        print(f"   Error: {str(e)}")
        print("\n💡 This could mean:")
        print("   1. Ollama is not running (start with: ollama serve)")
        print("   2. SerpAPI key is invalid")
        print("   3. Network issue")
        return False
    
    except Exception as e:
        print(f"\n✗ Test failed with error:")
        print(f"   {type(e).__name__}: {str(e)}")
        import traceback
        print("\nFull traceback:")
        traceback.print_exc()
        return False

if __name__ == "__main__":
    print("\n🧪 Smart Shop Endpoint Test\n")
    print("This tests the endpoint that was giving 422 error")
    print("in the simulation script.\n")
    
    try:
        success = asyncio.run(test_smart_shop())
        
        print("\n" + "="*60)
        if success:
            print("✅ TEST PASSED - Run full simulation now!")
            print("="*60 + "\n")
            print("Next step:")
            print("  python simulate_quick.py")
        else:
            print("✗ TEST FAILED - See errors above")
            print("="*60 + "\n")
    
    except KeyboardInterrupt:
        print("\n\n⚠️  Test interrupted\n")
    except Exception as e:
        print(f"\n\n✗ Error: {str(e)}\n")