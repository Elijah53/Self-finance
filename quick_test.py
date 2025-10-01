#!/usr/bin/env python3
import requests
import json
import uuid

BASE_URL = "https://moneywizard.preview.emergentagent.com/api"

def test_registration_and_analytics():
    # Test with a new unique user
    unique_id = str(uuid.uuid4())[:8]
    test_user = {
        "username": f"testuser_{unique_id}",
        "email": f"test_{unique_id}@example.com",
        "password": "TestPass123!"
    }
    
    print("Testing User Registration...")
    try:
        response = requests.post(f"{BASE_URL}/auth/register", json=test_user, timeout=10)
        print(f"Registration Status: {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            token = data["access_token"]
            print("✅ Registration successful")
            
            # Test analytics with the new user
            print("\nTesting Analytics...")
            headers = {"Authorization": f"Bearer {token}"}
            analytics_response = requests.get(f"{BASE_URL}/analytics/summary", headers=headers, timeout=10)
            print(f"Analytics Status: {analytics_response.status_code}")
            if analytics_response.status_code == 200:
                print("✅ Analytics successful")
                print(f"Analytics Data: {analytics_response.json()}")
            else:
                print(f"❌ Analytics failed: {analytics_response.text}")
        else:
            print(f"❌ Registration failed: {response.text}")
    except Exception as e:
        print(f"❌ Test failed: {e}")

if __name__ == "__main__":
    test_registration_and_analytics()