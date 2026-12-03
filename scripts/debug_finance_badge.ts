
import { supabase } from '../src/lib/supabase';

async function debugFinance() {
    console.log('--- Debugging Finance Badge ---');

    // 1. Get the company (assuming the one connected to the user from previous context or just the first one)
    const { data: companies } = await supabase.from('companies').select('id, name');

    if (!companies || companies.length === 0) {
        console.log('No companies found.');
        return;
    }

    const company = companies[0]; // Assuming single tenant/user for this test
    console.log(`Checking Company: ${company.name} (${company.id})`);

    // 2. Get Projects
    const { data: projects, error: projError } = await supabase
        .from('projects')
        .select('id, name')
        .eq('company_id', company.id);

    if (projError) {
        console.error('Project Fetch Error:', projError);
        return;
    }

    console.log(`Found ${projects.length} projects.`);
    const projectIds = projects.map((p: any) => p.id);

    if (projectIds.length === 0) {
        console.log('No projects, so pending requests should be 0.');
        return;
    }

    // 3. Get Pending Requests (DB Query used by Hook)
    const { data: hookRequests, error: hookError } = await supabase
        .from('fund_requests')
        .select('id, amount, status, project_id')
        .in('project_id', projectIds)
        .eq('status', 'pending');

    if (hookError) {
        console.error('Hook Query Error:', hookError);
    } else {
        console.log(`Hook Query found ${hookRequests.length} pending requests:`);
        hookRequests.forEach((r: any) => console.log(` - Request ${r.id}: Status='${r.status}', Project=${r.project_id}`));
    }

    // 4. Get All Requests (Types checked by Dashboard)
    const { data: allRequests, error: allError } = await supabase
        .from('fund_requests')
        .select('id, amount, status, project_id')
        .in('project_id', projectIds);

    if (allError) {
        console.error('All Requests Error:', allError);
    } else {
        console.log(`Total Requests in DB for these projects: ${allRequests.length}`);
        const pending = allRequests.filter((r: any) => r.status === 'pending');
        console.log(`JS Filtered 'pending' requests: ${pending.length}`);

        // Check for near-matches
        const weird = allRequests.filter((r: any) => r.status !== 'pending' && r.status.toLowerCase().includes('pending'));
        if (weird.length > 0) {
            console.log('WARNING: Found requests with status resembling pending:', weird);
        }
    }
}

debugFinance();
