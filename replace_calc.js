const fs = require('fs');
const path = 'c:/Users/Tukar/csr-kickstarter-product/src/pages/company/CorporateFinancials.tsx';
let content = fs.readFileSync(path, 'utf8');

// 1. Replace calc helpers
const calcHelpersRegex = /\/\/ CSR Calculator helper[\s\S]*?const FINANCIAL_YEARS = generateFinancialYears\(\);\nconst getCurrentFY = \(\) => {[\s\S]*?return `FY \$\{fyStart\}-\$\{\(fyStart \+ 1\).toString\(\).slice\(-2\)\}`;\n};/m;
const newHelpers = `// CSR Calculator helper
type YearlyData = { pbt: string; netProfit198: string; adjustedAmount: string };
type CalculatorState = { reason: string; financial_year: string; years: { [key: string]: YearlyData }; setOffClaimed: string; };

const computeExcelCSR = (calcData: CalculatorState) => {
    const parse = (v: any) => parseFloat(v) || 0;
    const calcYear = (y: YearlyData) => parse(y.netProfit198) - parse(y.adjustedAmount);

    const yearKeys = Object.keys(calcData.years);
    const tnp = yearKeys.map(k => calcYear(calcData.years[k]));
    const averageProfit = tnp.reduce((a, b) => a + b, 0) / 3;
    const csrCurrentYear = Math.max(0, averageProfit * 0.02);
    const setOff = parse(calcData.setOffClaimed);
    const finalObligation = Math.max(0, csrCurrentYear - setOff);
    const projectAmount = finalObligation * 0.95;
    const adminAmount = finalObligation * 0.05;

    return { tnp, averageProfit, csrCurrentYear, finalObligation, projectAmount, adminAmount, isApplicable: finalObligation > 0 };
};

const getPrecedingYears = (fyStr: string) => {
    const match = fyStr.match(/FY (\\d{4})-\\d{2}/);
    if (!match) return ['Year 1', 'Year 2', 'Year 3'];
    const startYear = parseInt(match[1]);
    return [
        \`\${startYear - 1}-\${(startYear).toString().slice(-2)}\`,
        \`\${startYear - 2}-\${(startYear - 1).toString().slice(-2)}\`,
        \`\${startYear - 3}-\${(startYear - 2).toString().slice(-2)}\`
    ];
};

const generateFinancialYears = () => {
    const years: string[] = [];
    const currentYear = new Date().getFullYear();
    for (let year = 2021; year <= 2050; year++) years.push(\`FY \${year}-\${(year + 1).toString().slice(-2)}\`);
    return years;
};
const FINANCIAL_YEARS = generateFinancialYears();
const getCurrentFY = () => {
    const currentYear = new Date().getFullYear();
    const fyStart = new Date().getMonth() >= 3 ? currentYear : currentYear - 1;
    return \`FY \${fyStart}-\${(fyStart + 1).toString().slice(-2)}\`;
};
const defaultCalcState = (): CalculatorState => ({
    reason: 'Net profit of Rs. 5 crore or more',
    financial_year: getCurrentFY(),
    years: { '0': { pbt: '', netProfit198: '', adjustedAmount: '' }, '1': { pbt: '', netProfit198: '', adjustedAmount: '' }, '2': { pbt: '', netProfit198: '', adjustedAmount: '' } },
    setOffClaimed: ''
});`;
content = content.replace(calcHelpersRegex, newHelpers);

// 2. Replace state
const stateRegex = /\/\/ CSR Calculator state[\s\S]*?const \[savingCalc, setSavingCalc\] = useState\(false\);/m;
const newState = `// CSR Calculator state
    const [singleCalc, setSingleCalc] = useState<CalculatorState>(defaultCalcState());
    const [entityCalc, setEntityCalc] = useState<CalculatorState>(defaultCalcState());
    const [savingCalc, setSavingCalc] = useState(false);`;
content = content.replace(stateRegex, newState);

// 3. Replace pre-fill in fetchData
const fetchPrefillRegex = /\/\/ Pre-fill single calculator if financial data exists[\s\S]*?\}\n            \}/m;
content = content.replace(fetchPrefillRegex, `// Pre-fill single calculator if financial data exists (Skipped for now until DB supports 3-year data)`);

// 4. Replace handleEditClick
const handleEditRegex = /const handleEditClick = \(entity: any\) => \{[\s\S]*?window\.scrollTo\(\{ top: 0, behavior: 'smooth' \}\);\n    \};/m;
const newHandleEdit = `const handleEditClick = (entity: any) => {
        setNewEntity({
            name: entity.name,
            csr_mandate: entity.csr_mandate?.toString() || '',
            admin_budget: entity.admin_budget?.toString() || '',
            primary_account_budget: entity.primary_account_budget?.toString() || '',
            entity_budget: entity.entity_budget?.toString() || '',
            financial_year: getCurrentFY(),
            net_worth_crore: '', turnover_crore: '', net_profit_crore: ''
        });
        setEditingEntityId(entity.id);
        setEntityCalc(defaultCalcState());
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };`;
content = content.replace(handleEditRegex, newHandleEdit);

// 5. Replace cancelEdit
const cancelEditRegex = /const cancelEdit = \(\) => \{[\s\S]*?setEntityCalcResult\(null\);\n    \};/m;
const newCancelEdit = `const cancelEdit = () => {
        setNewEntity({ name: '', csr_mandate: '', admin_budget: '', primary_account_budget: '', entity_budget: '', financial_year: getCurrentFY(), net_worth_crore: '', turnover_crore: '', net_profit_crore: '' });
        setEditingEntityId(null);
        setEntityLogo(null);
        setEntityCalc(defaultCalcState());
    };`;
content = content.replace(cancelEditRegex, newCancelEdit);

// 6. Replace handleSaveEntity DB payload
const saveEntityPayloadRegex = /csr_financial_year: newEntity\.financial_year \|\| null,\n                csr_net_worth: Number\(newEntity\.net_worth_crore\) \|\| null,\n                csr_turnover: Number\(newEntity\.turnover_crore\) \|\| null,\n                csr_net_profit: Number\(newEntity\.net_profit_crore\) \|\| null,/m;
content = content.replace(saveEntityPayloadRegex, '');

// 7. Replace handleSaveFoundationMandate DB payload
const saveMandatePayloadRegex = /if \(isSingle && csrCalcResult\) \{[\s\S]*?\}/m;
content = content.replace(saveMandatePayloadRegex, '');

// 8. The huge UI replacement. I will do this by searching for the calculator tab wrapper.
// Let's create a separate JS file for the UI string so it's clean.

fs.writeFileSync(path, content);
console.log("Replaced JS successfully.");
