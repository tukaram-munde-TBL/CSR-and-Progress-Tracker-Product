import os
import urllib.request
import json
import ssl

print("==================================================")
print("🚀 STARTING DUPLICATE CLIENT MERGER")
print("==================================================")

NEW_STG_URL = "https://cjtiikzjqxvsokysqcmd.supabase.co"
NEW_STG_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

def fetch_table(table):
    req = urllib.request.Request(f"{NEW_STG_URL}/rest/v1/{table}?select=*&order=created_at.asc")
    req.add_header("apikey", NEW_STG_KEY)
    req.add_header("Authorization", f"Bearer {NEW_STG_KEY}")
    try:
        with urllib.request.urlopen(req, context=ctx) as res:
            return json.loads(res.read().decode())
    except Exception as e:
        print(f"Error fetching {table}: {e}")
        return []

def execute_rpc(function_name, payload):
    req = urllib.request.Request(f"{NEW_STG_URL}/rest/v1/rpc/{function_name}", method="POST")
    req.add_header("apikey", NEW_STG_KEY)
    req.add_header("Authorization", f"Bearer {NEW_STG_KEY}")
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, data=json.dumps(payload).encode(), context=ctx) as res:
            return True
    except Exception as e:
        print(f"RPC {function_name} failed: {e}")
        return False
        
def delete_company(company_id):
    req = urllib.request.Request(f"{NEW_STG_URL}/rest/v1/companies?id=eq.{company_id}", method="DELETE")
    req.add_header("apikey", NEW_STG_KEY)
    req.add_header("Authorization", f"Bearer {NEW_STG_KEY}")
    try:
        with urllib.request.urlopen(req, context=ctx) as res:
            return True
    except Exception as e:
        error_body = e.read().decode() if hasattr(e, 'read') else str(e)
        print(f"        Delete failed: {e} - {error_body}")
        return False

def patch_table(table, column, old_id, new_id):
    req = urllib.request.Request(f"{NEW_STG_URL}/rest/v1/{table}?{column}=eq.{old_id}", method="PATCH")
    req.add_header("apikey", NEW_STG_KEY)
    req.add_header("Authorization", f"Bearer {NEW_STG_KEY}")
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, data=json.dumps({column: new_id}).encode(), context=ctx) as res:
            pass
    except Exception as e:
        error_body = e.read().decode() if hasattr(e, 'read') else str(e)
        print(f"        Patch {table} failed: {e} - {error_body}")

companies = fetch_table("companies")

name_groups = {}
for c in companies:
    if not c.get("name"): continue
    name = c["name"].strip().lower()
    if name not in name_groups:
        name_groups[name] = []
    name_groups[name].append(c)

merged_count = 0

for name, group in name_groups.items():
    if len(group) > 1:
        print(f"\nFound {len(group)} duplicates for: {group[0]['name']}")
        
        # The oldest one is kept as the primary
        primary = group[0]
        duplicates = group[1:]
        
        for dup in duplicates:
            print(f"  Mapping Gantt/CSR data from duplicate ({dup['id']}) to Primary ({primary['id']})")
            
            # Map Gantt tables
            patch_table("gantt_projects", "client_id", dup["id"], primary["id"])
            patch_table("gantt_tasks", "client_id", dup["id"], primary["id"])
            patch_table("gantt_expenses", "client_id", dup["id"], primary["id"])
            patch_table("gantt_time_logs", "client_id", dup["id"], primary["id"])
            patch_table("gantt_client_bg_images", "client_id", dup["id"], primary["id"])
            
            # Map CSR tables
            patch_table("document_uploads", "company_id", dup["id"], primary["id"])
            patch_table("company_users", "company_id", dup["id"], primary["id"])
            patch_table("profiles", "client_id", dup["id"], primary["id"])
            patch_table("gantt_mom_meetings", "client_id", dup["id"], primary["id"])
            patch_table("gantt_map_markers", "client_id", dup["id"], primary["id"])
            patch_table("gantt_client_evolutions", "client_id", dup["id"], primary["id"])
            
            print(f"  Deleting duplicate company record...")
            delete_company(dup["id"])
            merged_count += 1

print(f"\n🎉 Finished! Merged and removed {merged_count} duplicate clients.")
