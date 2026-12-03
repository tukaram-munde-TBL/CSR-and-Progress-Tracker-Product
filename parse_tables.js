const fs = require('fs');
const content = fs.readFileSync('C:\\Users\\Tukar\\.gemini\\antigravity-ide\\brain\\033d4502-10a6-43c8-bfa6-3a62093b5cf5\\.system_generated\\steps\\434\\content.md', 'utf8');
const data = JSON.parse(content.split('---')[1].trim());
const tables = Object.keys(data.definitions);
console.log(tables.join('\n'));
