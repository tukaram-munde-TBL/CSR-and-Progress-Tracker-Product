-- ============================================================================
-- BULK URL UPDATE SCRIPT
-- ============================================================================
-- This script safely updates ALL file URLs across the entire database to point 
-- from the old Supabase projects to the NEW Staging Supabase project.
-- It handles both standard text columns and JSONB array columns.
-- ============================================================================

BEGIN;

-- The old CSR project ID: fioehwoexsrshfnzdalb
-- The old Gantt project ID: amfnkkdmzicqzykcpdkk
-- The NEW Staging project ID: cjtiikzjqxvsokysqcmd

-- 1. COMPANIES & NGOS (Logos)
UPDATE public.companies 
SET logo_url = REPLACE(REPLACE(logo_url, 'fioehwoexsrshfnzdalb', 'cjtiikzjqxvsokysqcmd'), 'amfnkkdmzicqzykcpdkk', 'cjtiikzjqxvsokysqcmd')
WHERE logo_url IS NOT NULL;

UPDATE public.ngos 
SET logo_url = REPLACE(REPLACE(logo_url, 'fioehwoexsrshfnzdalb', 'cjtiikzjqxvsokysqcmd'), 'amfnkkdmzicqzykcpdkk', 'cjtiikzjqxvsokysqcmd')
WHERE logo_url IS NOT NULL;

UPDATE public.company_entities
SET logo_url = REPLACE(REPLACE(logo_url, 'fioehwoexsrshfnzdalb', 'cjtiikzjqxvsokysqcmd'), 'amfnkkdmzicqzykcpdkk', 'cjtiikzjqxvsokysqcmd')
WHERE logo_url IS NOT NULL;

-- 2. NGO DOCUMENTS (Registration docs, 80G, etc.)
UPDATE public.ngo_documents 
SET file_url = REPLACE(REPLACE(file_url, 'fioehwoexsrshfnzdalb', 'cjtiikzjqxvsokysqcmd'), 'amfnkkdmzicqzykcpdkk', 'cjtiikzjqxvsokysqcmd')
WHERE file_url IS NOT NULL;

-- 3. UTILIZATION CERTIFICATES
UPDATE public.utilization_certificates 
SET file_url = REPLACE(REPLACE(file_url, 'fioehwoexsrshfnzdalb', 'cjtiikzjqxvsokysqcmd'), 'amfnkkdmzicqzykcpdkk', 'cjtiikzjqxvsokysqcmd')
WHERE file_url IS NOT NULL;

-- 4. COMPLIANCE DOCUMENTS
UPDATE public.compliance_documents 
SET file_url = REPLACE(REPLACE(file_url, 'fioehwoexsrshfnzdalb', 'cjtiikzjqxvsokysqcmd'), 'amfnkkdmzicqzykcpdkk', 'cjtiikzjqxvsokysqcmd')
WHERE file_url IS NOT NULL;

UPDATE public.document_uploads 
SET file_url = REPLACE(REPLACE(file_url, 'fioehwoexsrshfnzdalb', 'cjtiikzjqxvsokysqcmd'), 'amfnkkdmzicqzykcpdkk', 'cjtiikzjqxvsokysqcmd')
WHERE file_url IS NOT NULL;

UPDATE public.document_repository 
SET guiding_doc_url = REPLACE(REPLACE(guiding_doc_url, 'fioehwoexsrshfnzdalb', 'cjtiikzjqxvsokysqcmd'), 'amfnkkdmzicqzykcpdkk', 'cjtiikzjqxvsokysqcmd')
WHERE guiding_doc_url IS NOT NULL;

-- 5. REPORTS
UPDATE public.reports 
SET pdf_url = REPLACE(REPLACE(pdf_url, 'fioehwoexsrshfnzdalb', 'cjtiikzjqxvsokysqcmd'), 'amfnkkdmzicqzykcpdkk', 'cjtiikzjqxvsokysqcmd')
WHERE pdf_url IS NOT NULL;

-- 6. GANTT EXPENSES
UPDATE public.gantt_expenses 
SET receipt_url = REPLACE(REPLACE(receipt_url, 'fioehwoexsrshfnzdalb', 'cjtiikzjqxvsokysqcmd'), 'amfnkkdmzicqzykcpdkk', 'cjtiikzjqxvsokysqcmd')
WHERE receipt_url IS NOT NULL;

-- 7. GANTT BACKGROUND IMAGES
UPDATE public.gantt_client_bg_images 
SET image_url = REPLACE(REPLACE(image_url, 'fioehwoexsrshfnzdalb', 'cjtiikzjqxvsokysqcmd'), 'amfnkkdmzicqzykcpdkk', 'cjtiikzjqxvsokysqcmd')
WHERE image_url IS NOT NULL;

-- 8. GANTT MOM MEETINGS
UPDATE public.gantt_mom_meetings 
SET link_to_presentation = REPLACE(REPLACE(link_to_presentation, 'fioehwoexsrshfnzdalb', 'cjtiikzjqxvsokysqcmd'), 'amfnkkdmzicqzykcpdkk', 'cjtiikzjqxvsokysqcmd')
WHERE link_to_presentation IS NOT NULL;

-- 9. PROJECTS (In case proposal content has inline images)
UPDATE public.projects 
SET proposal_content = REPLACE(REPLACE(proposal_content, 'fioehwoexsrshfnzdalb', 'cjtiikzjqxvsokysqcmd'), 'amfnkkdmzicqzykcpdkk', 'cjtiikzjqxvsokysqcmd')
WHERE proposal_content IS NOT NULL;

-- ============================================================================
-- JSONB COLUMNS (Arrays of URLs or objects containing URLs)
-- We cast to TEXT, perform the string replacement, and cast safely back to JSONB
-- ============================================================================

-- 10. FUND REQUESTS (Attachments)
UPDATE public.fund_requests 
SET attachments = REPLACE(REPLACE(attachments::text, 'fioehwoexsrshfnzdalb', 'cjtiikzjqxvsokysqcmd'), 'amfnkkdmzicqzykcpdkk', 'cjtiikzjqxvsokysqcmd')::jsonb
WHERE attachments IS NOT NULL;

-- 11. KPI REPORTS (Evidence files & Metrics data)
UPDATE public.kpi_reports 
SET evidence_files = REPLACE(REPLACE(evidence_files::text, 'fioehwoexsrshfnzdalb', 'cjtiikzjqxvsokysqcmd'), 'amfnkkdmzicqzykcpdkk', 'cjtiikzjqxvsokysqcmd')::jsonb
WHERE evidence_files IS NOT NULL;

UPDATE public.kpi_reports 
SET metrics_data = REPLACE(REPLACE(metrics_data::text, 'fioehwoexsrshfnzdalb', 'cjtiikzjqxvsokysqcmd'), 'amfnkkdmzicqzykcpdkk', 'cjtiikzjqxvsokysqcmd')::jsonb
WHERE metrics_data IS NOT NULL;

-- 12. PROJECT CLOSURE (Closure documents)
UPDATE public.project_closure 
SET closure_documents = REPLACE(REPLACE(closure_documents::text, 'fioehwoexsrshfnzdalb', 'cjtiikzjqxvsokysqcmd'), 'amfnkkdmzicqzykcpdkk', 'cjtiikzjqxvsokysqcmd')::jsonb
WHERE closure_documents IS NOT NULL;

COMMIT;
