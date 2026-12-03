import os
import urllib.request
import json
import ssl

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

# OLD CSR Database
OLD_URL = 'https://fioehwoexsrshfnzdalb.supabase.co'
OLD_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY_FIOEHWOEXSRSHFNZDALB", "")

# NEW Staging Database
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
    for row in rows:
        req = urllib.request.Request(f"{NEW_URL}/rest/v1/document_uploads", method='POST', headers={
            'apikey': NEW_KEY, 
            'Authorization': f'Bearer {NEW_KEY}', 
            'Content-Type': 'application/json',
            'Prefer': 'return=minimal, resolution=merge-duplicates'
        })
        try:
            urllib.request.urlopen(req, data=json.dumps([row]).encode(), context=ctx)
            success += 1
        except Exception as e:
            pass # Ignore duplicates or errors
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
