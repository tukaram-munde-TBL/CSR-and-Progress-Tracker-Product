import os
import urllib.request
import json
import ssl

NEW_STG_URL = "https://cjtiikzjqxvsokysqcmd.supabase.co"
NEW_STG_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

req = urllib.request.Request(f"{NEW_STG_URL}/rest/v1/profiles?select=email,role,full_name")
req.add_header("apikey", NEW_STG_KEY)
req.add_header("Authorization", f"Bearer {NEW_STG_KEY}")

try:
    with urllib.request.urlopen(req, context=ctx) as res:
        profiles = json.loads(res.read().decode())
        print(f"Found {len(profiles)} profiles:")
        for p in profiles:
            if "admin" in str(p.get("role")).lower() or p.get("role") == "admin":
                print(f" - {p.get('full_name')} ({p.get('email')}): {p.get('role')}")
except Exception as e:
    print(f"Error: {e}")
