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

def fetch_old_docs():
    req = urllib.request.Request(f"{OLD_URL}/rest/v1/document_uploads?select=*", method='GET', headers={'apikey': OLD_KEY, 'Authorization': f'Bearer {OLD_KEY}'})
    try:
        with urllib.request.urlopen(req, context=ctx) as res:
            return json.loads(res.read().decode())
    except Exception as e:
        print(f"Error fetching old documents: {e}")
        return []

def insert_new_docs(rows):
    if not rows: return
    success = 0
    for i, row in enumerate(rows):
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
                                print(f"Removed missing column: {missing_col}")
                                continue
                except Exception:
                    pass
                print(f"Error inserting row {i+1}: {err_body}")
                break
            except Exception as e:
                print(f"Error inserting row {i+1}: {e}")
                break
    print(f"✅ Inserted {success}/{len(rows)} documents into NEW database")

def main():
    print("Fetching documents from OLD database...")
    old_docs = fetch_old_docs()
    print(f"Found {len(old_docs)} documents.")

    if not old_docs:
        print("No documents to migrate.")
        return

    print("Migrating to NEW database...")
    insert_new_docs(old_docs)
    print("Migration complete!")

if __name__ == '__main__':
    main()
