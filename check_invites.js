import { createClient } from '@supabase/supabase-js';

// Replaced hardcoded credentials with environment variables for security.
// Use: SUPABASE_URL=... SUPABASE_KEY=... node check_invites.js
const supabase = createClient(
    process.env.SUPABASE_URL || 'https://fioehwoexsrshfnzdalb.supabase.co',
    process.env.SUPABASE_KEY || process.env.REACT_APP_SUPABASE_ANON_KEY || ''
);

async function check() {
    const { data, error } = await supabase
        .from('ngo_invitations')
        .select('*')
        .order('invited_at', { ascending: false })
        .limit(3);

    console.log('Error:', error);
    console.log('Data:', JSON.stringify(data, null, 2));
}

check();
