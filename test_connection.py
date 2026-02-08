#!/usr/bin/env python3
"""
Simple script to test frontend-backend connection
Run this to verify both servers can communicate
"""

import requests
import sys

BACKEND_URL = "http://localhost:8000"
FRONTEND_URL = "http://localhost:8080"

def test_backend():
    """Test if backend is running and responding"""
    print("Testing backend connection...")
    try:
        response = requests.get(f"{BACKEND_URL}/health", timeout=5)
        if response.status_code == 200:
            data = response.json()
            print(f"✅ Backend is running at {BACKEND_URL}")
            print(f"   Status: {data.get('status', 'unknown')}")
            print(f"   Services: {data.get('services', {})}")
            return True
        else:
            print(f"❌ Backend returned status {response.status_code}")
            return False
    except requests.exceptions.ConnectionError:
        print(f"❌ Cannot connect to backend at {BACKEND_URL}")
        print("   Make sure the backend is running: cd backend && python main.py")
        return False
    except Exception as e:
        print(f"❌ Error testing backend: {e}")
        return False

def test_frontend():
    """Test if frontend is running"""
    print("\nTesting frontend connection...")
    try:
        response = requests.get(FRONTEND_URL, timeout=5)
        if response.status_code == 200:
            print(f"✅ Frontend is running at {FRONTEND_URL}")
            return True
        else:
            print(f"❌ Frontend returned status {response.status_code}")
            return False
    except requests.exceptions.ConnectionError:
        print(f"❌ Cannot connect to frontend at {FRONTEND_URL}")
        print("   Make sure the frontend is running: cd frontend && npm run dev")
        return False
    except Exception as e:
        print(f"❌ Error testing frontend: {e}")
        return False

def test_api_endpoint():
    """Test a simple API endpoint"""
    print("\nTesting API endpoint...")
    try:
        # Test intake endpoint with a simple request
        test_data = {
            "message": "I need a ski jacket, size M, budget $150"
        }
        response = requests.post(
            f"{BACKEND_URL}/api/intake",
            json=test_data,
            timeout=10
        )
        if response.status_code == 200:
            data = response.json()
            print(f"✅ API endpoint working")
            print(f"   Scenario: {data.get('scenario', 'N/A')}")
            print(f"   Budget: ${data.get('budget_usd', 0)}")
            return True
        else:
            print(f"❌ API endpoint returned status {response.status_code}")
            print(f"   Response: {response.text[:200]}")
            return False
    except Exception as e:
        print(f"❌ Error testing API: {e}")
        return False

def main():
    print("=" * 60)
    print("Frontend-Backend Connection Test")
    print("=" * 60)
    
    backend_ok = test_backend()
    frontend_ok = test_frontend()
    api_ok = test_api_endpoint() if backend_ok else False
    
    print("\n" + "=" * 60)
    print("Summary:")
    print(f"  Backend:  {'✅ OK' if backend_ok else '❌ FAILED'}")
    print(f"  Frontend: {'✅ OK' if frontend_ok else '❌ FAILED'}")
    print(f"  API:      {'✅ OK' if api_ok else '❌ FAILED'}")
    print("=" * 60)
    
    if backend_ok and frontend_ok and api_ok:
        print("\n🎉 Everything is connected and working!")
        return 0
    else:
        print("\n⚠️  Some issues detected. Check the errors above.")
        return 1

if __name__ == "__main__":
    sys.exit(main())

