import os
import urllib.request
import json
import ssl
import re
from urllib.error import HTTPError

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

OLD_URL = 'https://fioehwoexsrshfnzdalb.supabase.co'
OLD_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY_FIOEHWOEXSRSHFNZDALB", "")

NEW_URL = 'https://cjtiikzjqxvsokysqcmd.supabase.co'
NEW_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

def fetch_old_table(table):
    req = urllib.request.Request(f"{OLD_URL}/rest/v1/{table}?select=*", method='GET', headers={'apikey': OLD_KEY, 'Authorization': f'Bearer {OLD_KEY}'})
    try:
        with urllib.request.urlopen(req, context=ctx) as res:
            return json.loads(res.read().decode())
    except Exception as e:
        print(f"Error fetching old {table}: {e}")
        return []

def fetch_new_table(table):
    req = urllib.request.Request(f"{NEW_URL}/rest/v1/{table}?select=*", method='GET', headers={'apikey': NEW_KEY, 'Authorization': f'Bearer {NEW_KEY}'})
    try:
        with urllib.request.urlopen(req, context=ctx) as res:
            return json.loads(res.read().decode())
    except Exception as e:
        print(f"Error fetching new {table}: {e}")
        return []

def fix_existing_company_docs():
    old_docs = fetch_old_table('document_uploads')
    new_docs = fetch_new_table('document_uploads')
    
    old_status_map = {}
    for d in old_docs:
        old_status_map[d.get('id')] = d.get('compliance_status')
    
    count = 0
    for d in new_docs:
        old_status = old_status_map.get(d.get('id'))
        if old_status in ['Yes', 'Completed', 'Approved'] and not d.get('is_verified'):
            req = urllib.request.Request(f"{NEW_URL}/rest/v1/document_uploads?id=eq.{d['id']}", method='PATCH', headers={
                'apikey': NEW_KEY, 
                'Authorization': f'Bearer {NEW_KEY}', 
                'Content-Type': 'application/json'
            })
            try:
                urllib.request.urlopen(req, data=json.dumps({"is_verified": True}).encode(), context=ctx)
                count += 1
            except Exception as e:
                pass
    print(f"✅ Fixed is_verified for {count} existing company documents")

def insert_ngo_docs(rows):
    if not rows: return
    success = 0
    for i, row in enumerate(rows):
        # Convert compliance_status to is_verified
        status = row.pop('compliance_status', None)
        row['is_verified'] = True if status in ['Yes', 'Completed', 'Approved'] else False
        
        while True:
            req = urllib.request.Request(f"{NEW_URL}/rest/v1/document_uploads", method='POST', headers={
                'apikey': NEW_KEY, 
                'Authorization': f'Bearer {NEW_KEY}', 
                'Content-Type': 'application/json',
                'Prefer': 'return=minimal, resolution=merge-duplicates'
            })
            try:
                urllib.request.urlopen(req, data=json.dumps([row]).encode(), context=ctx)
                success += 1
                break
            except HTTPError as e:
                err_body = e.read().decode()
                try:
                    err_json = json.loads(err_body)
                    if err_json.get("code") == "PGRST204" and "Could not find the" in err_json.get("message", ""):
                        match = re.search(r"Could not find the '(.*?)' column", err_json["message"])
                        if match:
                            missing_col = match.group(1)
                            if missing_col in row:
                                del row[missing_col]
                                continue
                except Exception:
                    pass
                if "duplicate key value" not in err_body:
                    print(f"Error inserting NGO doc (row {i+1}): {err_body}")
                break
            except Exception as e:
                break
    print(f"✅ Migrated {success}/{len(rows)} NGO documents into document_uploads")

def main():
    print("--- 1. Fixing Company Document Gauges ---")
    fix_existing_company_docs()

    print("--- 2. Migrating NGO Documents ---")
    old_ngo_docs = fetch_old_table('ngo_documents')
    insert_ngo_docs(old_ngo_docs)
    
    print("ALL FIXES COMPLETE!")

if __name__ == '__main__':
    main()
