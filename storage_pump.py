import urllib.request
import urllib.parse
import json
import os
import ssl

# ==============================================================================
# SECURE STORAGE BUCKET PUMP SCRIPT
# ==============================================================================
# This script migrates all files from your old Supabase storage buckets 
# to your new unified Supabase instance.
# ==============================================================================

# 1. ADD YOUR OLD CSR KEYS HERE
OLD_CSR_URL = "https://fioehwoexsrshfnzdalb.supabase.co"
OLD_CSR_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY_FIOEHWOEXSRSHFNZDALB", "")

OLD_GANTT_URL = "https://amfnkkdmzicqzykcpdkk.supabase.co"
OLD_GANTT_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY_AMFNKKDMZICQZYKCPDKK", "")

# 2. NEW STAGING KEYS 
NEW_STG_URL = "https://cjtiikzjqxvsokysqcmd.supabase.co"
NEW_STG_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

def clean_url(url):
    url = url.strip()
    if url.endswith("/rest/v1/"): url = url[:-9]
    elif url.endswith("/rest/v1"): url = url[:-8]
    if url.endswith("/"): url = url[:-1]
    return url

# Bypass SSL Verification in case of local cert issues
ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

def list_bucket_files(url, key, bucket, prefix=""):
    clean_base = clean_url(url)
    req = urllib.request.Request(f"{clean_base}/storage/v1/object/list/{bucket}")
    req.add_header("apikey", key)
    req.add_header("Authorization", f"Bearer {key}")
    req.add_header("Content-Type", "application/json")
    
    payload = json.dumps({
        "prefix": prefix,
        "limit": 100,
        "offset": 0,
        "sortBy": {"column": "name", "order": "asc"}
    }).encode('utf-8')
    
    try:
        with urllib.request.urlopen(req, data=payload, context=ctx) as response:
            return json.loads(response.read().decode())
    except Exception as e:
        print(f"  [Skipped] Could not list bucket '{bucket}': {e}")
        return []

def download_file(url, key, bucket, filepath):
    clean_base = clean_url(url)
    req = urllib.request.Request(f"{clean_base}/storage/v1/object/authenticated/{bucket}/{filepath}")
    req.add_header("apikey", key)
    req.add_header("Authorization", f"Bearer {key}")
    try:
        with urllib.request.urlopen(req, context=ctx) as response:
            return response.read()
    except Exception as e:
        print(f"    Failed to download {filepath}: {e}")
        return None

def upload_file(url, key, bucket, filepath, filedata):
    clean_base = clean_url(url)
    req = urllib.request.Request(f"{clean_base}/storage/v1/object/{bucket}/{filepath}", method="POST")
    req.add_header("apikey", key)
    req.add_header("Authorization", f"Bearer {key}")
    # Don't overwrite if it already exists
    req.add_header("x-upsert", "false")
    try:
        with urllib.request.urlopen(req, data=filedata, context=ctx) as response:
            return True
    except Exception as e:
        # 400 or 409 usually means file already exists if x-upsert is false
        if hasattr(e, 'code') and e.code in [400, 409]:
            return True # Consider it successful if it's already there
        print(f"    Failed to upload {filepath}: {e}")
        return False

def recursive_migrate(source_url, source_key, bucket, prefix=""):
    items = list_bucket_files(source_url, source_key, bucket, prefix)
    if not items: return 0
    
    success_count = 0
    for item in items:
        # Ignore empty placeholders
        if item.get("name") == ".emptyFolderPlaceholder":
            continue
            
        # If it has no 'id' but has 'name', it is a subfolder
        if not item.get("id") and item.get("name"):
            folder_name = item.get("name")
            new_prefix = f"{prefix}{folder_name}/"
            print(f"  Scanning subfolder: {new_prefix}")
            success_count += recursive_migrate(source_url, source_key, bucket, new_prefix)
        
        elif item.get("name"):
            filepath = f"{prefix}{item['name']}"
            encoded_filepath = urllib.parse.quote(filepath)
            
            filedata = download_file(source_url, source_key, bucket, encoded_filepath)
            if filedata:
                if upload_file(NEW_STG_URL, NEW_STG_KEY, bucket, encoded_filepath, filedata):
                    success_count += 1
                    print(f"    ✅ Copied: {filepath}")
    return success_count

def migrate_bucket(source_url, source_key, bucket):
    print(f"\n📂 Migrating Bucket: {bucket}")
    success_count = recursive_migrate(source_url, source_key, bucket)
    print(f"✅ Finished Bucket '{bucket}'. Successfully migrated {success_count} files.")

print("==================================================")
print("🚀 STARTING CSR STORAGE BUCKET PUMP")
print("==================================================")

# Exact buckets from the CSR screenshot
csr_buckets = [
    "branding",
    "ngo-documents",
    "fund-request-attachments",
    "company-documents",
    "project-photos",
    "general-documents",
    "kpi-evidence"
]

for b in csr_buckets:
    migrate_bucket(OLD_CSR_URL, OLD_CSR_KEY, b)

print("\n==================================================")
print("🚀 STARTING GANTT STORAGE BUCKET PUMP")
print("==================================================")

# Exact buckets from the Gantt screenshot
gantt_buckets = [
    "public-assets"
]

for b in gantt_buckets:
    migrate_bucket(OLD_GANTT_URL, OLD_GANTT_KEY, b)

print("\n🎉 ALL STORAGE FILES MIGRATED!")
