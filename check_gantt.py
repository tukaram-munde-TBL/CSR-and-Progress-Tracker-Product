import os
import urllib.request
import json
import ssl

OLD_GANTT_URL = 'https://amfnkkdmzicqzykcpdkk.supabase.co'
OLD_GANTT_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY_AMFNKKDMZICQZYKCPDKK", "")

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

def fetch_table(url, key, table):
    req = urllib.request.Request(f'{url}/rest/v1/{table}?select=*')
    req.add_header('apikey', key)
    req.add_header('Authorization', f'Bearer {key}')
    try:
        with urllib.request.urlopen(req, context=ctx) as res:
            return json.loads(res.read().decode())
    except Exception as e:
        print(f'Error: {e}')
        return []

clients = fetch_table(OLD_GANTT_URL, OLD_GANTT_KEY, 'companies')
projects = fetch_table(OLD_GANTT_URL, OLD_GANTT_KEY, 'projects')

print(f'Found {len(clients)} clients and {len(projects)} projects.')
for p in projects:
    c_id = p.get('client_id')
    c = next((c for c in clients if c['id'] == c_id), {})
    print(f'Project: {p.get("name")} -> Client: {c.get("name")}')
