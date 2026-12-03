import os
import urllib.request
import json
import ssl

NEW_STG_URL = "https://cjtiikzjqxvsokysqcmd.supabase.co"
NEW_STG_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

req = urllib.request.Request(f"{NEW_STG_URL}/rest/v1/", method="GET")
req.add_header("apikey", NEW_STG_KEY)
req.add_header("Authorization", f"Bearer {NEW_STG_KEY}")
req.add_header("Accept", "application/openapi+json")

try:
    with urllib.request.urlopen(req, context=ctx) as res:
        openapi = json.loads(res.read().decode())
        
        print("DOCUMENT REPOSITORY COLUMNS:")
        if 'document_repository' in openapi['definitions']:
            print(list(openapi['definitions']['document_repository']['properties'].keys()))
            
        print("\nDOCUMENT UPLOADS COLUMNS:")
        if 'document_uploads' in openapi['definitions']:
            print(list(openapi['definitions']['document_uploads']['properties'].keys()))
except Exception as e:
    print(f"Error: {e}")
