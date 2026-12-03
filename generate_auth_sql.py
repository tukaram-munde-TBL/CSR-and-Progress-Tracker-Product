import csv
import json
import os
import sys

def parse_val(val):
    if val is None or val == "" or val.lower() == "null":
        return "NULL"
    
    # Check if it's a JSON string
    if val.startswith('{') or val.startswith('['):
        try:
            # Validate it's proper JSON
            json.loads(val.replace('""', '"'))
            # Escape single quotes for SQL string
            escaped = val.replace("'", "''")
            return f"'{escaped}'::jsonb"
        except:
            pass
            
    # Escape single quotes
    escaped = val.replace("'", "''")
    return f"'{escaped}'"

def generate_sql():
    files = ["csr_users.csv", "gantt_users.csv"]
    out_lines = []
    
    out_lines.append("-- AUTO-GENERATED SQL TO IMPORT USERS")
    out_lines.append("SET session_replication_role = 'replica';")
    out_lines.append("")
    
    seen_emails = set()
    
    for filename in files:
        if not os.path.exists(filename):
            print(f"⚠️  Could not find {filename}. Make sure it is in this folder.")
            continue
            
        print(f"Processing {filename}...")
        
        with open(filename, 'r', encoding='utf-8') as f:
            reader = csv.reader(f)
            headers = next(reader)
            
            # Ensure email is in headers
            if 'email' not in headers:
                print(f"Error: No 'email' column found in {filename}!")
                continue
                
            email_idx = headers.index('email')
            
            for row in reader:
                if not row or len(row) != len(headers):
                    continue
                    
                email = row[email_idx]
                if email in seen_emails:
                    print(f"  - Skipping duplicate email: {email}")
                    continue
                seen_emails.add(email)
                
                cols = []
                vals = []
                for i, col_name in enumerate(headers):
                    cols.append(f'"{col_name}"')
                    vals.append(parse_val(row[i]))
                    
                sql = f"INSERT INTO auth.users ({', '.join(cols)}) VALUES ({', '.join(vals)}) ON CONFLICT (id) DO NOTHING;"
                out_lines.append(sql)
                
    out_lines.append("")
    out_lines.append("SET session_replication_role = 'origin';")
    
    with open('import_users.sql', 'w', encoding='utf-8') as f:
        f.write('\n'.join(out_lines))
        
    print("\n✅ SUCCESS! Created 'import_users.sql'")
    print("Open 'import_users.sql', copy all the text, and paste it into the Supabase SQL Editor!")

if __name__ == '__main__':
    generate_sql()
