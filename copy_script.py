import shutil
import os

def ignore_files(dir, files):
    return [f for f in files if f in ('node_modules', '.git', 'build', '.temp_excel_reader')]

src1 = r'C:\Users\Tukar\csr-kickstarter-product'
dst1 = r'C:\Users\Tukar\OneDrive\Desktop\csr-gantt-merged'

if not os.path.exists(dst1):
    print("Copying CSR product...")
    shutil.copytree(src1, dst1, ignore=ignore_files)
else:
    print("Destination already exists for CSR product.")

src2 = r'C:\Users\Tukar\OneDrive\Desktop\veerayatan Gantt web'
dst2 = r'C:\Users\Tukar\OneDrive\Desktop\csr-gantt-merged\public\gantt'

if not os.path.exists(dst2):
    print("Copying Gantt product...")
    shutil.copytree(src2, dst2, ignore=ignore_files)
else:
    print("Destination already exists for Gantt product.")

print("Copy completed successfully.")
