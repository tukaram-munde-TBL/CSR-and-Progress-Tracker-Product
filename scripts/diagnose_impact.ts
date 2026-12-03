import { supabase } from '../src/lib/supabase';

interface QuarterlyProgress {
    id: string;
    project_id: string;
    ngo_id: string | null;
    metric_id: string;
    quarter: string;
    year: number;
    achieved_value: number;
    notes?: string;
}

async function diagnose() {
    console.log('--- Diagnosing Quarterly Progress ---');

    // 1. Fetch all records to see what we have
    const { data: allData, error: allErr } = await supabase
        .from('quarterly_progress')
        .select('*')
        .limit(10);

    if (allErr) {
        console.error('Error fetching all data:', allErr);
    } else {
        console.log(`Found ${allData?.length || 0} total records (limited to 10):`);
        console.table((allData as QuarterlyProgress[])?.map((r: QuarterlyProgress) => ({
            id: r.id,
            project_id: r.project_id?.substring(0, 8),
            ngo_id: r.ngo_id?.substring(0, 8) || 'NULL',
            metric_id: r.metric_id?.substring(0, 8),
            quarter: r.quarter,
            year: r.year,
            achieved: r.achieved_value
        })));
    }

    // 2. Check for a specific project if possible (need to know project_id from context or just look at all)

    // 3. Check for uniqueness constraint if we can
    // Actually, let's just check for duplicates
    const { data: dups } = await supabase
        .from('quarterly_progress')
        .select('project_id, metric_id, quarter, year, ngo_id')
        .limit(100);

    if (dups) {
        const counts: { [key: string]: number } = {};
        (dups as any[]).forEach((d: any) => {
            const key = `${d.project_id}-${d.metric_id}-${d.quarter}-${d.year}-${d.ngo_id}`;
            counts[key] = (counts[key] || 0) + 1;
        });
        const duplicateKeys = Object.entries(counts).filter(([_, v]) => v > 1);
        if (duplicateKeys.length > 0) {
            console.log('Duplicate records found:', duplicateKeys);
        } else {
            console.log('No obvious duplicates in the first 100 records.');
        }
    }
}

diagnose();
