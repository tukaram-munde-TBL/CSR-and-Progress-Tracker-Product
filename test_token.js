import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'http://localhost:54321';
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1zcnZlciI...'; // This uses the anon key

// We'll read the .env file to get real keys
const fs = require('fs');
const dotenv = require('dotenv');
const envConfig = dotenv.parse(fs.readFileSync('c:/Users/Tukar/csr-kickstarter-product/.env'));

const supabase = createClient(envConfig.VITE_SUPABASE_URL, envConfig.VITE_SUPABASE_ANON_KEY);

async function checkInvitations() {
    const { data, error } = await supabase
        .from('ngo_invitations')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5);

    console.log('Error:', error);
    console.log('Data:', JSON.stringify(data, null, 2));
}

checkInvitations();
