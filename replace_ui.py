import re

file_path = r"c:\Users\Tukar\csr-kickstarter-product\src\pages\company\CorporateFinancials.tsx"
with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# Replace Single Calculator UI
single_start = "/* ── SINGLE COMPANY CALCULATOR ── */"
single_end = "                                <div style={{ marginTop: '1.5rem', padding: '1rem', borderLeft: '4px solid #f59e0b', background: '#fffbeb', borderRadius: '0 8px 8px 0' }}>"

single_new = """/* ── SINGLE COMPANY CALCULATOR ── */
                            <div className="card shadow-sm" style={{ padding: '2rem' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
                                    <div style={{ background: '#10b981', color: '#fff', width: '36px', height: '36px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '1rem' }}>📊</div>
                                    <div>
                                        <h3 style={{ margin: 0, fontWeight: 700, fontSize: '1.25rem' }}>CSR Obligation Calculator</h3>
                                        <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--muted)' }}>Calculate your CSR obligation under Section 135 of the Companies Act, 2013</p>
                                    </div>
                                </div>

                                <div style={{ background: 'var(--secondary)', padding: '1.5rem', borderRadius: '12px', border: '1px solid var(--border)', marginBottom: '1.5rem', overflowX: 'auto' }}>
                                    <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
                                        <div style={{ flex: 1, minWidth: '250px' }}>
                                            <label style={{ fontSize: '0.875rem', fontWeight: 600, display: 'block', marginBottom: '0.5rem' }}>Reason for Applicability</label>
                                            <select value={singleCalc.reason} onChange={e => setSingleCalc({ ...singleCalc, reason: e.target.value })} style={{ padding: '0.75rem', width: '100%', borderRadius: '8px', border: '1px solid var(--border)', background: 'white' }}>
                                                <option value="Net profit of Rs. 5 crore or more">Net profit of Rs. 5 crore or more</option>
                                                <option value="Net worth of Rs. 500 crore or more">Net worth of Rs. 500 crore or more</option>
                                                <option value="Turnover of Rs. 1000 crore or more">Turnover of Rs. 1000 crore or more</option>
                                            </select>
                                        </div>
                                        <div style={{ flex: 1, minWidth: '200px' }}>
                                            <label style={{ fontSize: '0.875rem', fontWeight: 600, display: 'block', marginBottom: '0.5rem' }}>Financial Year</label>
                                            <select value={singleCalc.financial_year} onChange={e => setSingleCalc({ ...singleCalc, financial_year: e.target.value })} style={{ padding: '0.75rem', width: '100%', borderRadius: '8px', border: '1px solid var(--border)', background: 'white' }}>
                                                {FINANCIAL_YEARS.map(fy => <option key={fy} value={fy}>{fy}</option>)}
                                            </select>
                                        </div>
                                    </div>

                                    <div style={{ border: '1px solid var(--border)', borderRadius: '8px', overflow: 'hidden' }}>
                                        <table className="table" style={{ width: '100%', minWidth: '700px', margin: 0, borderCollapse: 'collapse' }}>
                                            <thead>
                                                <tr style={{ background: '#bfdbfe' }}>
                                                    <th style={{ width: '35%', borderRight: '1px solid #93c5fd', padding: '1rem' }}>Particulars</th>
                                                    {getPrecedingYears(singleCalc.financial_year).map(y => <th key={y} style={{ textAlign: 'center', borderRight: '1px solid #93c5fd', padding: '1rem' }}>{y}</th>)}
                                                </tr>
                                            </thead>
                                            <tbody>
                                                <tr>
                                                    <td style={{ borderRight: '1px solid var(--border)', padding: '0.75rem' }}>Profit Before Tax (PBT)</td>
                                                    {[0, 1, 2].map(i => (
                                                        <td key={i} style={{ borderRight: '1px solid var(--border)', padding: '0.5rem' }}>
                                                            <input type="number" placeholder="0.00" value={singleCalc.years[i].pbt} onChange={e => {
                                                                const newYears = { ...singleCalc.years, [i]: { ...singleCalc.years[i], pbt: e.target.value } };
                                                                setSingleCalc({ ...singleCalc, years: newYears });
                                                            }} style={{ width: '100%', padding: '0.5rem', border: '1px solid var(--border)', borderRadius: '6px' }} />
                                                        </td>
                                                    ))}
                                                </tr>
                                                <tr>
                                                    <td style={{ borderRight: '1px solid var(--border)', padding: '0.75rem' }}>Net Profit u/s 198</td>
                                                    {[0, 1, 2].map(i => (
                                                        <td key={i} style={{ borderRight: '1px solid var(--border)', padding: '0.5rem' }}>
                                                            <input type="number" placeholder="0.00" value={singleCalc.years[i].netProfit198} onChange={e => {
                                                                const newYears = { ...singleCalc.years, [i]: { ...singleCalc.years[i], netProfit198: e.target.value } };
                                                                setSingleCalc({ ...singleCalc, years: newYears });
                                                            }} style={{ width: '100%', padding: '0.5rem', border: '1px solid var(--border)', borderRadius: '6px' }} />
                                                        </td>
                                                    ))}
                                                </tr>
                                                <tr>
                                                    <td style={{ borderRight: '1px solid var(--border)', padding: '0.75rem' }}>Total amount adjusted as per rule2(1)(h) of the CSR Policy Rules, 2014</td>
                                                    {[0, 1, 2].map(i => (
                                                        <td key={i} style={{ borderRight: '1px solid var(--border)', padding: '0.5rem' }}>
                                                            <input type="number" placeholder="0.00" value={singleCalc.years[i].adjustedAmount} onChange={e => {
                                                                const newYears = { ...singleCalc.years, [i]: { ...singleCalc.years[i], adjustedAmount: e.target.value } };
                                                                setSingleCalc({ ...singleCalc, years: newYears });
                                                            }} style={{ width: '100%', padding: '0.5rem', border: '1px solid var(--border)', borderRadius: '6px' }} />
                                                        </td>
                                                    ))}
                                                </tr>
                                                <tr style={{ background: '#f8fafc' }}>
                                                    <td style={{ borderRight: '1px solid var(--border)', padding: '0.75rem', fontWeight: 600 }}>Total Net Profit for Section-135</td>
                                                    {computeExcelCSR(singleCalc).tnp.map((val, i) => <td key={i} style={{ textAlign: 'right', borderRight: '1px solid var(--border)', padding: '0.75rem', color: '#475569' }}>{val.toFixed(2)}</td>)}
                                                </tr>
                                                <tr style={{ background: '#e2e8f0', fontWeight: 700 }}>
                                                    <td colSpan={3} style={{ borderRight: '1px solid var(--border)', padding: '0.75rem' }}>Average Profit for the three years</td>
                                                    <td style={{ textAlign: 'right', padding: '0.75rem' }}>{computeExcelCSR(singleCalc).averageProfit.toFixed(2)}</td>
                                                </tr>
                                                <tr style={{ background: '#94a3b8', color: '#fff', fontWeight: 700 }}>
                                                    <td colSpan={3} style={{ borderRight: '1px solid var(--border)', padding: '0.75rem' }}>CSR for the current year (2% of Average profit)</td>
                                                    <td style={{ textAlign: 'right', padding: '0.75rem' }}>{computeExcelCSR(singleCalc).csrCurrentYear.toFixed(2)}</td>
                                                </tr>
                                                <tr style={{ background: '#f8fafc' }}>
                                                    <td colSpan={3} style={{ borderRight: '1px solid var(--border)', padding: '0.75rem' }}>Set-off Claimed</td>
                                                    <td style={{ padding: '0.5rem' }}>
                                                        <input type="number" placeholder="0.00" value={singleCalc.setOffClaimed} onChange={e => setSingleCalc({ ...singleCalc, setOffClaimed: e.target.value })} style={{ width: '100%', padding: '0.5rem', border: '1px solid var(--border)', borderRadius: '6px', textAlign: 'right' }} />
                                                    </td>
                                                </tr>
                                                <tr style={{ background: '#86efac', color: '#14532d', fontWeight: 800, fontSize: '1.1rem' }}>
                                                    <td colSpan={3} style={{ borderRight: '1px solid var(--border)', padding: '1rem' }}>Final CSR Obligation</td>
                                                    <td style={{ textAlign: 'right', padding: '1rem' }}>{computeExcelCSR(singleCalc).finalObligation.toFixed(2)}</td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>

                                    <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem', flexWrap: 'wrap' }}>
                                        <div style={{ flex: 1, background: '#fff', padding: '1.25rem', borderRadius: '8px', border: '2px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <div style={{ fontSize: '0.9rem', color: 'var(--text)', fontWeight: 500 }}>Total Amount to be spent on projects (95%)</div>
                                            <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a' }}>{computeExcelCSR(singleCalc).projectAmount.toFixed(2)}</div>
                                        </div>
                                        <div style={{ flex: 1, background: '#fff', padding: '1.25rem', borderRadius: '8px', border: '2px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                            <div style={{ fontSize: '0.9rem', color: 'var(--text)', fontWeight: 500 }}>Administrative Overhead (5%)</div>
                                            <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0f172a' }}>{computeExcelCSR(singleCalc).adminAmount.toFixed(2)}</div>
                                        </div>
                                    </div>
                                    
                                    <div style={{ marginTop: '2rem' }}>
                                        <button
                                            className="btn btn-primary"
                                            disabled={savingCalc || computeExcelCSR(singleCalc).finalObligation <= 0}
                                            style={{ padding: '0.85rem 2.5rem', borderRadius: '10px', fontSize: '1rem', fontWeight: 600, width: '100%' }}
                                            onClick={async () => {
                                                setSavingCalc(true);
                                                try {
                                                    const res = computeExcelCSR(singleCalc);
                                                    // Convert to raw rupees if the user inputs are meant to be in actual rupees?
                                                    // The prompt shows "3,375,000.00", which means the inputs were likely in raw rupees.
                                                    // Our DB stores raw rupees. So we can just use the finalObligation as is.
                                                    const obligationInRupees = res.finalObligation;
                                                    const projectBudget = res.projectAmount;
                                                    const adminBudget = res.adminAmount;
                                                    
                                                    const updateData: any = {
                                                        csr_mandate: obligationInRupees,
                                                        admin_budget: adminBudget,
                                                        project_budget: projectBudget
                                                    };
                                                    
                                                    const { error } = await supabase.from('companies').update(updateData).eq('id', companyId);
                                                    if (error) throw error;
                                                    setCompanyCsrMandate(obligationInRupees);
                                                    setPrimaryAdminBudgetInput(adminBudget.toString());
                                                    setProjectBudgetInput(projectBudget.toString());
                                                    setCsrNotification({ type: 'success', message: \`CSR Mandate set to \${currencyFormatter.format(obligationInRupees)}\` });
                                                    setTimeout(() => setCsrNotification(null), 4000);
                                                } catch (err: any) {
                                                    setError(err.message);
                                                } finally {
                                                    setSavingCalc(false);
                                                }
                                            }}
                                        >
                                            {savingCalc ? 'Saving...' : '✓ Save as CSR Mandate'}
                                        </button>
                                    </div>
                                </div>
"""

# Extract the part to replace using regex
pattern = re.compile(re.escape(single_start) + r".*?" + re.escape(single_end), re.DOTALL)
content = pattern.sub(single_new + "\n" + single_end, content)


# ----------------------------------------------------
# Group Entity Calculator UI Replacement
# ----------------------------------------------------
group_start = "                                        <div style={{ background: 'var(--secondary)', padding: '1.5rem', borderRadius: '12px', border: '1px solid var(--border)', marginBottom: '1.25rem' }}>\n                                            <h4 style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: '1rem', color: 'var(--text)' }}>Financial Data (in ₹ Crores)</h4>"
group_end = "                                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>"

group_new = """                                        <div style={{ background: 'var(--secondary)', padding: '1.5rem', borderRadius: '12px', border: '1px solid var(--border)', marginBottom: '1.25rem', overflowX: 'auto' }}>
                                            <h4 style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: '1rem', color: 'var(--text)' }}>Financial Data & Calculator</h4>
                                            
                                            <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
                                                <div style={{ flex: 1, minWidth: '250px' }}>
                                                    <label style={{ fontSize: '0.875rem', fontWeight: 600, display: 'block', marginBottom: '0.5rem' }}>Reason for Applicability</label>
                                                    <select value={entityCalc.reason} onChange={e => setEntityCalc({ ...entityCalc, reason: e.target.value })} style={{ padding: '0.75rem', width: '100%', borderRadius: '8px', border: '1px solid var(--border)', background: 'white' }}>
                                                        <option value="Net profit of Rs. 5 crore or more">Net profit of Rs. 5 crore or more</option>
                                                        <option value="Net worth of Rs. 500 crore or more">Net worth of Rs. 500 crore or more</option>
                                                        <option value="Turnover of Rs. 1000 crore or more">Turnover of Rs. 1000 crore or more</option>
                                                    </select>
                                                </div>
                                                <div style={{ flex: 1, minWidth: '200px' }}>
                                                    <label style={{ fontSize: '0.875rem', fontWeight: 600, display: 'block', marginBottom: '0.5rem' }}>Financial Year</label>
                                                    <select value={entityCalc.financial_year} onChange={e => setEntityCalc({ ...entityCalc, financial_year: e.target.value })} style={{ padding: '0.75rem', width: '100%', borderRadius: '8px', border: '1px solid var(--border)', background: 'white' }}>
                                                        {FINANCIAL_YEARS.map(fy => <option key={fy} value={fy}>{fy}</option>)}
                                                    </select>
                                                </div>
                                            </div>

                                            <div style={{ border: '1px solid var(--border)', borderRadius: '8px', overflow: 'hidden', marginBottom: '1.5rem' }}>
                                                <table className="table" style={{ width: '100%', minWidth: '700px', margin: 0, borderCollapse: 'collapse' }}>
                                                    <thead>
                                                        <tr style={{ background: '#bfdbfe' }}>
                                                            <th style={{ width: '35%', borderRight: '1px solid #93c5fd', padding: '1rem' }}>Particulars</th>
                                                            {getPrecedingYears(entityCalc.financial_year).map(y => <th key={y} style={{ textAlign: 'center', borderRight: '1px solid #93c5fd', padding: '1rem' }}>{y}</th>)}
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        <tr>
                                                            <td style={{ borderRight: '1px solid var(--border)', padding: '0.75rem' }}>Profit Before Tax (PBT)</td>
                                                            {[0, 1, 2].map(i => (
                                                                <td key={i} style={{ borderRight: '1px solid var(--border)', padding: '0.5rem' }}>
                                                                    <input type="number" placeholder="0.00" value={entityCalc.years[i].pbt} onChange={e => {
                                                                        const newYears = { ...entityCalc.years, [i]: { ...entityCalc.years[i], pbt: e.target.value } };
                                                                        setEntityCalc({ ...entityCalc, years: newYears });
                                                                    }} style={{ width: '100%', padding: '0.5rem', border: '1px solid var(--border)', borderRadius: '6px' }} />
                                                                </td>
                                                            ))}
                                                        </tr>
                                                        <tr>
                                                            <td style={{ borderRight: '1px solid var(--border)', padding: '0.75rem' }}>Net Profit u/s 198</td>
                                                            {[0, 1, 2].map(i => (
                                                                <td key={i} style={{ borderRight: '1px solid var(--border)', padding: '0.5rem' }}>
                                                                    <input type="number" placeholder="0.00" value={entityCalc.years[i].netProfit198} onChange={e => {
                                                                        const newYears = { ...entityCalc.years, [i]: { ...entityCalc.years[i], netProfit198: e.target.value } };
                                                                        setEntityCalc({ ...entityCalc, years: newYears });
                                                                    }} style={{ width: '100%', padding: '0.5rem', border: '1px solid var(--border)', borderRadius: '6px' }} />
                                                                </td>
                                                            ))}
                                                        </tr>
                                                        <tr>
                                                            <td style={{ borderRight: '1px solid var(--border)', padding: '0.75rem' }}>Total amount adjusted as per rule2(1)(h) of the CSR Policy Rules, 2014</td>
                                                            {[0, 1, 2].map(i => (
                                                                <td key={i} style={{ borderRight: '1px solid var(--border)', padding: '0.5rem' }}>
                                                                    <input type="number" placeholder="0.00" value={entityCalc.years[i].adjustedAmount} onChange={e => {
                                                                        const newYears = { ...entityCalc.years, [i]: { ...entityCalc.years[i], adjustedAmount: e.target.value } };
                                                                        setEntityCalc({ ...entityCalc, years: newYears });
                                                                    }} style={{ width: '100%', padding: '0.5rem', border: '1px solid var(--border)', borderRadius: '6px' }} />
                                                                </td>
                                                            ))}
                                                        </tr>
                                                        <tr style={{ background: '#f8fafc' }}>
                                                            <td style={{ borderRight: '1px solid var(--border)', padding: '0.75rem', fontWeight: 600 }}>Total Net Profit for Section-135</td>
                                                            {computeExcelCSR(entityCalc).tnp.map((val, i) => <td key={i} style={{ textAlign: 'right', borderRight: '1px solid var(--border)', padding: '0.75rem', color: '#475569' }}>{val.toFixed(2)}</td>)}
                                                        </tr>
                                                        <tr style={{ background: '#e2e8f0', fontWeight: 700 }}>
                                                            <td colSpan={3} style={{ borderRight: '1px solid var(--border)', padding: '0.75rem' }}>Average Profit for the three years</td>
                                                            <td style={{ textAlign: 'right', padding: '0.75rem' }}>{computeExcelCSR(entityCalc).averageProfit.toFixed(2)}</td>
                                                        </tr>
                                                        <tr style={{ background: '#94a3b8', color: '#fff', fontWeight: 700 }}>
                                                            <td colSpan={3} style={{ borderRight: '1px solid var(--border)', padding: '0.75rem' }}>CSR for the current year (2% of Average profit)</td>
                                                            <td style={{ textAlign: 'right', padding: '0.75rem' }}>{computeExcelCSR(entityCalc).csrCurrentYear.toFixed(2)}</td>
                                                        </tr>
                                                        <tr style={{ background: '#f8fafc' }}>
                                                            <td colSpan={3} style={{ borderRight: '1px solid var(--border)', padding: '0.75rem' }}>Set-off Claimed</td>
                                                            <td style={{ padding: '0.5rem' }}>
                                                                <input type="number" placeholder="0.00" value={entityCalc.setOffClaimed} onChange={e => setEntityCalc({ ...entityCalc, setOffClaimed: e.target.value })} style={{ width: '100%', padding: '0.5rem', border: '1px solid var(--border)', borderRadius: '6px', textAlign: 'right' }} />
                                                            </td>
                                                        </tr>
                                                        <tr style={{ background: '#86efac', color: '#14532d', fontWeight: 800, fontSize: '1.1rem' }}>
                                                            <td colSpan={3} style={{ borderRight: '1px solid var(--border)', padding: '1rem' }}>Final CSR Obligation</td>
                                                            <td style={{ textAlign: 'right', padding: '1rem' }}>{computeExcelCSR(entityCalc).finalObligation.toFixed(2)}</td>
                                                        </tr>
                                                    </tbody>
                                                </table>
                                            </div>
                                            
                                            <button
                                                type="button"
                                                className="btn btn-outline"
                                                style={{ padding: '0.6rem 1.5rem', borderRadius: '8px', fontWeight: 500 }}
                                                onClick={() => {
                                                    const res = computeExcelCSR(entityCalc);
                                                    if (res.isApplicable) {
                                                        const obligationInRupees = res.finalObligation;
                                                        const admin = res.adminAmount;
                                                        const remaining = res.projectAmount;
                                                        setNewEntity(prev => ({
                                                            ...prev,
                                                            csr_mandate: obligationInRupees.toString(),
                                                            admin_budget: admin.toString(),
                                                            entity_budget: remaining.toString(),
                                                            primary_account_budget: '0'
                                                        }));
                                                    }
                                                }}
                                            >
                                                📊 Apply Calculation to Budget
                                            </button>
                                        </div>
                                        <div style={{ background: 'var(--secondary)', padding: '1.5rem', borderRadius: '12px', border: '1px solid var(--border)', marginBottom: '1.25rem' }}>
                                            <h4 style={{ fontSize: '0.95rem', fontWeight: 600, marginBottom: '1rem', color: 'var(--text)' }}>Budget Split (auto-calculated, editable)</h4>
"""

# I need to match up to the end of the old entity calculator. 
group_full_pattern = re.compile(re.escape(group_start) + r".*?<h4 style=\{\{ fontSize: '0.95rem', fontWeight: 600, marginBottom: '1rem', color: 'var\(--text\)' \}\}>Budget Split \(auto-calculated, editable\)</h4>", re.DOTALL)
content = group_full_pattern.sub(group_new, content)

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)
print("UI script replaced.")
