const fs = require('fs');
const path = require('path');

const baseDir = "c:\\Users\\Tukar\\OneDrive\\Desktop\\csr-gantt-merged";
const ganttOld = path.join(baseDir, "public", "gantt");
const ganttNew = path.join(baseDir, "public", "Gantt_Progress_Tracker");

// Copy and delete instead of rename
if (fs.existsSync(ganttOld) && !fs.existsSync(ganttNew)) {
    console.log("Copying gantt to Gantt_Progress_Tracker...");
    fs.cpSync(ganttOld, ganttNew, { recursive: true });
    console.log("Deleting old gantt folder...");
    try {
        fs.rmSync(ganttOld, { recursive: true, force: true });
        console.log("Deleted old gantt folder.");
    } catch (e) {
        console.log("Could not delete old gantt folder (likely locked):", e.message);
    }
}

// Create Database_And_Scripts
const scriptsDir = path.join(baseDir, "Database_And_Scripts");
if (!fs.existsSync(scriptsDir)) {
    fs.mkdirSync(scriptsDir);
}

// Move files
const exts = ['.sql', '.py', '.ps1', '.mjs', '.bat'];
const files = fs.readdirSync(baseDir);

for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    if (exts.includes(ext) && file !== 'organize_files.py' && file !== 'organize_files.js') {
        const oldPath = path.join(baseDir, file);
        const newPath = path.join(scriptsDir, file);
        try {
            fs.renameSync(oldPath, newPath);
            console.log("Moved " + file);
        } catch(e) {
            console.log("Could not move " + file + ": " + e.message);
        }
    }
}

console.log("Done organizing.");
