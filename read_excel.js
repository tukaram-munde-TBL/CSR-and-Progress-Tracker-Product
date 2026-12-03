const xlsx = require('xlsx');

try {
  const workbook = xlsx.readFile('c:\\Users\\Tukar\\csr-kickstarter-product\\ADMF_MOM_FY26-27.xlsx');
  console.log('Sheet Names:', workbook.SheetNames);
  
  for (const sheetName of workbook.SheetNames) {
    console.log(`\n--- Sheet: ${sheetName} ---`);
    const sheet = workbook.Sheets[sheetName];
    const json = xlsx.utils.sheet_to_json(sheet, { header: 1 });
    
    // Print first 3 rows to understand structure
    console.log(JSON.stringify(json.slice(0, 3), null, 2));
  }
} catch (e) {
  console.error('Error parsing Excel:', e);
}
