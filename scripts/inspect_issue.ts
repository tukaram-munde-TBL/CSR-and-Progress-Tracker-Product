
import { supabase } from '../src/lib/supabase';

async function inspectData() {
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
        console.error('Error:', error);
        return;
    }

    console.log('Active Projects with Pending NGOs:');
    projects.forEach((p: any) => {
        const pendingNgos = p.project_ngos.filter((pn: any) => pn.status === 'pending');
        if (pendingNgos.length > 0) {
            console.log(`Project: ${p.name} (${p.id})`);
            pendingNgos.forEach((pn: any) => {
                console.log(`  - NGO: ${pn.ngos?.legal_name} (${pn.ngo_id}) - Status: ${pn.status}`);
            });
        }
    });
}

inspectData();
