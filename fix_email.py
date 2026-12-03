import urllib.request
import urllib.parse
import json

url = "https://fioehwoexsrshfnzdalb.supabase.co/rest/v1/companies?name=ilike.*Prachay*"
headers = {
    "apikey": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpb2Vod29leHNyc2hmbnpkYWxiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDc5NzgyNTIsImV4cCI6MjA2MzU1NDI1Mn0.V-XynlzmgcMr6cvTRe7udGDluP8MF9W5Zn9SiQBmktE",
    "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpb2Vod29leHNyc2hmbnpkYWxiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDc5NzgyNTIsImV4cCI6MjA2MzU1NDI1Mn0.V-XynlzmgcMr6cvTRe7udGDluP8MF9W5Zn9SiQBmktE"
}

req = urllib.request.Request(url, headers=headers)
try:
    with urllib.request.urlopen(req) as response:
        data = json.loads(response.read().decode())
        print("Found companies:", data)
        for c in data:
            if "Prachay" in c.get("name", ""):
                print("Updating company:", c["id"])
                # update csr_contact
                contact = c.get("csr_contact", {}) or {}
                if isinstance(contact, dict) and contact.get("email") == "john@gmail.com":
                    contact["email"] = ""
                
                update_url = f"https://fioehwoexsrshfnzdalb.supabase.co/rest/v1/companies?id=eq.{c['id']}"
                update_headers = dict(headers)
                update_headers["Content-Type"] = "application/json"
                update_headers["Prefer"] = "return=representation"
                
                payload = json.dumps({"csr_contact": contact}).encode()
                
                update_req = urllib.request.Request(update_url, data=payload, headers=update_headers, method="PATCH")
                with urllib.request.urlopen(update_req) as update_res:
                    print("Updated successfully:", update_res.read().decode())
                
except Exception as e:
    print("Error:", e)
    if hasattr(e, 'read'):
        print(e.read().decode())
