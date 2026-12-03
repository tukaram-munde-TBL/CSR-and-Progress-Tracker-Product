const fs = require('fs');

const files = [
  "C:\\Users\\Tukar\\csr-kickstarter-product\\src\\pages\\company\\CompanyCompliance.tsx",
  "C:\\Users\\Tukar\\csr-kickstarter-product\\src\\pages\\company\\CompanyDashboard.tsx",
  "C:\\Users\\Tukar\\csr-kickstarter-product\\src\\pages\\company\\CompanyImpact.tsx",
  "C:\\Users\\Tukar\\csr-kickstarter-product\\src\\pages\\company\\CorporateFinancials.tsx",
  "C:\\Users\\Tukar\\csr-kickstarter-product\\src\\pages\\company\\FundRequestReview.tsx",
  "C:\\Users\\Tukar\\csr-kickstarter-product\\src\\pages\\company\\NGOInvite.tsx",
  "C:\\Users\\Tukar\\csr-kickstarter-product\\src\\pages\\company\\PreStartChecklist.tsx",
  "C:\\Users\\Tukar\\csr-kickstarter-product\\src\\pages\\company\\ProjectAssign.tsx",
  "C:\\Users\\Tukar\\csr-kickstarter-product\\src\\pages\\company\\ProjectClosure.tsx",
  "C:\\Users\\Tukar\\csr-kickstarter-product\\src\\pages\\company\\ProjectReview.tsx",
  "C:\\Users\\Tukar\\csr-kickstarter-product\\src\\pages\\ngo\\FundRequest.tsx",
  "C:\\Users\\Tukar\\csr-kickstarter-product\\src\\pages\\ngo\\KPIReport.tsx",
  "C:\\Users\\Tukar\\csr-kickstarter-product\\src\\pages\\ngo\\NGOComplianceTracker.tsx",
  "C:\\Users\\Tukar\\csr-kickstarter-product\\src\\pages\\ngo\\ProjectAccept.tsx",
  "C:\\Users\\Tukar\\csr-kickstarter-product\\src\\pages\\ngo\\ProjectDetails.tsx"
];

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  if (content.includes('useParams') && !content.includes('useParams')) {
    // wait, we need to check if useParams is imported
  }
  
  if (content.includes('useParams<') && !content.includes('useParams } from \'react-router-dom\'') && !content.includes('useParams,') && !content.includes(', useParams')) {
      // Find `import { ... } from 'react-router-dom';`
      content = content.replace(/import\s+\{([^}]*)\}\s+from\s+['"]react-router-dom['"];/, (match, p1) => {
          if (p1.includes('useParams')) return match;
          return `import { useParams, ${p1.trim()} } from 'react-router-dom';`;
      });
      fs.writeFileSync(file, content);
      console.log('Fixed', file);
  }
});
