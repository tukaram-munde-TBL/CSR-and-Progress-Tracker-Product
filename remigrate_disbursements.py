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
    success = 0
    for i, row in enumerate(rows):
        # Remove only deletion_requested_by, KEEP entity_id this time!
        row.pop('deletion_requested_by', None)

        while True:
            req = urllib.request.Request(f"{url}/rest/v1/{table}", method='POST', headers={
                'apikey': key, 
                'Authorization': f'Bearer {key}', 
                'Content-Type': 'application/json',
                'Prefer': 'return=minimal, resolution=merge-duplicates'
            })
            try:
                urllib.request.urlopen(req, data=json.dumps([row]).encode(), context=ctx)
                success += 1
                break
            except Exception as e:
                try:
                    err_body = e.read().decode()
                    if "duplicate key value" not in err_body:
                        print(f"Error inserting row: {err_body}")
                    else:
                        # If duplicate, we should UPSERT it so entity_id gets overwritten properly!
                        req = urllib.request.Request(f"{url}/rest/v1/{table}", method='POST', headers={
                            'apikey': key, 
                            'Authorization': f'Bearer {key}', 
                            'Content-Type': 'application/json',
                            'Prefer': 'return=minimal, resolution=merge-duplicates'
                        })
                        try:
                            urllib.request.urlopen(req, data=json.dumps([row]).encode(), context=ctx)
                            success += 1
                        except:
                            pass
                except:
                    pass
                break
    print(f"Migrated {success}/{len(rows)} to {table} (WITH entity_id preserved!)")

def main():
    print("Fetching fund_disbursements from OLD database...")
    old_disbursements = fetch_table(OLD_URL, OLD_KEY, 'fund_disbursements')
    print(f"Found {len(old_disbursements)} disbursements.")
    if old_disbursements:
        insert_table(NEW_URL, NEW_KEY, 'fund_disbursements', old_disbursements)
    print("Done!")

if __name__ == '__main__':
    main()
