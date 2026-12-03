import os
import urllib.request
import json
import ssl

NEW_STG_URL = 'https://cjtiikzjqxvsokysqcmd.supabase.co'
NEW_STG_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

def fetch(table, select="*"):
    req = urllib.request.Request(f'{NEW_STG_URL}/rest/v1/{table}?select={select}&limit=5')
    req.add_header('apikey', NEW_STG_KEY)
    req.add_header('Authorization', f'Bearer {NEW_STG_KEY}')
    try:
        with urllib.request.urlopen(req, context=ctx) as res:
            data = json.loads(res.read().decode())
            print(f"--- {table} ---")
            print(json.dumps(data, indent=2))
    except Exception as e:
        print(f'Error fetching {table}: {e}')

fetch('companies', 'id,name,setup_type,logo_url')
fetch('document_uploads', '*')
fetch('document_repository', 'id,role')
