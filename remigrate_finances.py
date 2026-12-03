import os
import urllib.request
import json
import ssl

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

OLD_URL = 'https://fioehwoexsrshfnzdalb.supabase.co'
OLD_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY_FIOEHWOEXSRSHFNZDALB", "")

NEW_URL = 'https://cjtiikzjqxvsokysqcmd.supabase.co'
NEW_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

def fetch_table(url, key, table):
    req = urllib.request.Request(f"{url}/rest/v1/{table}?select=*", method='GET', headers={'apikey': key, 'Authorization': f'Bearer {key}'})
    try:
        with urllib.request.urlopen(req, context=ctx) as res:
            return json.loads(res.read().decode())
    except Exception as e:
        print(f"Error fetching {table}: {e}")
        return []

def insert_table(url, key, table, rows):
    if not rows: return
    
    # Fetch schema of new table to know which columns exist
    try:
        schema_req = urllib.request.Request(f"{url}/rest/v1/{table}?select=*&limit=1", method='GET', headers={'apikey': key, 'Authorization': f'Bearer {key}'})
        with urllib.request.urlopen(schema_req, context=ctx) as res:
            valid_columns = set(json.loads(res.read().decode())[0].keys())
    except Exception as e:
        print(f"Warning: Could not fetch schema for {table}, proceeding blindly. {e}")
        valid_columns = None

    success = 0
    for i, row in enumerate(rows):
        # Dynamically strip any columns that don't exist in the new database
        if valid_columns:
            row = {k: v for k, v in row.items() if k in valid_columns}
        else:
            # Fallback if schema fetch fails
            row.pop('deletion_requested_by', None)
            row.pop('released_at', None)
            row.pop('released_by', None)
        
        req = urllib.request.Request(f"{url}/rest/v1/{table}", method='POST', headers={
            'apikey': key, 
            'Authorization': f'Bearer {key}', 
            'Content-Type': 'application/json',
            'Prefer': 'return=minimal, resolution=merge-duplicates'
        })
        try:
            urllib.request.urlopen(req, data=json.dumps([row]).encode(), context=ctx)
            success += 1
        except Exception as e:
            try:
                err_body = e.read().decode()
                print(f"Error inserting row: {err_body}")
            except:
                pass
    print(f"Migrated {success}/{len(rows)} to {table} (WITH entity_id preserved!)")

def main():
    print("Fetching fund_disbursements from OLD database...")
    old_disbursements = fetch_table(OLD_URL, OLD_KEY, 'fund_disbursements')
    print(f"Found {len(old_disbursements)} disbursements.")
    if old_disbursements:
        insert_table(NEW_URL, NEW_KEY, 'fund_disbursements', old_disbursements)
        
    print("\nFetching company_admin_expenses from OLD database...")
    old_expenses = fetch_table(OLD_URL, OLD_KEY, 'company_admin_expenses')
    print(f"Found {len(old_expenses)} admin expenses.")
    if old_expenses:
        insert_table(NEW_URL, NEW_KEY, 'company_admin_expenses', old_expenses)
        
    print("Done!")

if __name__ == '__main__':
    main()
