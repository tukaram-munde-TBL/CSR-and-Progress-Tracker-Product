import re

def fix_import_sql():
    try:
        with open('import_users.sql', 'r', encoding='utf-8') as f:
            content = f.read()

        # Remove the column
        content = content.replace('"confirmed_at", ', '')

        # Remove the corresponding value
        # The values are like: '2026-03-09 11:24:06.30705+00', NULL, '0'
        # We want to replace the first timestamp before NULL, '0'
        # Specifically, we want to match: '<timestamp>', NULL, '0' and turn it into NULL, '0'
        # Let's use regex:
        content = re.sub(r"'\d{4}-\d{2}-\d{2} [^']+', (NULL, '0', NULL, NULL, NULL, 'false')", r'\1', content)

        with open('import_users.sql', 'w', encoding='utf-8') as f:
            f.write(content)
            
        print("Successfully removed confirmed_at from import_users.sql!")
    except Exception as e:
        print(f"Error: {e}")

if __name__ == '__main__':
    fix_import_sql()
