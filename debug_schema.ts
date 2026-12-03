import { supabase } from './src/lib/supabase';

async function checkSchema() {
    console.log('Checking profiles schema...');
    const { data, error } = await supabase.from('profiles').select('*').limit(1);

    if (error) {
        console.error('Error fetching profiles:', error);
    } else {
        if (data && data.length > 0) {
            console.log('Columns in profiles:', Object.keys(data[0]));
        } else {
            console.log('No profiles found, cannot determine columns directly.');
        }
    }

    // Also check if we can query strictly the columns we think exist
    const { error: error2 } = await supabase.from('profiles').select('id, email, role').limit(1);
    console.log('Select id,email,role error:', error2);

    const { error: error3 } = await supabase.from('profiles').select('company_id').limit(1);
    console.log('Select company_id error:', error3);
}

checkSchema();
