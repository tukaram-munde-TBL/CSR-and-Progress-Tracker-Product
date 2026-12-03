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

async function testSign() {
    const filePath = "2aebb2b4-2386-496e-a751-e75ff8337604/logo-1773055643062-Swavelle_logo-removebg-preview.png";
    const decodedPath = decodeURIComponent(filePath);
    console.log("Decoded Path:", decodedPath);
    
    const { data, error } = await supabase.storage
        .from('company-documents')
        .createSignedUrl(decodedPath, 3600);
        
    console.log("Result:", data, "Error:", error);
}

testSign();
