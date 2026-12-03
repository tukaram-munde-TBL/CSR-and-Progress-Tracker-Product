
import { supabase } from '../src/lib/supabase';
import * as fs from 'fs';

const logFile = 'debug_finance_log_v2.txt';
// clear log file
try { fs.writeFileSync(logFile, ''); } catch (e) { }

function log(msg: string) {
    console.log(msg);
    try { fs.appendFileSync(logFile, msg + '\n'); } catch (e) { }
}

async function debugFinance() {
    log('--- Debugging Finance Badge v2 ---');

    // 1. Get the company
    const { data: companies } = await supabase.from('companies').select('id, name');

    if (!companies || companies.length === 0) {
        log('No companies found.');
        return;
    }

    const company = companies[0];
    log(`Checking Company: ${company.name} (${company.id})`);

    // 2. Get Projects
    const { data: projects, error: projError } = await supabase
        .from('projects')
        .select('id, name')
        .eq('company_id', company.id);

    if (projError) {
        log('Project Fetch Error: ' + JSON.stringify(projError));
        return;
    }

    log(`Found ${projects.length} projects.`);
    const projectIds = projects.map(p => p.id);

    if (projectIds.length === 0) {
        log('No projects, so pending requests should be 0.');
        return;
    }

    // 3. Get Pending Requests (DB Query used by Hook)
    const { data: hookRequests, error: hookError } = await supabase
        .from('fund_requests')
        .select('id, amount, status, project_id')
        .in('project_id', projectIds)
        .eq('status', 'pending');

    if (hookError) {
        log('Hook Query Error: ' + JSON.stringify(hookError));
    } else {
        log(`Hook Query found ${hookRequests.length} pending requests:`);
        hookRequests.forEach(r => log(` - Request ${r.id}: Status='${r.status}', Project=${r.project_id}`));
    }
}

debugFinance().catch(err => log('Fatal Error: ' + err));
