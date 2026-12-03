const fs = require('fs');
const path = require('path');

function replaceInFile(filePath, search, replacement) {
    let content = fs.readFileSync(filePath, 'utf8');
    if (content.includes(search)) {
        content = content.replace(search, replacement);
        fs.writeFileSync(filePath, content, 'utf8');
        console.log(`Successfully updated ${path.basename(filePath)}`);
    } else {
        console.error(`Search string not found in ${path.basename(filePath)}`);
        // Try without exact whitespace
        const searchRegex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), 'g');
        if (searchRegex.test(content)) {
            content = content.replace(searchRegex, replacement);
            fs.writeFileSync(filePath, content, 'utf8');
             console.log(`Successfully updated ${path.basename(filePath)} (via regex)`);
        } else {
             console.error(`Regex match also failed for ${path.basename(filePath)}`);
        }
    }
}

// 1. Fix NGOImpact.tsx
const ngoImpactPath = 'c:/Users/Tukar/csr-kickstarter-product/src/pages/ngo/NGOImpact.tsx';
const searchNGO = 'const existing = existingReports.find(r => r.metric_id === metricId);';
const replacementNGO = 'const existing = (existingReports as any[]).find((r: any) => (r as any).metric_id === metricId);';
replaceInFile(ngoImpactPath, searchNGO, replacementNGO);

// 2. Fix CompanyCompliance.tsx
const companyCompliancePath = 'c:/Users/Tukar/csr-kickstarter-product/src/pages/company/CompanyCompliance.tsx';
const searchCompany = 'document: docInfo,';
const replacementCompany = 'document: docInfo as any,';
replaceInFile(companyCompliancePath, searchCompany, replacementCompany);
