import os
import urllib.request
import json
import ssl

print("==================================================")
print("🚀 STARTING DOCUMENT METADATA PUMP")
print("==================================================")

OLD_CSR_URL = "https://fioehwoexsrshfnzdalb.supabase.co"
OLD_CSR_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY_FIOEHWOEXSRSHFNZDALB", "")

NEW_STG_URL = "https://cjtiikzjqxvsokysqcmd.supabase.co"
NEW_STG_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

def fetch_table(url, key, table):
    req = urllib.request.Request(f"{url}/rest/v1/{table}?select=*")
    req.add_header("apikey", key)
    req.add_header("Authorization", f"Bearer {key}")
    try:
        with urllib.request.urlopen(req, context=ctx) as res:
            return json.loads(res.read().decode())
    except Exception as e:
        print(f"Error fetching {table}: {e}")
        return []

def upsert_table(url, key, table, data):
    if not data: return 0
    req = urllib.request.Request(f"{url}/rest/v1/{table}", method="POST")
    req.add_header("apikey", key)
    req.add_header("Authorization", f"Bearer {key}")
    req.add_header("Content-Type", "application/json")
    req.add_header("Prefer", "resolution=merge-duplicates")
    try:
        with urllib.request.urlopen(req, data=json.dumps(data).encode(), context=ctx) as res:
            return len(data)
    except Exception as e:
        print(f"Error upserting {table}: {e}")
        if hasattr(e, 'read'): print(e.read().decode())
        return 0

old_repos = fetch_table(OLD_CSR_URL, OLD_CSR_KEY, "document_repository")
old_docs = fetch_table(OLD_CSR_URL, OLD_CSR_KEY, "document_uploads")
old_companies = fetch_table(OLD_CSR_URL, OLD_CSR_KEY, "companies")
new_companies = fetch_table(NEW_STG_URL, NEW_STG_KEY, "companies")
new_repos = fetch_table(NEW_STG_URL, NEW_STG_KEY, "document_repository")

# Map old company IDs to new company IDs based on name
name_to_new_id = {c["name"].strip().lower(): c["id"] for c in new_companies if c.get("name")}
old_id_to_new_id = {}

for old_c in old_companies:
    if old_c.get("name") and old_c["name"].strip().lower() in name_to_new_id:
        old_id_to_new_id[old_c["id"]] = name_to_new_id[old_c["name"].strip().lower()]

# Allowed columns based on new unified schema
REPO_COLS = {"id", "category", "role", "step_number", "document_name", "action_type", "description", "responsibility", "created_at"}
DOC_COLS = {"id", "document_repository_id", "company_id", "ngo_id", "project_id", "file_name", "file_url", "bucket_path", "uploaded_by", "uploaded_at", "status", "created_at"}

# Map repos by name to avoid duplicating seeded rows
new_repo_names = {r.get("document_name", "").strip().lower(): r["id"] for r in new_repos}
old_repo_to_new_repo = {}

cleaned_repos = []
start_step = 1000

for repo in old_repos:
    name = repo.get("name", "").strip().lower()
    
    if name in new_repo_names:
        # It already exists in the new DB, just map the ID
        old_repo_to_new_repo[repo["id"]] = new_repo_names[name]
    else:
        # We must insert it, but give it a safe unique step_number to avoid constraints
        old_role = str(repo.get("role", "")).strip().lower()
        repo["role"] = "ngo" if "ngo" in old_role else "company"
        
        repo["step_number"] = start_step
        start_step += 1
        
        repo["document_name"] = repo.get("document_name") or repo.get("name", "Unknown Document")
        repo["action_type"] = repo.get("action_type", "Upload")
        repo["responsibility"] = repo.get("responsibility", "Admin")
        repo["category"] = repo.get("category", "compliance")
        
        cleaned = {k: v for k, v in repo.items() if k in REPO_COLS}
        cleaned_repos.append(cleaned)
        old_repo_to_new_repo[repo["id"]] = repo["id"] # Kept the same ID for insertion
    
# Map and clean documents
cleaned_docs = []
for doc in old_docs:
    if doc.get("company_id") in old_id_to_new_id:
        doc["company_id"] = old_id_to_new_id[doc["company_id"]]
    else:
        doc["company_id"] = None # Orphaned or new company didn't migrate
        
    if doc.get("document_repository_id") in old_repo_to_new_repo:
        doc["document_repository_id"] = old_repo_to_new_repo[doc["document_repository_id"]]
    
    has_company = bool(doc.get("company_id"))
    has_ngo = bool(doc.get("ngo_id"))
    
    # Must have EXACTLY ONE of company_id or ngo_id to pass check_uploader constraint
    if (has_company and not has_ngo) or (not has_company and has_ngo):
        cleaned = {k: v for k, v in doc.items() if k in DOC_COLS}
        cleaned_docs.append(cleaned)

# Upload repos
inserted_repos = upsert_table(NEW_STG_URL, NEW_STG_KEY, "document_repository", cleaned_repos)
print(f"SUCCESS: Inserted {inserted_repos} out of {len(cleaned_repos)} rows into document_repository.")

# Upload docs
inserted = upsert_table(NEW_STG_URL, NEW_STG_KEY, "document_uploads", cleaned_docs)
print(f"SUCCESS: Inserted {inserted} out of {len(cleaned_docs)} rows into document_uploads.")
print("🎉 COMPLIANCE DOCUMENTS METADATA MIGRATED!")
