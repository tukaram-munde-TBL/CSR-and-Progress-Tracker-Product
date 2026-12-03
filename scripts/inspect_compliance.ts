import { supabase } from '../src/lib/supabase';

async function inspect() {
    console.log('--- Inspecting Compliance Data ---');

    // 1. Get all companies to see which one we are dealing with
    const { data: companies } = await supabase.from('companies').select('id, name').limit(5);
    console.log('Recent Companies:', companies);

    if (!companies || companies.length === 0) return;

    for (const company of companies) {
        console.log(`\nInspecting Company: ${company.name} (${company.id})`);

        // 2. Check Assignments
        const { data: assignments } = await supabase
            .from('document_assignments')
            .select('*, document:document_repository(document_name)')
            .eq('company_id', company.id);

        console.log(`Assignments (${assignments?.length || 0}):`);
        console.table(assignments?.map((a: any) => ({
            id: a.id,
            docName: a.document?.document_name,
            entity_id: a.entity_id,
            ngo_id: a.ngo_id,
            status: a.status
        })));

        // 3. Check Uploads
        const { data: uploads } = await supabase
            .from('document_uploads')
            .select('*')
            .eq('company_id', company.id);

        console.log(`Uploads (${uploads?.length || 0}):`);
        console.table(uploads?.map((u: any) => ({
            id: u.id,
            assignment_id: u.assignment_id,
            docRepoId: u.document_repository_id,
            status: u.status,
            file_url: u.file_url?.substring(0, 50),
            notes: u.notes
        })));
    }
}

inspect();
