import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

const supabaseUrl = process.env.REACT_APP_SUPABASE_URL || '';
const supabaseKey = process.env.REACT_APP_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';

const supabase = createClient(supabaseUrl, supabaseKey);

async function updateRoles() {
    const docsToUpdate = [
        "CSR 1 Certificate",
        "12 A Certificate",
        "80G Certificate",
        "Registration Certificate",
        "AOA",
        "Pan Card",
        "MOA"
    ];

    console.log("Updating roles to 'foundation' for the following documents:", docsToUpdate);

    const { data, error } = await supabase
        .from('document_repository')
        .update({ role: 'foundation' })
        .in('document_name', docsToUpdate)
        .select('document_name, role');
        
    if (error) {
        console.error("Error updating documents:", error);
    } else {
        console.log("Successfully updated the following documents:");
        console.log(data);
    }
}

updateRoles();
