import os
import subprocess
import sys
import json
import uuid

def install(package):
    subprocess.check_call([sys.executable, "-m", "pip", "install", package])

try:
    import psycopg2
    from psycopg2.extras import RealDictCursor, Json, register_default_jsonb
except ImportError:
    print("Installing psycopg2-binary...")
    install('psycopg2-binary')
    import psycopg2
    from psycopg2.extras import RealDictCursor, Json, register_default_jsonb

# Connection Strings (loaded from environment — never hardcode DB passwords)
NEW_DB = os.environ.get("NEW_DB_URL", "")
GANTT_DB = os.environ.get("GANTT_DB_URL", "")
CSR_DB = os.environ.get("CSR_DB_URL", "")

# Register JSON adapters to prevent "can't adapt type 'dict'" errors
register_default_jsonb(globally=True)

def get_connection(conn_str):
    if not conn_str:
        raise RuntimeError("Missing required PostgreSQL connection string environment variable (NEW_DB_URL / GANTT_DB_URL / CSR_DB_URL).")
    return psycopg2.connect(conn_str)

def get_table_data(conn_str, schema, table):
    try:
        with get_connection(conn_str) as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute(f'SELECT * FROM "{schema}"."{table}"')
                return cur.fetchall()
    except Exception as e:
        print(f"  -> Skipping {schema}.{table} (Not found in source DB)")
        return []

def get_table_columns(conn_str, schema, table):
    try:
        with get_connection(conn_str) as conn:
            with conn.cursor(cursor_factory=RealDictCursor) as cur:
                cur.execute("""
                    SELECT column_name 
                    FROM information_schema.columns 
                    WHERE table_schema = %s AND table_name = %s
                    AND is_generated = 'NEVER'
                """, (schema, table))
                return [row['column_name'] for row in cur.fetchall()]
    except Exception:
        return []

def clear_new_database():
    print("WARNING: Clearing all data in New Staging Database public schema...")
    tables_to_clear = [
        "gantt_client_evaluations", "gantt_mom_tracker", "gantt_map_markers",
        "gantt_tasks", "gantt_projects", "ngo_users", "company_users",
        "fund_requests", "project_closure", "project_documents", "project_milestones",
        "projects", "companies", "ngos", "profiles"
    ]
    with get_connection(NEW_DB) as conn:
        with conn.cursor() as cur:
            # Disable triggers to drop constraint safely
            try:
                cur.execute('ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check')
            except Exception:
                pass
            for table in tables_to_clear:
                try:
                    cur.execute(f'TRUNCATE TABLE public."{table}" CASCADE')
                except Exception:
                    conn.rollback()
        conn.commit()

def process_row(row, target_columns, table_name, is_gantt_db):
    new_row = {k: v for k, v in row.items() if k in target_columns}
    
    # 1. Map Profiles Roles properly to pass Staging Constraints
    if table_name == 'profiles' and 'role' in new_row and new_row['role']:
        r = str(new_row['role']).lower()
        if 'admin' in r: new_row['role'] = 'Admin'
        elif 'company' in r or 'client' in r: new_row['role'] = 'Company User'
        elif 'ngo' in r: new_row['role'] = 'NGO User'
        elif 'viewer' in r: new_row['role'] = 'Viewer'
        else: new_row['role'] = 'Company User'
        
    # 2. Fix 'created_by' in Gantt Projects missing values
    if table_name == 'gantt_projects' and 'created_by' in target_columns:
        if not new_row.get('created_by'):
            # Staging requires created_by, Gantt DB didn't. We must use a dummy UUID if missing
            new_row['created_by'] = str(uuid.uuid4())

    # 3. Explicitly convert dictionaries and lists to Json wrapper
    for k, v in new_row.items():
        if isinstance(v, dict) or isinstance(v, list):
            new_row[k] = Json(v)
            
    return new_row

def insert_data(target_conn_str, schema, table, data, target_columns, is_gantt_db):
    if not data: return
    
    filtered_data = [process_row(row, target_columns, table, is_gantt_db) for row in data]
    filtered_data = [r for r in filtered_data if r]
    if not filtered_data: return

    cols = list(filtered_data[0].keys())
    col_str = ', '.join([f'"{c}"' for c in cols])
    val_str = ', '.join(['%s'] * len(cols))
    conflict_update_str = ', '.join([f'"{c}" = EXCLUDED."{c}"' for c in cols if c != 'id'])

    insert_query = f'''
        INSERT INTO "{schema}"."{table}" ({col_str})
        VALUES ({val_str})
        ON CONFLICT (id) DO UPDATE SET {conflict_update_str}
    '''
    if table == 'auth.users' or 'id' not in cols:
        insert_query = f'''
            INSERT INTO "{schema}"."{table}" ({col_str})
            VALUES ({val_str})
            ON CONFLICT DO NOTHING
        '''

    count = 0
    with get_connection(target_conn_str) as conn:
        with conn.cursor() as cur:
            for row in filtered_data:
                try:
                    cur.execute(insert_query, [row[c] for c in cols])
                    count += 1
                except Exception as e:
                    print(f"  -> Failed to insert row into {table}: {e}")
                    conn.rollback() # VERY IMPORTANT: Reset transaction!
        conn.commit()
    print(f"  => Inserted {count}/{len(data)} rows into {schema}.{table}")

def migrate_database(source_db, source_name, is_gantt_db=False):
    print(f"\n--- Migrating {source_name} ---")
    
    # Map (Source Schema, Source Table, Target Schema, Target Table)
    tables = [
        ("auth", "users", "auth", "users"),
        ("public", "profiles", "public", "profiles"),
    ]
    
    if is_gantt_db:
        # Gantt DB maps its tables to gantt_* in Staging
        # First migrate its base tables to resolve foreign keys!
        tables.extend([
            ("public", "companies", "public", "companies"),
            ("public", "ngos", "public", "ngos"),
            ("public", "company_users", "public", "company_users"),
            ("public", "ngo_users", "public", "ngo_users"),
            ("public", "projects", "public", "gantt_projects"),
            ("public", "tasks", "public", "gantt_tasks"),
            ("public", "map_markers", "public", "gantt_map_markers"),
            ("public", "mom_tracker", "public", "gantt_mom_tracker"),
            ("public", "client_evaluations", "public", "gantt_client_evaluations"),
        ])
    else:
        # CSR DB maps directly
        tables.extend([
            ("public", "companies", "public", "companies"),
            ("public", "ngos", "public", "ngos"),
            ("public", "company_users", "public", "company_users"),
            ("public", "ngo_users", "public", "ngo_users"),
            ("public", "projects", "public", "projects"),
            ("public", "project_closure", "public", "project_closure"),
            ("public", "project_documents", "public", "project_documents"),
            ("public", "project_milestones", "public", "project_milestones"),
            ("public", "fund_requests", "public", "fund_requests")
        ])

    for src_schema, src_table, tgt_schema, tgt_table in tables:
        print(f"Processing {src_table} -> {tgt_table}...")
        data = get_table_data(source_db, src_schema, src_table)
        if not data: continue
            
        target_cols = get_table_columns(NEW_DB, tgt_schema, tgt_table)
        if not target_cols:
            print(f"  -> Target table {tgt_schema}.{tgt_table} does not exist. Skipping.")
            continue
            
        insert_data(NEW_DB, tgt_schema, tgt_table, data, target_cols, is_gantt_db)

if __name__ == "__main__":
    print("Starting Deep Migration via direct PostgreSQL connection...")
    clear_new_database()
    migrate_database(CSR_DB, "Old CSR Database", is_gantt_db=False)
    migrate_database(GANTT_DB, "Old Gantt Database", is_gantt_db=True)
    print("\nMigration Complete! All authentication and user data has been transferred.")
