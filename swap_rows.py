import os
import re

file_path = 'c:/Users/Tukar/csr-kickstarter-product/src/pages/company/mom/ActionItemsTable.tsx'
with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# Match the Inline Add Rows section
inline_rows_match = re.search(r'(\s*\{\/\* Inline Add Rows \*\/\}\s*\{formRows\.map[\s\S]*?\}\)\))', content)
if inline_rows_match:
    inline_rows_str = inline_rows_match.group(1)
    # Remove it from its current position
    content = content.replace(inline_rows_str, '')
    
    # Match the Existing Items section
    existing_items_match = re.search(r'(\s*\{\/\* Existing Items \*\/\}\s*\{items\.map[\s\S]*?\}\)\})', content)
    if existing_items_match:
        existing_items_str = existing_items_match.group(1)
        # Append the Inline Add Rows section right after Existing Items
        content = content.replace(existing_items_str, existing_items_str + '\n' + inline_rows_str)
        
        # Also replace "green row above!" with "green row below!"
        content = content.replace('green row above!', 'green row below!')
        
        with open(file_path, 'w', encoding='utf-8') as f:
            f.write(content)
        print("Successfully updated ActionItemsTable.tsx")
    else:
        print("Existing items not found")
else:
    print("Inline rows not found")
