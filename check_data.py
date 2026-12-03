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
    req = urllib.request.Request(f"{NEW_STG_URL}/rest/v1/{table}?select=*")
    req.add_header("apikey", NEW_STG_KEY)
    req.add_header("Authorization", f"Bearer {NEW_STG_KEY}")
    try:
        with urllib.request.urlopen(req, context=ctx) as res:
            return json.loads(res.read().decode())
    except Exception as e:
        print(f"Error fetching {table}: {e}")
        return []

print("=== CHECKING DATABASE DATA ===")
tables = [
    "companies",
    "gantt_projects",
    "gantt_tasks",
    "gantt_map_markers",
    "gantt_client_evolutions"
]

data = {}
for table in tables:
    data[table] = fetch_table(table)
    print(f"Found {len(data[table])} rows in {table}")

veerayatan_primary = "e9c9541e-1984-40a3-ab8f-501abfcf99a9"
print(f"\n--- Data for Veerayatan (Primary ID: {veerayatan_primary}) ---")

for table in tables[1:]:
    items = [item for item in data[table] if item.get("client_id") == veerayatan_primary]
    print(f"{table}: {len(items)}")

print("\n--- Listing ALL client_ids in gantt_tasks ---")
c_ids = set([t.get("client_id") for t in data["gantt_tasks"]])
for c_id in c_ids:
    comp = next((c for c in data["companies"] if c["id"] == c_id), None)
    name = comp["name"] if comp else "UNKNOWN COMPANY"
    print(f"  {c_id} ({name}) - {len([t for t in data['gantt_tasks'] if t.get('client_id') == c_id])} tasks")
