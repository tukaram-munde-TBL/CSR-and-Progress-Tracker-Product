import os
import urllib.request
import json
import uuid
import sys

# ==============================================================================
# SECURE DATA PUMP SCRIPT (NO DEPENDENCIES NEEDED)
# ==============================================================================
# This script ONLY READS from your old databases. It will NEVER modify or delete
# your existing live data. It only WRITES to the new Staging database.
# ==============================================================================

# 1. ADD YOUR OLD CSR KEYS HERE
OLD_CSR_URL = "https://fioehwoexsrshfnzdalb.supabase.co"
OLD_CSR_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY_FIOEHWOEXSRSHFNZDALB", "")
# 2. ADD YOUR OLD GANTT KEYS HERE
OLD_GANTT_URL = "https://amfnkkdmzicqzykcpdkk.supabase.co"
OLD_GANTT_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY_AMFNKKDMZICQZYKCPDKK", "")
# 3. NEW STAGING KEYS 
NEW_STG_URL = "https://cjtiikzjqxvsokysqcmd.supabase.co"
NEW_STG_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
def clean_url(url):
    url = url.strip()
    if url.endswith("/rest/v1/"):
        url = url[:-9]
    elif url.endswith("/rest/v1"):
        url = url[:-8]
    if url.endswith("/"):
        url = url[:-1]
    return url

def fetch_table(url, key, table):
    if url == "YOUR_OLD_CSR_URL" or url == "YOUR_OLD_GANTT_URL":
        print("ERROR: Please fill in your old URLs and Keys at the top of this script first!")
        sys.exit(1)
        
    clean_base = clean_url(url)
    all_rows = []
    page_size = 1000
    offset = 0
    while True:
        req = urllib.request.Request(f"{clean_base}/rest/v1/{table}?select=*")
        req.add_header("apikey", key)
        req.add_header("Authorization", f"Bearer {key}")
        req.add_header("Range-Unit", "items")
        req.add_header("Range", f"{offset}-{offset + page_size - 1}")
        try:
            with urllib.request.urlopen(req) as response:
                batch = json.loads(response.read().decode())
                if not batch:
                    break
                all_rows.extend(batch)
                if len(batch) < page_size:
                    break
                offset += page_size
        except Exception as e:
            print(f"Warning: Could not fetch {table} from {url} (offset {offset}). Error: {e}")
            break
    return all_rows

def delete_table(url, key, table):
    clean_base = clean_url(url)
    # Use a dummy filter that matches everything so PostgREST allows the bulk delete
    req = urllib.request.Request(f"{clean_base}/rest/v1/{table}?id=not.is.null", method="DELETE")
    req.add_header("apikey", key)
    req.add_header("Authorization", f"Bearer {key}")
    try:
        urllib.request.urlopen(req)
        print(f"🧹 Cleared old data from {table} in Staging.")
    except Exception as e:
        print(f"Warning: Could not clear {table} in Staging. Error: {e}")

import urllib.error
import re

def insert_table(url, key, table, rows):
    if not rows: return
    clean_base = clean_url(url)
    
    success_count = 0
    for i, row in enumerate(rows):
        while True:
            req = urllib.request.Request(f"{clean_base}/rest/v1/{table}")
            req.add_header("apikey", key)
            req.add_header("Authorization", f"Bearer {key}")
            req.add_header("Content-Type", "application/json")
            req.add_header("Prefer", "return=minimal, resolution=merge-duplicates")
            try:
                # Insert as a single-element array to ensure PostgREST accepts it gracefully
                urllib.request.urlopen(req, data=json.dumps([row]).encode())
                success_count += 1
                break # Success, break out of retry loop
            except urllib.error.HTTPError as e:
                err_body = e.read().decode()
                try:
                    err_json = json.loads(err_body)
                    # Auto-heal schema drift: if column doesn't exist, remove it and retry
                    if err_json.get("code") == "PGRST204" and "Could not find the" in err_json.get("message", ""):
                        match = re.search(r"Could not find the '(.*?)' column", err_json["message"])
                        if match:
                            missing_col = match.group(1)
                            if missing_col in row:
                                del row[missing_col]
                                continue # Retry the insert!
                except Exception as inner_e:
                    pass
                
                print(f"ERROR inserting row {i+1} into {table}: {err_body}")
                break
            except Exception as e:
                print(f"ERROR inserting row {i+1} into {table}: {e}")
                break
                
    print(f"SUCCESS: Inserted/Updated {success_count} out of {len(rows)} rows into {table} (Staging)")

print("==================================================")
print("🚀 STARTING AUTOMATED DATA PUMP")
print("==================================================")

print("\n--- PHASE 0: Wiping Staging Database ---")
# Wipe Gantt tables
for table in ["gantt_time_logs", "gantt_expenses", "gantt_client_bg_images", "gantt_map_markers", "gantt_client_evolutions", "gantt_mom_action_items", "gantt_mom_meetings", "gantt_mom_dropdown_options", "gantt_client_roadmap", "gantt_tasks", "gantt_projects"]:
    delete_table(NEW_STG_URL, NEW_STG_KEY, table)
# Wipe CSR tables (Reverse dependency order)
for table in ["company_users", "ngo_users", "project_ngos", "compliance_document_comments", "compliance_documents", "reports", "utilization_certificates", "kpi_reports", "fund_disbursements", "fund_requests", "project_metrics_progress", "project_checklists", "ngo_documents", "projects", "ngos", "ngo_invitations", "company_admin_expenses", "foundation_contributions", "company_entities", "profiles", "companies", "document_repository"]:
    delete_table(NEW_STG_URL, NEW_STG_KEY, table)

print("\n--- PHASE 1: Fetching Old Data (Read-Only) ---")
csr_companies = fetch_table(OLD_CSR_URL, OLD_CSR_KEY, "companies")
print(f"Found {len(csr_companies)} companies in CSR.")

gantt_clients = fetch_table(OLD_GANTT_URL, OLD_GANTT_KEY, "clients")
print(f"Found {len(gantt_clients)} clients in Gantt.")

# Set feature flags on CSR companies and clean up columns that don't exist in Staging
for comp in csr_companies:
    comp['has_csr_access'] = True
    comp['has_gantt_access'] = False
    comp['app_access'] = 'csr'
    # Clean up columns that might exist in old CSR but not in new Staging
    comp.pop('admin_budget', None)
    comp.pop('gantt_industry', None)
    comp.pop('gantt_contact_person', None)
    comp.pop('gantt_contact_email', None)
    comp.pop('gantt_contact_phone', None)
    comp.pop('csr_mandate', None)
    comp.pop('dashboard_images', None)

canonical_users = {}
email_to_id = {}
id_to_email = {}

csr_profiles = fetch_table(OLD_CSR_URL, OLD_CSR_KEY, "profiles")
gantt_profiles = fetch_table(OLD_GANTT_URL, OLD_GANTT_KEY, "profiles")

for row in csr_profiles:
    email = str(row.get('email', '')).lower().strip()
    if email:
        canonical_users[email] = row['id']
        email_to_id[email] = row['id']
        id_to_email[row['id']] = email

for row in gantt_profiles:
    email = str(row.get('email', '')).lower().strip()
    if email:
        id_to_email[row['id']] = email
        if email not in canonical_users:
            canonical_users[email] = row['id']

print(f"\nBuilt ID mapping for {len(canonical_users)} unique users.")

print("\n--- PHASE 2: Interactive Manual Merging ---")
client_to_company_map = {}
new_companies_to_insert = []

for client in gantt_clients:
    gantt_name = client.get('name', 'Unknown')
    print(f"\n=========================================")
    print(f"📌 GANTT CLIENT: {gantt_name}")
    print(f"=========================================")
    
    # Try to find exact match first
    exact_match = next((c for c in csr_companies if c.get('name', '').lower().strip() == gantt_name.lower().strip()), None)
    
    if exact_match:
        print(f"✅ Exact match found: '{exact_match['name']}'")
        choice = input(f"Merge these? (y/n): ").strip().lower()
        if choice == 'y':
            exact_match['has_gantt_access'] = True
            exact_match['app_access'] = 'both'
            client_to_company_map[client['id']] = exact_match['id']
            continue
            
    print("\n🔍 Available CSR Companies to merge with:")
    # Show ALL CSR companies so user can pick even if names don't match
    for i, comp in enumerate(csr_companies):
        print(f"  [{i+1}] {comp['name']}")
    print(f"  [0] None of the above (Create as brand new Gantt-only Company)")
    print(f"  [S] Skip for now")
    
    while True:
        choice = input(f"Select an option (0-{len(csr_companies)} or S): ").strip().upper()
        if choice == 'S':
            break
        if choice.isdigit() and 0 <= int(choice) <= len(csr_companies):
            idx = int(choice)
            if idx == 0:
                break # Break out to create new
            else:
                match = csr_companies[idx-1]
                match['has_gantt_access'] = True
                match['app_access'] = 'both'
                client_to_company_map[client['id']] = match['id']
                print(f"🔗 Merged with {match['name']}!")
                break
        print("Invalid input.")
        
    if choice != '0' and choice != 'S':
        continue # Already merged
    if choice == 'S':
        continue # Skipped
            
    print(f"➕ Creating '{gantt_name}' as a NEW Gantt-only company.")
    print(f"➕ Creating '{gantt_name}' as a NEW Gantt-only company.")
    new_company_id = str(uuid.uuid4())
    client_to_company_map[client['id']] = new_company_id
    
    new_company = {
        'id': new_company_id,
        'name': gantt_name,
        'cin': 'UNKNOWN-' + str(uuid.uuid4())[:8],
        'pan': 'UNKNOWN-' + str(uuid.uuid4())[:8],
        'address': {},
        'csr_contact': {},
        'has_csr_access': False,
        'has_gantt_access': True,
        'app_access': 'gantt'
    }
    new_companies_to_insert.append(new_company)

all_staging_companies = csr_companies + new_companies_to_insert
print(f"\nTotal Companies to Insert into Staging: {len(all_staging_companies)}")
insert_table(NEW_STG_URL, NEW_STG_KEY, "companies", all_staging_companies)

print("\n--- PHASE 3: Transferring Gantt Relational Data ---")
gantt_projects = fetch_table(OLD_GANTT_URL, OLD_GANTT_KEY, "projects")
gantt_tasks = fetch_table(OLD_GANTT_URL, OLD_GANTT_KEY, "tasks")

# Map the Client IDs without renaming the column, and filter out unmapped ones
gantt_projects = [p for p in gantt_projects if p.get('client_id') in client_to_company_map]
for p in gantt_projects:
    p['client_id'] = client_to_company_map[p.get('client_id')]

# IMPORTANT: Tasks also have a client_id in the new schema, so map those too!
gantt_tasks = [t for t in gantt_tasks if t.get('client_id') in client_to_company_map]
for t in gantt_tasks:
    t['client_id'] = client_to_company_map[t.get('client_id')]

# Insert mapped data into new prefixed tables
print("\n--- Migrating Gantt Projects & Tasks ---")
insert_table(NEW_STG_URL, NEW_STG_KEY, "gantt_projects", gantt_projects)
insert_table(NEW_STG_URL, NEW_STG_KEY, "gantt_tasks", gantt_tasks)

print("\n--- PHASE 3.5: Transferring Profiles with Privilege Merging ---")

ROLE_RANKS = {
    'admin': 100,
    'global_admin': 90,
    'project_admin': 80,
    'ngo user': 50,
    'company user': 40,
    'viewer': 30,
    'client': 40
}

def get_gantt_role(raw_role):
    r = str(raw_role).lower().strip()
    if r == 'global_admin': return 'global_admin'
    if r == 'project_admin': return 'project_admin'
    if 'admin' in r: return 'admin'  # Super Admin
    if 'ngo' in r: return 'NGO User'
    if 'viewer' in r: return 'Viewer'
    return 'Company User'

def get_csr_role(raw_role):
    r = str(raw_role).lower().strip()
    # Map CSR Admin to global_admin to keep Gantt Super Admin independent
    if 'admin' in r: return 'global_admin'
    if 'ngo' in r: return 'NGO User'
    if 'viewer' in r: return 'Viewer'
    return 'Company User'

merged_profiles_dict = {}

# Process CSR profiles first (baseline)
for r in csr_profiles:
    old_id = r.get('id')
    email = id_to_email.get(old_id, str(r.get('email', '')).lower().strip())
    cid = canonical_users.get(email, old_id)
    r['id'] = cid
    r['role'] = get_csr_role(r.get('role'))
    merged_profiles_dict[cid] = r

# Merge Gantt profiles, keeping highest privilege
for r in gantt_profiles:
    old_id = r.get('id')
    email = id_to_email.get(old_id, str(r.get('email', '')).lower().strip())
    cid = canonical_users.get(email, old_id)
    r['id'] = cid
    new_role = get_gantt_role(r.get('role'))
    r['role'] = new_role
    
    # Remap client_id if this Gantt profile is linked to a client
    old_client_id = r.get('client_id')
    if old_client_id and old_client_id in client_to_company_map:
        r['client_id'] = client_to_company_map[old_client_id]
    
    if cid in merged_profiles_dict:
        existing_role = merged_profiles_dict[cid].get('role', '').lower()
        existing_rank = ROLE_RANKS.get(existing_role, 0)
        new_rank = ROLE_RANKS.get(new_role.lower(), 0)
        if new_rank > existing_rank:
            merged_profiles_dict[cid]['role'] = new_role
            print(f"⬆️ Upgraded user {email} to {new_role} (was {existing_role})")
    else:
        merged_profiles_dict[cid] = r

insert_table(NEW_STG_URL, NEW_STG_KEY, "profiles", list(merged_profiles_dict.values()))

print("\n--- PHASE 4: Transferring Remaining Gantt Data ---")
gantt_tables = [
    ("time_logs", "gantt_time_logs"), 
    ("expenses", "gantt_expenses"), 
    ("client_bg_images", "gantt_client_bg_images"), 
    ("map_markers", "gantt_map_markers"), 
    ("client_evolutions", "gantt_client_evolutions"), 
    ("mom_meetings", "gantt_mom_meetings"), 
    ("mom_action_items", "gantt_mom_action_items"), 
    ("mom_dropdown_options", "gantt_mom_dropdown_options"), 
    ("client_roadmap", "gantt_client_roadmap")
]

for old_table, new_table in gantt_tables:
    rows = fetch_table(OLD_GANTT_URL, OLD_GANTT_KEY, old_table)
    if not rows: continue
    
    # Filter rows that belong to a client_id but the client wasn't mapped
    mapped_rows = []
    for r in rows:
        old_id = r.get('client_id')
        if old_id:
            if old_id in client_to_company_map:
                r['client_id'] = client_to_company_map[old_id]
                mapped_rows.append(r)
        else:
            mapped_rows.append(r)
                
    # Remap user_id for relational tables
    if old_table in ["company_users", "ngo_users", "project_users"]:
        for r in mapped_rows:
            old_uid = r.get('user_id')
            email = id_to_email.get(old_uid)
            canonical_id = canonical_users.get(email) if email else None
            if canonical_id:
                r['user_id'] = canonical_id
            else:
                print(f"Warning: Could not remap user_id {old_uid} in {old_table}")
            
    insert_table(NEW_STG_URL, NEW_STG_KEY, new_table, mapped_rows)

print("\n--- PHASE 5: Transferring Remaining CSR Data ---")
csr_tables = [
    "document_repository",
    "company_entities", "ngo_invitations", "ngos", "projects", 
    "company_admin_expenses", "foundation_contributions",
    "ngo_documents", "project_ngos", "project_checklists", "project_metrics_progress", 
    "fund_requests", "fund_disbursements", "kpi_reports", 
    "utilization_certificates", "compliance_documents", 
    "compliance_document_comments", "reports",
    "company_users", "ngo_users"
]

for table in csr_tables:
    rows = fetch_table(OLD_CSR_URL, OLD_CSR_KEY, table)
    if not rows: continue
    
    # Handle schema evolution differences
    for r in rows:
        if table == "ngo_invitations":
            r.pop('supabase_user_id', None)
            
        elif table == "ngos":
            pass # Keep logo_url and profile_complete now that we added them
            
        elif table == "projects":
            r.pop('deletion_message', None)
            r.pop('deletion_requested', None)
            r.pop('deletion_requested_by', None)
            
        elif table == "project_ngos":
            r.pop('deletion_approved', None)
            r.pop('deletion_responded_at', None)
            
        elif table == "project_metrics_progress":
            # In the new schema, period_start and period_end ARE present, so we keep them!
            pass
            
        elif table == "fund_disbursements":
            r.pop('entity_id', None)
            r.pop('deletion_requested_by', None)
            
    # Remap user_id for relational tables in CSR
    if table in ["company_users", "ngo_users", "project_users"]:
        for r in rows:
            old_uid = r.get('user_id')
            email = id_to_email.get(old_uid)
            canonical_id = canonical_users.get(email) if email else None
            if canonical_id:
                r['user_id'] = canonical_id
            else:
                print(f"Warning: Could not remap user_id {old_uid} in {table}")
                
    insert_table(NEW_STG_URL, NEW_STG_KEY, table, rows)

print("\n🎉 DATA MIGRATION COMPLETE! Your staging backend is fully hydrated!")
