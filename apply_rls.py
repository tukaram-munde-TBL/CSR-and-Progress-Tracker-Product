import os
import psycopg2

NEW_DB = os.environ.get("NEW_DB_URL") or os.environ.get("DATABASE_URL")
if not NEW_DB:
    raise RuntimeError("Missing NEW_DB_URL or DATABASE_URL environment variable.")

def run_sql_file(filename):
    print(f"Running {filename}...")
    with open(filename, 'r', encoding='utf-8') as f:
        sql = f.read()
    
    with psycopg2.connect(NEW_DB) as conn:
        with conn.cursor() as cur:
            cur.execute(sql)
        conn.commit()
    print(f"Success: {filename}")

files_to_run = [
    'fix_company_rls_final.sql',
    'fix_companies_rls_comprehensive.sql',
    'fix_storage_rls_for_admin.sql',
    'fix_storage_rls_for_ngos.sql',
    'fix_admin_impersonation_rls.sql',
    'fix_all_rls.sql'
]

for file in files_to_run:
    try:
        run_sql_file(file)
    except Exception as e:
        print(f"Error in {file}: {e}")

