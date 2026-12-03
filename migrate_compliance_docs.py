import os
import urllib.request
import json
import ssl

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

# Replace with your actual project URL and Service Role Key
url_base = 'https://cjtiikzjqxvsokysqcmd.supabase.co'
key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

def fetch_table(table):
    req = urllib.request.Request(f"{url_base}/rest/v1/{table}?select=*", method='GET', headers={'apikey': key, 'Authorization': f'Bearer {key}'})
    try:
        with urllib.request.urlopen(req, context=ctx) as res:
            return json.loads(res.read().decode())
    except Exception as e:
        print(f"Error fetching {table}:", e)
        return []

def insert_table(table, rows):
    if not rows: return
    success = 0
    for row in rows:
        req = urllib.request.Request(f"{url_base}/rest/v1/{table}", method='POST', headers={
            'apikey': key, 
            'Authorization': f'Bearer {key}', 
            'Content-Type': 'application/json',
            'Prefer': 'return=minimal, resolution=merge-duplicates'
        })
        try:
            urllib.request.urlopen(req, data=json.dumps([row]).encode(), context=ctx)
            success += 1
        except Exception as e:
            print(f"Error inserting row: {e}")
    print(f"Inserted {success}/{len(rows)} into {table}")

def main():
    print("Fetching compliance_documents...")
    old_docs = fetch_table('compliance_documents')
    print(f"Found {len(old_docs)} old documents.")

    if not old_docs:
        print("No documents to migrate.")
        return

    # Map old columns to new document_uploads columns
    new_docs = []
    for d in old_docs:
        new_doc = {
            'id': d.get('id'),
            'document_repository_id': d.get('document_repository_id'),
            'company_id': d.get('company_id'),
            'project_id': d.get('project_id'),
            'entity_id': d.get('entity_id'),
            'file_url': d.get('file_url'),
            'file_name': d.get('file_name'),
            'uploaded_by': d.get('uploaded_by'),
            'uploaded_at': d.get('uploaded_at'),
            'status': d.get('status', 'active'),
            'is_verified': d.get('is_verified', False),
            'verified_at': d.get('verified_at'),
            'verified_by': d.get('verified_by')
        }
        # Remove any None values
        new_doc = {k: v for k, v in new_doc.items() if v is not None}
        new_docs.append(new_doc)

    print("Migrating to document_uploads...")
    insert_table('document_uploads', new_docs)
    print("Migration complete!")

if __name__ == '__main__':
    main()
