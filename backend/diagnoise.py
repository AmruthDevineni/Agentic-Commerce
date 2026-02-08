"""
Diagnostic Script - Check Everything Before Running Simulation
Checks: Server, Ollama, SerpAPI, and basic connectivity
"""

import httpx
import asyncio
import os
from dotenv import load_dotenv

BASE_URL = "http://localhost:8000"
OLLAMA_URL = "http://localhost:11434"

print("\n" + "="*70)
print("🔍 AGENTIC COMMERCE - DIAGNOSTIC CHECK")
print("="*70 + "\n")

async def run_diagnostics():
    """Run all diagnostic checks"""
    
    all_passed = True
    
    # Check 1: Environment file
    print("[1/5] Checking .env file...")
    load_dotenv()
    serpapi_key = os.getenv("SERPAPI_API_KEY", "")
    
    if serpapi_key and serpapi_key != "your_serpapi_key_here":
        print("✓ .env file exists with SERPAPI_API_KEY\n")
    else:
        print("✗ SERPAPI_API_KEY not configured in .env")
        print("  Solution: Edit .env and add your key\n")
        all_passed = False
    
    # Check 2: Ollama
    print("[2/5] Checking Ollama...")
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(f"{OLLAMA_URL}/api/version")
            if response.status_code == 200:
                print("✓ Ollama is running\n")
            else:
                print(f"✗ Ollama returned status {response.status_code}\n")
                all_passed = False
    except httpx.ConnectError:
        print("✗ Cannot connect to Ollama!")
        print("  Solution: Start Ollama in another terminal:")
        print("    ollama serve\n")
        all_passed = False
    except Exception as e:
        print(f"✗ Ollama check failed: {str(e)}\n")
        all_passed = False
    
    # Check 3: Backend server
    print("[3/5] Checking Backend server...")
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(f"{BASE_URL}/health")
            if response.status_code == 200:
                data = response.json()
                print("✓ Backend server is running")
                print(f"  Ollama configured: {data.get('ollama_configured', False)}")
                print(f"  SerpAPI configured: {data.get('serpapi_configured', False)}\n")
                
                if not data.get('ollama_configured'):
                    print("  ⚠️  Server says Ollama not configured")
                    all_passed = False
                
                if not data.get('serpapi_configured'):
                    print("  ⚠️  Server says SerpAPI not configured")
                    all_passed = False
            else:
                print(f"✗ Server returned status {response.status_code}\n")
                all_passed = False
    except httpx.ConnectError:
        print("✗ Cannot connect to Backend server!")
        print("  Solution: Start the server in another terminal:")
        print("    python main.py\n")
        all_passed = False
    except Exception as e:
        print(f"✗ Server check failed: {str(e)}\n")
        all_passed = False
    
    # Check 4: Test a simple endpoint
    print("[4/5] Testing simple endpoint...")
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(f"{BASE_URL}/api/costs")
            if response.status_code == 200:
                print("✓ API endpoints responding\n")
            else:
                print(f"✗ /api/costs returned {response.status_code}\n")
                all_passed = False
    except Exception as e:
        print(f"✗ Endpoint test failed: {str(e)}\n")
        all_passed = False
    
    # Check 5: Test the problematic smart_shop endpoint
    print("[5/5] Testing /api/shop endpoint (the one that was failing)...")
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            # Just check if endpoint exists and accepts POST
            response = await client.post(
                f"{BASE_URL}/api/shop",
                json={
                    "category": "test",
                    "constraints": {},
                    "max_results": 1
                }
            )
            
            # We expect it to work (200) or fail gracefully
            # 422 with "query" error means OLD CODE still running
            if response.status_code == 422:
                error_text = response.text
                if "query" in error_text and "category" in error_text:
                    print("✗ /api/shop endpoint using OLD CODE!")
                    print("  Server needs restart to load new code")
                    print("\n  🔧 SOLUTION:")
                    print("     1. Stop server (Ctrl+C)")
                    print("     2. Restart: python main.py")
                    print("     3. Run diagnostics again\n")
                    all_passed = False
                else:
                    print("✓ /api/shop endpoint exists (returned 422 for invalid data)\n")
            else:
                print("✓ /api/shop endpoint responding\n")
    except Exception as e:
        print(f"⚠️  Could not test /api/shop: {str(e)}")
        print("  This is OK if server is not running yet\n")
    
    # Summary
    print("="*70)
    if all_passed:
        print("✅ ALL CHECKS PASSED!")
        print("\nYou're ready to run:")
        print("  python simulate_quick.py")
        print("  OR")
        print("  python simulate_complete.py")
    else:
        print("❌ SOME CHECKS FAILED")
        print("\nFix the issues above, then run diagnostics again:")
        print("  python diagnose.py")
    print("="*70 + "\n")
    
    return all_passed

if __name__ == "__main__":
    try:
        success = asyncio.run(run_diagnostics())
        exit(0 if success else 1)
    except KeyboardInterrupt:
        print("\n\n⚠️  Diagnostics interrupted\n")
        exit(1)
    except Exception as e:
        print(f"\n\n✗ Diagnostics error: {str(e)}\n")
        exit(1)