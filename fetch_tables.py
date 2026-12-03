import os
import urllib.request
import json
import sys

OLD_CSR_URL = "https://fioehwoexsrshfnzdalb.supabase.co"
OLD_CSR_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY_FIOEHWOEXSRSHFNZDALB", "")

OLD_GANTT_URL = "https://amfnkkdmzicqzykcpdkk.supabase.co"
OLD_GANTT_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY_AMFNKKDMZICQZYKCPDKK", "")

NEW_STG_URL = "https://cjtiikzjqxvsokysqcmd.supabase.co"
NEW_STG_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

def get_openapi(url, key):
    req = urllib.request.Request(f"{url}/rest/v1/?apikey={key}")
    try:
        with urllib.request.urlopen(req) as response:
            return json.loads(response.read().decode())
    except Exception as e:
        print(f"Error fetching {url}: {e}")
        return None

def extract_tables(openapi_data):
    if not openapi_data or 'definitions' not in openapi_data: return []
    tables = []
    for k, v in openapi_data['definitions'].items():
        if k == 'auth' or 'properties' not in v: continue
        tables.append({
            'name': k,
            'columns': list(v['properties'].keys())
        })
    return tables

print("--- OLD CSR TABLES ---")
old_csr_data = get_openapi(OLD_CSR_URL, OLD_CSR_KEY)
for t in extract_tables(old_csr_data):
    print(f"{t['name']}: {', '.join(t['columns'])}")

print("\n--- OLD GANTT TABLES ---")
old_gantt_data = get_openapi(OLD_GANTT_URL, OLD_GANTT_KEY)
for t in extract_tables(old_gantt_data):
    print(f"{t['name']}: {', '.join(t['columns'])}")

print("\n--- NEW STAGING TABLES ---")
new_stg_data = get_openapi(NEW_STG_URL, NEW_STG_KEY)
for t in extract_tables(new_stg_data):
    print(f"{t['name']}: {', '.join(t['columns'])}")
