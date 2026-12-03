import os
import re

d = 'c:/Users/Tukar/OneDrive/Desktop/csr-gantt-merged/public/gantt/pages'
count = 0

for root, _, files in os.walk(d):
    for file in files:
        if file.endswith('.html') or file.endswith('.js'):
            filepath = os.path.join(root, file)
            with open(filepath, 'r', encoding='utf-8') as f:
                content = f.read()
            
            # Pattern matches window.location.href = 'something' or window.location.replace('something')
            # and ignores it if it already has .html
            # E.g. window.location.href = 'client' -> window.location.href = 'client.html'
            # E.g. window.location.href='admin' -> window.location.href='admin.html'
            
            pattern = re.compile(r"(window\.location\.(?:href|replace)\s*=\s*['\"])([a-zA-Z0-9_-]+)(['\"])")
            
            new_content = pattern.sub(r"\1\2.html\3", content)
            
            if new_content != content:
                with open(filepath, 'w', encoding='utf-8') as f:
                    f.write(new_content)
                count += 1
                print(f"Updated {file}")

print(f"Total files updated: {count}")
