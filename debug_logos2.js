const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '.env' });

const supabaseUrl = process.env.REACT_APP_SUPABASE_URL || 'https://mvzvizfgfsmqpclsmmsk.supabase.co';
const supabaseKey = process.env.REACT_APP_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im12enZpemZnZnNtcXBjbHNtbXNrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTIwMzk1MzAsImV4cCI6MjA2NzYxNTUzMH0.bnV4xttjblormGnwQMCE-G-YcBPxWQnVpP6pDoP41k4';
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkLogos() {
    const { data: entities } = await supabase.from('company_entities').select('name, logo_url');
    console.log('Entities:');
    console.log(JSON.stringify(entities, null, 2));

    const { data: companies } = await supabase.from('companies').select('name, logo_url');
    console.log('\nCompanies:');
    console.log(JSON.stringify(companies, null, 2));
}

checkLogos();
