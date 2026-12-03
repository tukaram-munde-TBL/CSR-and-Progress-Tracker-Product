import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const supabase = createClient(process.env.REACT_APP_SUPABASE_URL, process.env.REACT_APP_SUPABASE_ANON_KEY);

async function checkSchema() {
    console.log("Checking companies table...");
    const { data: comp, error: err1 } = await supabase.from('companies').select('*').limit(1);
    if (err1) console.error("Companies error:", err1.message);
    else if (comp.length > 0) console.log("Companies columns:", Object.keys(comp[0]));

    console.log("\Checking projects table...");
    const { data: proj, error: err2 } = await supabase.from('projects').select('*').limit(1);
    if (err2) console.error("Projects error:", err2.message);
    else if (proj.length > 0) console.log("Projects columns:", Object.keys(proj[0]));

    console.log("\Checking document_uploads table...");
    const { data: doc, error: err3 } = await supabase.from('document_uploads').select('*').limit(1);
    if (err3) console.error("Docs error:", err3.message);
    else if (doc.length > 0) console.log("Docs columns:", Object.keys(doc[0]));
}

checkSchema();
