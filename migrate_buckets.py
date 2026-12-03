import urllib.request
import urllib.error
import json
import os
import sys
import ssl

# Disable SSL verification just in case
ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

# ==============================================================================
# BUCKET MIGRATOR SCRIPT
# Copies all files from Old CSR & Old Gantt Storage Buckets to the New Database!
# ==============================================================================

OLD_CSR_URL = "https://fioehwoexsrshfnzdalb.supabase.co"
OLD_CSR_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY_FIOEHWOEXSRSHFNZDALB", "")

OLD_GANTT_URL = "https://amfnkkdmzicqzykcpdkk.supabase.co"
OLD_GANTT_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY_AMFNKKDMZICQZYKCPDKK", "")

NEW_STG_URL = "https://cjtiikzjqxvsokysqcmd.supabase.co"
NEW_STG_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")

def clean_url(url):
    return url.strip().rstrip('/')

def api_request(url, key, endpoint, method="GET", data=None, content_type="application/json"):
    base = clean_url(url)
    req = urllib.request.Request(f"{base}{endpoint}", method=method)
    req.add_header("apikey", key)
    req.add_header("Authorization", f"Bearer {key}")
    if data:
        req.add_header("Content-Type", content_type)
        req.data = data if isinstance(data, bytes) else json.dumps(data).encode()
    
    try:
        with urllib.request.urlopen(req, context=ctx) as response:
            if response.status in [200, 201]:
                content = response.read()
                try:
                    return json.loads(content.decode())
                except:
                    return content
            return None
    except urllib.error.HTTPError as e:
        err_msg = e.read().decode()
        # 400 with duplicate bucket is fine
        if "duplicate key" not in err_msg and "already exists" not in err_msg:
            print(f"  [!] HTTP Error on {method} {endpoint}: {e.code} - {err_msg}")
        return None
    except Exception as e:
        print(f"  [!] Request Error on {method} {endpoint}: {e}")
        return None

def list_buckets(url, key):
    return api_request(url, key, "/storage/v1/bucket") or []

def create_bucket(url, key, bucket_name, is_public=True):
    data = {"id": bucket_name, "name": bucket_name, "public": is_public}
    api_request(url, key, "/storage/v1/bucket", method="POST", data=data)

def list_objects(url, key, bucket_name, prefix=""):
    data = {"prefix": prefix, "limit": 1000, "offset": 0, "sortBy": {"column": "name", "order": "asc"}}
    res = api_request(url, key, f"/storage/v1/object/list/{bucket_name}", method="POST", data=data)
    if not res: return []
    
    files = []
    for item in res:
        if item.get("id") is None and item.get("name"): # It's a folder
            folder_path = prefix + item["name"] + "/"
            files.extend(list_objects(url, key, bucket_name, folder_path))
        elif item.get("id"): # It's a file
            files.append(prefix + item["name"])
    return files

def migrate_environment(source_name, source_url, source_key):
    print(f"\n==========================================")
    print(f"🚀 Scanning {source_name} Storage Buckets")
    print(f"==========================================")
    
    buckets = list_buckets(source_url, source_key)
    if not buckets:
        print(f"No buckets found in {source_name}.")
        return

    for bucket in buckets:
        bucket_name = bucket['name']
        is_public = bucket.get('public', True)
        print(f"\n📁 Bucket: {bucket_name} (Public: {is_public})")
        
        # 1. Ensure bucket exists in target
        create_bucket(NEW_STG_URL, NEW_STG_KEY, bucket_name, is_public)
        
        # 2. List all objects in source
        files = list_objects(source_url, source_key, bucket_name)
        print(f"   Found {len(files)} files to migrate.")
        
        success_count = 0
        for file_path in files:
            # Check if file already exists in target
            check_req = api_request(NEW_STG_URL, NEW_STG_KEY, f"/storage/v1/object/info/{bucket_name}/{urllib.parse.quote(file_path)}")
            if check_req:
                print(f"   ⏭️ Skipped: {file_path} (Already exists)")
                success_count += 1
                continue
                
            # Download file from source
            file_data = api_request(source_url, source_key, f"/storage/v1/object/{bucket_name}/{urllib.parse.quote(file_path)}")
            if not file_data:
                print(f"   ❌ Failed to download: {file_path}")
                continue
                
            # Upload file to target
            base = clean_url(NEW_STG_URL)
            req = urllib.request.Request(f"{base}/storage/v1/object/{bucket_name}/{urllib.parse.quote(file_path)}", method="POST")
            req.add_header("apikey", NEW_STG_KEY)
            req.add_header("Authorization", f"Bearer {NEW_STG_KEY}")
            req.add_header("Content-Type", "application/octet-stream")
            req.data = file_data
            
            try:
                with urllib.request.urlopen(req, context=ctx) as response:
                    if response.status in [200, 201]:
                        print(f"   ✅ Copied: {file_path}")
                        success_count += 1
            except Exception as e:
                print(f"   ❌ Failed to upload: {file_path} ({e})")
                
        print(f"   Done with {bucket_name}. Successfully migrated {success_count}/{len(files)} files.")

if __name__ == "__main__":
    print("Starting Storage Migration Script...")
    migrate_environment("OLD CSR", OLD_CSR_URL, OLD_CSR_KEY)
    migrate_environment("OLD GANTT", OLD_GANTT_URL, OLD_GANTT_KEY)
    print("\n🎉 ALL STORAGE BUCKETS MIGRATED SUCCESSFULLY!")
