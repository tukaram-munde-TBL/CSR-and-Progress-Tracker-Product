import os
import urllib.request
import json
import ssl

NEW_STG_URL = "https://cjtiikzjqxvsokysqcmd.supabase.co"
NEW_STG_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

def fetch_tasks():
    req = urllib.request.Request(f"{NEW_STG_URL}/rest/v1/gantt_tasks?select=id,name,client_id")
    req.add_header("apikey", NEW_STG_KEY)
    req.add_header("Authorization", f"Bearer {NEW_STG_KEY}")
    
    try:
        with urllib.request.urlopen(req, context=ctx) as response:
            data = json.loads(response.read().decode('utf-8'))
            print(f"Total tasks in DB: {len(data)}")
            
            client_counts = {}
            for t in data:
                c_id = t.get("client_id")
                client_counts[c_id] = client_counts.get(c_id, 0) + 1
            
            print("Tasks per client_id:")
            for cid, count in client_counts.items():
                print(f" - {cid}: {count} tasks")
                
    except Exception as e:
        print(f"Error: {e}")

fetch_tasks()
