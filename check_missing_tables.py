import os
import urllib.request
import json
import ssl

NEW_STG_URL = "https://cjtiikzjqxvsokysqcmd.supabase.co"
NEW_STG_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

def fetch_table(table):
    req = urllib.request.Request(f"{NEW_STG_URL}/rest/v1/{table}?limit=1")
    req.add_header("apikey", NEW_STG_KEY)
    req.add_header("Authorization", f"Bearer {NEW_STG_KEY}")
    try:
        with urllib.request.urlopen(req, context=ctx) as res:
            return "EXISTS"
    except Exception as e:
        return f"ERROR: {e}"

tables = [
    "companies",
    "company_subscriptions",
    "subscription_plans"
]

for t in tables:
    print(f"{t}: {fetch_table(t)}")

# Let's get the columns of companies
req = urllib.request.Request(f"{NEW_STG_URL}/rest/v1/companies?limit=1")
req.add_header("apikey", NEW_STG_KEY)
req.add_header("Authorization", f"Bearer {NEW_STG_KEY}")
try:
    with urllib.request.urlopen(req, context=ctx) as res:
        data = json.loads(res.read().decode())
        if len(data) > 0:
            print("Columns in companies:", list(data[0].keys()))
except Exception as e:
    pass
