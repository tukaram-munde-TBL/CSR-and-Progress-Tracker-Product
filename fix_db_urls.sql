-- Fix Database Storage URLs & Missing Columns
-- Replaces old Supabase URLs with the new Supabase URL across all tables that store file paths.

-- 0. CRITICAL: Add all missing columns to prevent crashes
ALTER TABLE companies ADD COLUMN IF NOT EXISTS logo_url text;
ALTER TABLE companies ADD COLUMN IF NOT EXISTS dashboard_images jsonb DEFAULT '[]'::jsonb;
ALTER TABLE ngos ADD COLUMN IF NOT EXISTS logo_url text;
ALTER TABLE document_repository ADD COLUMN IF NOT EXISTS guiding_doc_url text;
ALTER TABLE document_uploads ADD COLUMN IF NOT EXISTS file_url text;
ALTER TABLE fund_requests ADD COLUMN IF NOT EXISTS attachment_url text;
ALTER TABLE project_metrics_progress ADD COLUMN IF NOT EXISTS evidence_url text;

-- 1. Fix Companies (Logos)
UPDATE companies 
SET logo_url = REPLACE(logo_url, 'https://fioehwoexsrshfnzdalb.supabase.co', 'https://cjtiikzjqxvsokysqcmd.supabase.co')
WHERE logo_url IS NOT NULL;

UPDATE companies 
SET logo_url = REPLACE(logo_url, 'https://amfnkkdmzicqzykcpdkk.supabase.co', 'https://cjtiikzjqxvsokysqcmd.supabase.co')
WHERE logo_url IS NOT NULL;

-- 2. Fix NGOs (Logos)
UPDATE ngos 
SET logo_url = REPLACE(logo_url, 'https://fioehwoexsrshfnzdalb.supabase.co', 'https://cjtiikzjqxvsokysqcmd.supabase.co')
WHERE logo_url IS NOT NULL;

UPDATE ngos 
SET logo_url = REPLACE(logo_url, 'https://amfnkkdmzicqzykcpdkk.supabase.co', 'https://cjtiikzjqxvsokysqcmd.supabase.co')
WHERE logo_url IS NOT NULL;

-- 3. Fix Document Repository (Guiding Docs)
UPDATE document_repository 
SET guiding_doc_url = REPLACE(guiding_doc_url, 'https://fioehwoexsrshfnzdalb.supabase.co', 'https://cjtiikzjqxvsokysqcmd.supabase.co')
WHERE guiding_doc_url IS NOT NULL;

-- 4. Fix Document Uploads (File URLs)
UPDATE document_uploads 
SET file_url = REPLACE(file_url, 'https://fioehwoexsrshfnzdalb.supabase.co', 'https://cjtiikzjqxvsokysqcmd.supabase.co')
WHERE file_url IS NOT NULL;

UPDATE document_uploads 
SET file_url = REPLACE(file_url, 'https://amfnkkdmzicqzykcpdkk.supabase.co', 'https://cjtiikzjqxvsokysqcmd.supabase.co')
WHERE file_url IS NOT NULL;

-- 5. Fix Fund Request Attachments
UPDATE fund_requests
SET attachment_url = REPLACE(attachment_url, 'https://fioehwoexsrshfnzdalb.supabase.co', 'https://cjtiikzjqxvsokysqcmd.supabase.co')
WHERE attachment_url IS NOT NULL;

-- 6. Fix KPI Evidence
UPDATE project_metrics_progress
SET evidence_url = REPLACE(evidence_url, 'https://fioehwoexsrshfnzdalb.supabase.co', 'https://cjtiikzjqxvsokysqcmd.supabase.co')
WHERE evidence_url IS NOT NULL;
