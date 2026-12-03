const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, 'src');

function fixLinks(filePath) {
    let content = fs.readFileSync(filePath, 'utf-8');
    let original = content;

    // Replace /client/${...}/ with /client/company/
    content = content.replace(/\/client\/\$\{[^}]+\}/g, '/client/company');
    
    // Replace /ngo/${...}/ with /ngo/ngo/
    content = content.replace(/\/ngo\/\$\{[^}]+\}/g, '/ngo/ngo');

    // Replace string literals like '/client/' + companyId + '/'
    // Let's just do regex replacement for the above first.

    if (original !== content) {
        fs.writeFileSync(filePath, content);
        console.log('Fixed links in', filePath);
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

walkSync(srcDir, fixLinks);
