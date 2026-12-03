
import { supabase } from '../src/lib/supabase';

async function fixData() {
    console.log('Starting data fix...');
    const { data: projects, error } = await supabase
        .from('projects')
        .select(`
            id, 
            name, 
            status, 
            project_ngos (
                ngo_id, 
                status,
                ngos (legal_name)
            )
        `)
        .eq('status', 'active');

    if (error) {
        console.error('Error fetching projects:', error);
        return;
    }

    let fixCount = 0;

    for (const p of projects) {
        const pendingNgos = p.project_ngos.filter((pn: any) => pn.status === 'pending');
        if (pendingNgos.length > 0) {
            console.log(`Fixing Project: ${p.name} (${p.id})`);
            for (const pn of pendingNgos as any[]) {
                console.log(`  - Updating NGO: ${pn.ngos?.legal_name} (${pn.ngo_id}) to 'active'`);
                const { error: updateError } = await supabase
                    .from('project_ngos')
                    .update({ status: 'active', accepted_at: new Date().toISOString() })
                    .eq('project_id', p.id)
                    .eq('ngo_id', pn.ngo_id);

                if (updateError) {
                    console.error('Failed to update:', updateError);
                } else {
                    fixCount++;
                }
            }
        }
    }

    console.log(`Fix complete. Updated ${fixCount} records.`);
}

fixData();
