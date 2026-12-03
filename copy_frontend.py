import shutil
import os

src_csr = r"C:\Users\Tukar\csr-kickstarter-product"
dest_frontend = r"C:\Users\Tukar\OneDrive\Desktop\csr-gantt-merged\frontend"

# We want to copy everything except node_modules, build, .git, .temp_excel_reader
def ignore_dirs(dir, contents):
    ignored = []
    for c in contents:
        if c in ['node_modules', '.git', 'build', '.temp_excel_reader']:
            ignored.append(c)
    return ignored

print("Copying CSR product...")
shutil.copytree(src_csr, dest_frontend, ignore=ignore_dirs)
print("Finished copying CSR product.")

src_gantt = r"C:\Users\Tukar\OneDrive\Desktop\Progress Gantt Tracker Staging"
dest_gantt = r"C:\Users\Tukar\OneDrive\Desktop\csr-gantt-merged\frontend\public\gantt"

print("Copying Gantt Tracker...")
shutil.copytree(src_gantt, dest_gantt, ignore=ignore_dirs)
print("Finished copying Gantt Tracker.")
