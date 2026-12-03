import os
import urllib.request
import json
import ssl

NEW_STG_URL = "https://cjtiikzjqxvsokysqcmd.supabase.co"
NEW_STG_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

# Run a query to check if RLS is enabled on the companies table
# We can query pg_tables or pg_class if we have postgres access, but via REST API we can just use the service role key to call a custom RPC, OR we can test querying with ANON key vs SERVICE ROLE key.

ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNqdGlpa3pqcXh2c29reXNxY21kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODgxNTMzODAsImV4cCI6MjEwMzcyOTM4MH0.W82Y7wsDGGO8fkN0j1rvwe0gYEu4ihBcOaEGmPhfmHU"

print("Fetching companies with SERVICE_ROLE key...")
req1 = urllib.request.Request(f"{NEW_STG_URL}/rest/v1/companies?select=id")
req1.add_header("apikey", NEW_STG_KEY)
req1.add_header("Authorization", f"Bearer {NEW_STG_KEY}")
try:
    with urllib.request.urlopen(req1, context=ctx) as res:
        data1 = json.loads(res.read().decode())
        print(f"Service role found {len(data1)} companies.")
except Exception as e:
    print(f"Service role error: {e}")

print("Fetching companies with ANON key (no user token)...")
req2 = urllib.request.Request(f"{NEW_STG_URL}/rest/v1/companies?select=id")
req2.add_header("apikey", ANON_KEY)
req2.add_header("Authorization", f"Bearer {ANON_KEY}")
try:
    with urllib.request.urlopen(req2, context=ctx) as res:
        data2 = json.loads(res.read().decode())
        print(f"Anon key found {len(data2)} companies.")
except Exception as e:
    print(f"Anon key error: {e}")

