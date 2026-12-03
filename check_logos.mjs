import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

const supabaseUrl = process.env.REACT_APP_SUPABASE_URL || '';
const supabaseKey = process.env.REACT_APP_SUPABASE_ANON_KEY || '';

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkLogos() {
    const { data, error } = await supabase.from('companies').select('id, name, logo_url');
    if (error) {
        console.error("Error:", error);
        return;
    }
    console.log("Found companies:");
    data.forEach(c => {
        console.log(`- ${c.name}: logo_url = ${c.logo_url}`);
    });
}

checkLogos();
