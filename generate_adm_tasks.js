const fs = require('fs');

const projectId = '2a9e8eb9-8c71-404d-adbf-41f65bc9883b';
const clientId = '03441b39-d1d7-4feb-84a7-bd9629f3f80c';

const tasksData = [
  { no: 1, phase: 'Governance', name: 'LTJ Refresh', output: 'Updated LTJ and program mapping note', freq: 'Annual', timeline: 'June', outOfScope: 'Re-design of CSR philosophy or promoter vision' },
  { no: 2, phase: 'Governance', name: 'Annual CSR Strategy Note', output: 'FY 26-27 strategy note', freq: 'Annual', timeline: 'June', outOfScope: 'Multi-year strategy consulting' },
  { no: 3, phase: 'Governance', name: 'Governance Calendar', output: 'Annual governance calendar', freq: 'Annual', timeline: 'June', outOfScope: 'Scheduling and attendance management' },
  { no: 4, phase: 'Governance', name: 'Board & Leadership Reviews', output: 'Board packs, presentations, MOMs and action trackers', freq: 'Quarterly', timeline: 'July, October, January, March', outOfScope: 'Board decision-making' },
  { no: 5, phase: 'Governance', name: 'Decision Register', output: 'Centralized decision tracker', freq: 'Monthly', timeline: 'Monthly (Jun-Mar)', outOfScope: 'Taking decisions on behalf of ADMF' },
  { no: 6, phase: 'Compliance', name: 'Compliance Repository', output: 'Central documentation repository', freq: 'Ongoing', timeline: 'Monthly (Jun-Mar)', outOfScope: 'Collection of documents from third parties' },
  { no: 7, phase: 'Compliance', name: 'Template Library', output: 'Standardized CSR documentation templates', freq: 'Annual', timeline: 'Monthly (Jun-Mar)', outOfScope: 'Legal vetting of templates' },
  { no: 8, phase: 'Compliance', name: 'Compliance Reviews', output: 'Compliance review notes and action tracker', freq: 'Quarterly', timeline: 'September, December, March', outOfScope: 'Statutory compliance responsibility' },
  { no: 9, phase: 'Compliance', name: 'NAPS Compliance Tracker', output: 'Company-wise NAPS tracker', freq: 'Quarterly', timeline: 'Monthly (Jun-Mar)', outOfScope: 'NAPS implementation' },
  { no: 10, phase: 'Compliance', name: 'NAPS Closure Reports', output: 'Closure and compliance reports', freq: 'Annual', timeline: 'February-March', outOfScope: 'Third-party certification' },
  { no: 11, phase: 'Compliance', name: 'Audit Support Pack', output: 'Audit-ready documentation pack', freq: 'Annual', timeline: 'February-March', outOfScope: 'Conduct of statutory audit' },
  { no: 12, phase: 'Finance', name: 'Annual CSR Budgeting', output: 'Draft and final CSR budget', freq: 'Annual', timeline: 'June', outOfScope: 'Budget sanction authority' },
  { no: 13, phase: 'Finance', name: 'Program Allocation Planning', output: 'Allocation recommendations across programs', freq: 'Annual', timeline: 'June', outOfScope: 'Final funding decisions' },
  { no: 14, phase: 'Finance', name: 'NGO Budget Review', output: 'NGO budget assessment notes', freq: 'Annual', timeline: 'June-July', outOfScope: 'NGO accounting and bookkeeping' },
  { no: 15, phase: 'Finance', name: 'Funding Calendar', output: 'Annual disbursement plan', freq: 'Annual', timeline: 'July', outOfScope: 'Fund release execution' },
  { no: 16, phase: 'Finance', name: 'Fund Tracking', output: 'Disbursement tracker', freq: 'Monthly', timeline: 'Monthly (Jun-Mar)', outOfScope: 'Banking operations' },
  { no: 17, phase: 'Finance', name: 'Utilization Reviews', output: 'Financial utilization and variance notes', freq: 'Quarterly', timeline: 'September, December, March', outOfScope: 'Certification of utilization' },
  { no: 18, phase: 'Finance', name: 'Mid-Year Financial Review', output: 'Mid-year utilization assessment note', freq: 'Annual', timeline: 'Monthly (Jun-Mar)', outOfScope: 'External financial review' },
  { no: 19, phase: 'Finance', name: 'Year-End Closure Pack', output: 'Financial closure documentation', freq: 'Annual', timeline: 'March', outOfScope: 'Statutory filings' },
  { no: 20, phase: 'Programs', name: 'Need Assessment & Ground Verification', output: 'Need assessment and field verification reports', freq: 'Annual', timeline: 'June-July', outOfScope: 'Baseline studies' },
  { no: 21, phase: 'Programs', name: 'Program Design & Planning', output: 'Concept notes, budgets and implementation plans', freq: 'Annual', timeline: 'June-July', outOfScope: 'Program implementation' },
  { no: 22, phase: 'Programs', name: 'RFP Management', output: 'RFP preparation, dissemination and tracking', freq: 'Annual', timeline: 'June', outOfScope: 'Proposal writing support' },
  { no: 23, phase: 'Programs', name: 'NGO Evaluation & Selection Support', output: 'Evaluation matrix and recommendation note', freq: 'Annual', timeline: 'July', outOfScope: 'Final NGO approval' },
  { no: 24, phase: 'Programs', name: 'Due Diligence', output: 'Due diligence summary reports', freq: 'Annual', timeline: 'July', outOfScope: 'Legal, forensic or investigative audits' },
  { no: 25, phase: 'Programs', name: 'MoU Drafting Support', output: 'Draft MoUs and execution tracker', freq: 'Annual', timeline: 'July', outOfScope: 'Legal opinion' },
  { no: 26, phase: 'Programs', name: 'Program Launch Support', output: 'On ground Launch Support', freq: 'Annual', timeline: 'August', outOfScope: 'Event management' },
  { no: 27, phase: 'Programs', name: 'NGO Review Mechanism', output: 'MOMs, action trackers and follow-up notes', freq: 'Monthly', timeline: 'Monthly (Jun-Mar)', outOfScope: 'Day-to-day NGO management' },
  { no: 28, phase: 'Programs', name: 'Site Visits', output: 'Site visit reports and observations', freq: 'Quarterly', timeline: 'September, November, February', outOfScope: 'Full-time field supervision' },
  { no: 29, phase: 'Programs', name: 'NGO Scorecards', output: 'Partner performance assessment reports', freq: 'Monthly', timeline: 'Monthly (Jun-Mar)', outOfScope: 'Funding decisions' },
  { no: 30, phase: 'Programs', name: 'NGO Renewal Assessment', output: 'Renewal recommendation note', freq: 'Annual', timeline: 'February', outOfScope: 'Approval of renewals' },
  { no: 31, phase: 'Monitoring', name: 'Logic Models', output: 'Program-wise logic models', freq: 'Annual', timeline: 'July', outOfScope: 'Academic research' },
  { no: 32, phase: 'Monitoring', name: 'Indicator Framework', output: 'KPI and monitoring framework', freq: 'Annual', timeline: 'July', outOfScope: 'Third-party evaluation' },
  { no: 33, phase: 'Monitoring', name: 'SDG Mapping', output: 'Program-SDG dashboard', freq: 'Annual', timeline: 'August', outOfScope: 'UN reporting' },
  { no: 34, phase: 'Monitoring', name: 'Monitoring Reports', output: 'Quarterly performance reports', freq: 'Quarterly', timeline: 'September, December, March', outOfScope: 'Primary data collection' },
  { no: 35, phase: 'Monitoring', name: 'Annual Outcome Review', output: 'Annual impact review report', freq: 'Annual', timeline: 'February-March', outOfScope: 'SROI or external evaluation' },
  { no: 36, phase: 'People', name: 'Employee Engagement Program', output: 'Annual engagement calendar and tracker', freq: 'Annual', timeline: 'June-July', outOfScope: 'Internal HR management' },
  { no: 37, phase: 'People', name: 'Volunteer Opportunity Mapping', output: 'Program-wise volunteering opportunities', freq: 'Annual', timeline: 'July', outOfScope: 'Volunteer mobilization, On-ground Event' },
  { no: 38, phase: 'People', name: 'Participation Dashboard', output: 'Volunteer participation tracker', freq: 'Monthly', timeline: 'Monthly (Aug-Mar)', outOfScope: 'Employee communications' },
  { no: 39, phase: 'Operations', name: 'CSR Review Mechanism', output: 'Fortnightly review meetings and action trackers', freq: 'Monthly', timeline: 'Monthly (Jun-Mar)', outOfScope: 'Internal ADMF management' },
  { no: 40, phase: 'Operations', name: 'CSR MIS', output: 'Consolidated MIS reports', freq: 'Monthly', timeline: 'Monthly (Jun-Mar)', outOfScope: 'Data generation by NGOs' },
  { no: 41, phase: 'Operations', name: 'Finance Validation Coordination', output: 'Financial data validation support', freq: 'Monthly', timeline: 'Monthly (Jun-Mar)', outOfScope: 'Financial approvals' },
  { no: 42, phase: 'Operations', name: 'Knowledge Repository', output: 'Central institutional repository', freq: 'Ongoing', timeline: 'Monthly (Jun-Mar)', outOfScope: 'Knowledge management beyond CSR portfolio' },
  { no: 43, phase: 'Communications', name: 'CSR Newsletters Content Pack', output: 'Ready-to-design content pack', freq: 'Half-Yearly', timeline: 'August, December', outOfScope: 'Graphic design and printing' },
  { no: 44, phase: 'Communications', name: 'Photography Repository', output: 'Program photography repository', freq: 'Monthly', timeline: 'Monthly (Aug-Mar)', outOfScope: 'Professional photography services' },
  { no: 45, phase: 'Communications', name: 'Annual Report Content Pack', output: 'Ready-to-design content pack', freq: 'Annual', timeline: 'March', outOfScope: 'Design and printing' },
  { no: 46, phase: 'Representation', name: 'Awards Calendar', output: 'Annual awards calendar', freq: 'Annual', timeline: 'June', outOfScope: 'Award jury engagement' },
  { no: 47, phase: 'Representation', name: 'Forum Calendar', output: 'Annual conference and forum calendar', freq: 'Annual', timeline: 'June', outOfScope: 'Event registration' },
  { no: 48, phase: 'Representation', name: 'Award Applications', output: 'Up to 2 Award application support', freq: 'Annual', timeline: 'Annually', outOfScope: 'Guarantee of selection' },
  { no: 49, phase: 'Representation', name: 'Conference Participation Support', output: 'Up to 2 Event participation support', freq: 'Annual', timeline: 'Annually', outOfScope: 'Travel and logistics' },
  { no: 50, phase: 'Technology', name: 'CSR Platform Management', output: 'Platform setup and maintenance', freq: 'Ongoing', timeline: 'Monthly (Jun-Mar)', outOfScope: 'Software development' },
  { no: 51, phase: 'Technology', name: 'Dashboard Management', output: 'Dashboard updates and reporting', freq: 'Monthly', timeline: 'February-March', outOfScope: 'Custom feature development' },
  { no: 52, phase: 'Risk & Audit', name: 'Audit Support Pack', output: 'Audit-ready documentation', freq: 'Annual', timeline: 'March', outOfScope: 'Conduct of audit' }
];

const monthsMap = {
  'January': { start: '2027-01-01', end: '2027-01-31', name: 'January' },
  'February': { start: '2027-02-01', end: '2027-02-28', name: 'February' },
  'March': { start: '2027-03-01', end: '2027-03-31', name: 'March' },
  'April': { start: '2026-04-01', end: '2026-04-30', name: 'April' },
  'May': { start: '2026-05-01', end: '2026-05-31', name: 'May' },
  'June': { start: '2026-06-01', end: '2026-06-30', name: 'June' },
  'July': { start: '2026-07-01', end: '2026-07-31', name: 'July' },
  'August': { start: '2026-08-01', end: '2026-08-31', name: 'August' },
  'September': { start: '2026-09-01', end: '2026-09-30', name: 'September' },
  'October': { start: '2026-10-01', end: '2026-10-31', name: 'October' },
  'November': { start: '2026-11-01', end: '2026-11-30', name: 'November' },
  'December': { start: '2026-12-01', end: '2026-12-31', name: 'December' }
};

const monthOrder = ['June', 'July', 'August', 'September', 'October', 'November', 'December', 'January', 'February', 'March'];

let sql = `DO $$
DECLARE
    client_uuid UUID := '${clientId}';
    project_uuid UUID := '${projectId}';
    freq_id TEXT;
    out_of_scope_id TEXT;
    custom_cols JSONB;
    col RECORD;
BEGIN
    -- Get custom columns array
    SELECT gantt_columns->'custom' INTO custom_cols FROM public.clients WHERE id = client_uuid;
    
    -- Extract the dynamically generated IDs for "Frequency" and "Out of Scope"
    FOR col IN SELECT * FROM jsonb_array_elements(custom_cols)
    LOOP
        IF (col.value->>'name') = 'Frequency' THEN
            freq_id := col.value->>'id';
        ELSIF (col.value->>'name') = 'Out of Scope' THEN
            out_of_scope_id := col.value->>'id';
        END IF;
    END LOOP;

    IF freq_id IS NULL THEN
        RAISE EXCEPTION 'Could not find a custom column named "Frequency". Make sure you named it exactly like that.';
    END IF;

    IF out_of_scope_id IS NULL THEN
        RAISE EXCEPTION 'Could not find a custom column named "Out of Scope". Make sure you named it exactly like that.';
    END IF;

`;

let values = [];

function escape(str) {
  if (!str) return 'NULL';
  return "'" + str.replace(/'/g, "''") + "'";
}

tasksData.forEach(t => {
  let timeline = t.timeline.trim();

  let instances = [];

  if (timeline.includes('Monthly (Jun-Mar)') || timeline.includes('Monthly (Jun- Mar)')) {
    instances = monthOrder.map(m => monthsMap[m]);
  } else if (timeline.includes('Monthly (Aug-Mar)')) {
    instances = monthOrder.slice(2).map(m => monthsMap[m]); 
  } else if (timeline.includes('Annually') || timeline === 'Annually') {
    instances = [{ start: '2026-06-01', end: '2027-03-31', name: '' }];
  } else if (timeline.includes(',')) {
    let parts = timeline.split(',').map(p => p.trim());
    parts.forEach(p => {
      if (monthsMap[p]) instances.push(monthsMap[p]);
    });
  } else if (timeline.includes('-')) {
    let [m1, m2] = timeline.split('-').map(p => p.trim());
    if (monthsMap[m1] && monthsMap[m2]) {
        instances = [{
            start: monthsMap[m1].start,
            end: monthsMap[m2].end,
            name: '' 
        }];
    }
  } else if (monthsMap[timeline]) {
    instances = [monthsMap[timeline]];
  } else {
    instances = [{ start: '2026-06-01', end: '2026-06-30', name: '' }];
  }

  let isRepeating = (t.freq === 'Monthly' || t.freq === 'Quarterly' || t.freq === 'Half-Yearly' || t.freq === 'Ongoing' || instances.length > 1);

  instances.forEach(inst => {
    let finalName = t.name;
    
    if (isRepeating && inst.name) {
      finalName = t.name + ' - ' + inst.name;
    }

    values.push("    UPDATE public.tasks SET custom_fields = jsonb_build_object(freq_id, " + escape(t.freq) + ", out_of_scope_id, " + escape(t.outOfScope) + ") WHERE project_id = project_uuid AND name = " + escape(finalName) + ";");
  });
});

sql += values.join('\n') + '\nEND $$;';

fs.writeFileSync('C:\\Users\\Tukar\\OneDrive\\Desktop\\veerayatan Gantt web\\adm_tasks_dynamic_update.sql', sql);
console.log('SQL generated at adm_tasks_dynamic_update.sql');
