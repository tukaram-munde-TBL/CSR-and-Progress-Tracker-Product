import os
import shutil
import glob
import time

base_dir = r"c:\Users\Tukar\OneDrive\Desktop\csr-gantt-merged"
gantt_old = os.path.join(base_dir, "public", "gantt")
gantt_new = os.path.join(base_dir, "public", "Gantt_Progress_Tracker")

# Rename gantt folder using copy + delete in case of lock
if os.path.exists(gantt_old) and not os.path.exists(gantt_new):
    print("Copying gantt to Gantt_Progress_Tracker...")
    shutil.copytree(gantt_old, gantt_new)
    print("Deleting old gantt folder...")
    try:
        shutil.rmtree(gantt_old)
        print("Deleted old gantt folder.")
    except Exception as e:
        print(f"Could not delete old gantt folder (likely locked): {e}")

# Create Database_And_Scripts
scripts_dir = os.path.join(base_dir, "Database_And_Scripts")
os.makedirs(scripts_dir, exist_ok=True)

# Move .sql, .py, .ps1
for ext in ["*.sql", "*.py", "*.ps1", "*.mjs"]:
    for filepath in glob.glob(os.path.join(base_dir, ext)):
        filename = os.path.basename(filepath)
        if filename != "organize_files.py": # exclude self
            try:
                shutil.move(filepath, os.path.join(scripts_dir, filename))
                print(f"Moved {filename}")
            except Exception as e:
                print(f"Could not move {filename}: {e}")

print("Done organizing.")
