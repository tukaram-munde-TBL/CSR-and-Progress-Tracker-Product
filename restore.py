import subprocess
import os

cwd = r"C:\Users\Tukar\csr-kickstarter-product"
res = subprocess.run(["git", "restore", "src/pages/ngo/NGOComplianceTracker.tsx"], cwd=cwd, capture_output=True, text=True)
print("STDOUT:", res.stdout)
print("STDERR:", res.stderr)
print("CODE:", res.returncode)
