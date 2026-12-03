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

def fetch_old_docs():
    req = urllib.request.Request(f"{OLD_URL}/rest/v1/document_uploads?select=*", method='GET', headers={'apikey': OLD_KEY, 'Authorization': f'Bearer {OLD_KEY}'})
    try:
        with urllib.request.urlopen(req, context=ctx) as res:
            return json.loads(res.read().decode())
    except Exception as e:
        print(f"Error fetching old docs: {e}")
        return []

def verify_new_docs(doc_id):
    req = urllib.request.Request(f"{NEW_URL}/rest/v1/document_uploads?id=eq.{doc_id}", method='PATCH', headers={
        'apikey': NEW_KEY, 
        'Authorization': f'Bearer {NEW_KEY}', 
        'Content-Type': 'application/json'
    })
    try:
        urllib.request.urlopen(req, data=json.dumps({"is_verified": True}).encode(), context=ctx)
        return True
    except Exception as e:
        return False

def main():
    print("Fetching documents from OLD database to check compliance_status...")
    old_docs = fetch_old_docs()
    
    verified_count = 0
    for doc in old_docs:
        status = doc.get('compliance_status')
        if status in ['Yes', 'Completed', 'Approved']:
            if verify_new_docs(doc['id']):
                verified_count += 1
                
    print(f"✅ Successfully verified {verified_count} migrated documents in the NEW database!")

if __name__ == '__main__':
    main()
