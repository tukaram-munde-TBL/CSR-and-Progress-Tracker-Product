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
            print("Successfully updated database schema!")
    except Exception as e:
        print(f"Failed to execute SQL: {e}")

# The user might not have exec_sql.
# Instead of SQL, we can just fetch all companies and check if they have Gantt projects, but we need flags.
# Actually, if we just want a strict separation, we can add `product_type` column to companies?
# Let's ask the user to run the SQL in Supabase dashboard to add a column:
# ALTER TABLE companies ADD COLUMN is_gantt BOOLEAN DEFAULT FALSE;
# ALTER TABLE companies ADD COLUMN is_csr BOOLEAN DEFAULT FALSE;

