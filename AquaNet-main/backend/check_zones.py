import urllib.request, json, socket
socket.setdefaulttimeout(60)
BASE = "http://localhost:8000"
data = json.dumps({"username":"fisherman1","password":"password123"}).encode()
req = urllib.request.Request(f"{BASE}/api/auth/login", data=data, headers={"Content-Type":"application/json"})
token = json.loads(urllib.request.urlopen(req).read())["access_token"]
req2 = urllib.request.Request(f"{BASE}/api/zones", headers={"Authorization": f"Bearer {token}"})
zones = json.loads(urllib.request.urlopen(req2).read())
print(f"ZONES_COUNT={len(zones)}")
for z in zones[:3]:
    print(f"  id={z['id']} conf={z['confidence']} lat={z['lat']} lon={z['lon']} status={z['status']} species={z.get('primary_species','N/A')}")
