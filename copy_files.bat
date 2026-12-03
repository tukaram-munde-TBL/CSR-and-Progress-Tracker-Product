@echo off
echo Copying CSR Product to Frontend folder...
robocopy "C:\Users\Tukar\csr-kickstarter-product" "C:\Users\Tukar\OneDrive\Desktop\csr-gantt-merged\Frontend" /MIR /XD node_modules .git build .temp_excel_reader

echo Copying Gantt Tracker to Frontend\public\gantt folder...
robocopy "C:\Users\Tukar\OneDrive\Desktop\Progress Gantt Tracker Staging" "C:\Users\Tukar\OneDrive\Desktop\csr-gantt-merged\Frontend\public\gantt" /MIR /XD node_modules .git

echo.
echo All files copied successfully! You can close this window.
pause
