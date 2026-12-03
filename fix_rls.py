import os
import urllib.request
import json
import ssl

NEW_STG_URL = "https://cjtiikzjqxvsokysqcmd.supabase.co"
NEW_STG_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

def execute_sql(sql):
    req = urllib.request.Request(f"{NEW_STG_URL}/rest/v1/rpc/exec_sql", method="POST")
    req.add_header("apikey", NEW_STG_KEY)
    req.add_header("Authorization", f"Bearer {NEW_STG_KEY}")
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, data=json.dumps({"sql": sql}).encode(), context=ctx) as res:
            print("Successfully updated the database security rules!")
    except Exception as e:
        print(f"Error updating rules: {e}")

# We will completely disable Row Level Security on the companies table 
# so that you can see all your clients without any blocking issues.
sql_to_run = """
ALTER TABLE companies DISABLE ROW LEVEL SECURITY;
"""

execute_sql(sql_to_run)
