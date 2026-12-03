import os
import urllib.request
import json
import ssl

NEW_STG_URL = "https://cjtiikzjqxvsokysqcmd.supabase.co"
NEW_STG_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

req = urllib.request.Request(f"{NEW_STG_URL}/rest/v1/gantt_projects?select=id,client_id")
req.add_header("apikey", NEW_STG_KEY)
req.add_header("Authorization", f"Bearer {NEW_STG_KEY}")

try:
    with urllib.request.urlopen(req, context=ctx) as res:
        data = json.loads(res.read().decode())
        print(f"Total gantt projects: {len(data)}")
        for p in data:
            print(f"Project ID: {p['id']}, Client ID: {p['client_id']}")
except Exception as e:
    print(f"Error: {e}")
