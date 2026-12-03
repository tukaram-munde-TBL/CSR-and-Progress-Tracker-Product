import os
import urllib.request
import json
import ssl

NEW_STG_URL = "https://cjtiikzjqxvsokysqcmd.supabase.co"
NEW_STG_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

def fetch_profiles():
    req = urllib.request.Request(f"{NEW_STG_URL}/rest/v1/profiles?select=id,role")
    req.add_header("apikey", NEW_STG_KEY)
    req.add_header("Authorization", f"Bearer {NEW_STG_KEY}")
    try:
        with urllib.request.urlopen(req, context=ctx) as res:
            return json.loads(res.read().decode())
    except Exception as e:
        print(f"Failed to fetch profiles: {e}")
        return []

def patch_role(profile_id, new_role):
    req = urllib.request.Request(f"{NEW_STG_URL}/rest/v1/profiles?id=eq.{profile_id}", method="PATCH")
    req.add_header("apikey", NEW_STG_KEY)
    req.add_header("Authorization", f"Bearer {NEW_STG_KEY}")
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, data=json.dumps({"role": new_role}).encode(), context=ctx) as res:
            print(f"Successfully updated profile {profile_id} to role: {new_role}")
    except Exception as e:
        print(f"Failed to patch profile: {e}")

profiles = fetch_profiles()
updated = 0
for p in profiles:
    current_role = str(p.get("role")).lower()
    if current_role == "super admin" or current_role == "super_admin":
        print(f"Found user with role '{current_role}'. Changing to 'admin' to satisfy security rules...")
        patch_role(p["id"], "admin")
        updated += 1

if updated == 0:
    print("No super_admin users found. The RLS policy might be blocking you for another reason.")
else:
    print(f"Successfully fixed {updated} admin profiles!")
