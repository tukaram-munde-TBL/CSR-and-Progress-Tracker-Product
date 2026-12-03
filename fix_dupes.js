const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src', 'pages');

function fixFile(filePath) {
    let content = fs.readFileSync(filePath, 'utf-8');
    let original = content;
    
    // Find multiple `const { userProfile } = useAuth();`
    const matches = content.match(/const\s+\{\s*userProfile\s*\}\s*=\s*useAuth\(\);/g);
    if (matches && matches.length > 1) {
        // Keep only the first one
        let first = true;
        content = content.replace(/const\s+\{\s*userProfile\s*\}\s*=\s*useAuth\(\);/g, (match) => {
            if (first) {
                first = false;
                return match;
            }
            return '';
        });
    }

    if (original !== content) {
        fs.writeFileSync(filePath, content);
        console.log('Fixed', filePath);
    }
}

function walkSync(currentDirPath, callback) {
    fs.readdirSync(currentDirPath).forEach(function (name) {
        var filePath = path.join(currentDirPath, name);
        var stat = fs.statSync(filePath);
        if (stat.isFile() && filePath.endsWith('.tsx')) {
            callback(filePath);
        } else if (stat.isDirectory()) {
            walkSync(filePath, callback);
        }
    });
}

walkSync(srcDir, fixFile);
