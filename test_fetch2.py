import os
import urllib.request
import json
import ssl

URL = "https://cjtiikzjqxvsokysqcmd.supabase.co"
ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNqdGlpa3pqcXh2c29reXNxY21kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODgxNTMzODAsImV4cCI6MjEwMzcyOTM4MH0.W82Y7wsDGGO8fkN0j1rvwe0gYEu4ihBcOaEGmPhfmHU"
SERVICE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

tables = ['companies', 'company_users', 'projects', 'ngos']
for t in tables:
    req = urllib.request.Request(f"{URL}/rest/v1/{t}?select=id&limit=1")
    req.add_header("apikey", SERVICE_KEY)
    req.add_header("Authorization", f"Bearer {SERVICE_KEY}")
    try:
        with urllib.request.urlopen(req, context=ctx) as res:
            data = json.loads(res.read().decode())
            print(f"Table {t}: success, length {len(data)}")
    except Exception as e:
        print(f"Table {t}: Error {e}")
