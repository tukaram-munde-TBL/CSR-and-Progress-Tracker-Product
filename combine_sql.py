import os

csr_sql_path = r'C:\Users\Tukar\csr-kickstarter-product\setup_new_backend.sql'
gantt_merge_sql_path = r'C:\Users\Tukar\OneDrive\Desktop\csr-gantt-merged\gantt_backend_merge.sql'
output_path = r'C:\Users\Tukar\OneDrive\Desktop\csr-gantt-merged\master_staging_setup.sql'

try:
    with open(csr_sql_path, 'r', encoding='utf-8') as f:
        csr_sql = f.read()

    with open(gantt_merge_sql_path, 'r', encoding='utf-8') as f:
        gantt_sql = f.read()

    combined = "-- =========================================================================\n"
    combined += "-- MASTER STAGING SETUP SCRIPT (CSR + GANTT MERGED)\n"
    combined += "-- =========================================================================\n\n"
    
    # We add a small fix for uuid-ossp just in case the new project doesn't have it active
    combined += "CREATE EXTENSION IF NOT EXISTS \"uuid-ossp\";\n\n"
    
    combined += csr_sql + "\n\n" + gantt_sql

    with open(output_path, 'w', encoding='utf-8') as f:
        f.write(combined)

    print(f"SUCCESS! Successfully generated: {output_path}")
    print("You can now open this file, copy all of it, and paste it into your new Supabase project SQL Editor!")
except Exception as e:
    print(f"Error: {e}")
