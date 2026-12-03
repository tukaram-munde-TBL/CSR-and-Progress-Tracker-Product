import os
import urllib.request
import json
import ssl

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

url = 'https://cjtiikzjqxvsokysqcmd.supabase.co/rest/v1/document_uploads?select=id,file_name,ngo_id,company_id'
key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
req = urllib.request.Request(url, method='GET', headers={'apikey': key, 'Authorization': f'Bearer {key}'})

try:
    with urllib.request.urlopen(req, context=ctx) as res:
        data = json.loads(res.read().decode())
        print(f'Total document_uploads: {len(data)}')
        company_docs = [d for d in data if not d.get('ngo_id') and d.get('company_id')]
        print(f'Company docs in document_uploads: {len(company_docs)}')
except Exception as e:
    print('Error:', e)
