import asyncio
import httpx
import sys
import os

# Base URL for local dev
BASE_URL = "http://localhost:8000"

async def test_adaptive_ml():
    async with httpx.AsyncClient() as client:
        # 1. Login to get token
        login_res = await client.post(
            f"{BASE_URL}/api/auth/login",
            json={"username": "fisherman1", "password": "fish123"}
        )
        if login_res.status_code != 200:
            print(f"Login failed: {login_res.status_code}, {login_res.text}")
            return
        
        token = login_res.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}
        
        print("--- STEP 1: Bootstrapping Feedback Data ---")
        # Call the dev endpoint to seed Z001 success and Z002 failure
        boot_res = await client.post(f"{BASE_URL}/api/trips/dev/bootstrap", headers=headers)
        print(f"Bootstrap Status: {boot_res.status_code}, {boot_res.json()}")

        print("\n--- STEP 2: Verifying Adaptive Scoring ---")
        # Fetch zones
        zones_res = await client.get(f"{BASE_URL}/api/zones", headers=headers)
        zones = zones_res.json()["zones"]
        
        z001 = next((z for z in zones if z["id"] == "Z001"), None)
        z002 = next((z for z in zones if z["id"] == "Z002"), None)
        
        if z001:
            print(f"\nZONE Z001 (Success Cluster):")
            print(f"  Confidence: {z001['confidence_pct']}%")
            print(f"  Reasons: {z001['reasons']}")
            print(f"  Hist Adjustment: {z001['historical_adjustment_pct']}%")
            
            assert any("Historically high" in r for r in z001['reasons']), "Z001 should have success reason"
        
        if z002:
            print(f"\nZONE Z002 (Failure Cluster):")
            print(f"  Confidence: {z002['confidence_pct']}%")
            print(f"  Reasons: {z002['reasons']}")
            print(f"  Hist Adjustment: {z002['historical_adjustment_pct']}%")
            
            assert any("Low historical success" in r for r in z002['reasons']), "Z002 should have failure reason"

        print("\n--- DONE: Adaptive ML Logic Verified ---")

if __name__ == "__main__":
    asyncio.run(test_adaptive_ml())
