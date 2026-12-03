const fs = require('fs');
let content = fs.readFileSync('import_users.sql', 'utf8');

// The columns definition contains `"confirmed_at", `
content = content.replace(/"confirmed_at", /g, '');

// The values list has a timestamp right before `NULL, '0'`
// We need to match: `'2026-something', NULL, '0'` and replace with `NULL, '0'`
// Actually, it's easier: The column is between phone_change_sent_at and email_change_token_current
// Wait, the timestamp is usually something like: '2026-03-09 11:24:06.30705+00'
content = content.replace(/'\d{4}-\d{2}-\d{2} [^']+', (NULL, '0', NULL, NULL, NULL, 'false')/g, '$1');

fs.writeFileSync('import_users.sql', content);
