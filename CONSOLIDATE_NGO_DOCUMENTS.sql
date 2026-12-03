-- ============================================================================
-- CONSOLIDATE NGO_DOCUMENTS INTO DOCUMENT_UPLOADS
-- ============================================================================
-- Merge ngo_documents (onboarding docs) into document_uploads
-- ============================================================================

-- Step 1: Add expiry_date field to document_uploads
ALTER TABLE document_uploads 
ADD COLUMN IF NOT EXISTS expiry_date DATE;

-- Step 2: Create document_repository entries for NGO onboarding documents if they don't exist
-- These should already exist, but we'll ensure they do
INSERT INTO document_repository (category, role, step_number, document_name, action_type, description, data_fields, responsibility, display_order, is_active, visible_to_company, visible_to_ngo, can_ngo_upload)
VALUES
    ('compliance', 'ngo', 2, 'CSR-1 Certificate', 'Upload', 'Mandatory for CSR eligibility', '["CSR-1 Certificate PDF"]'::jsonb, 'NGO Admin', 2, true, true, true, true),
    ('compliance', 'ngo', 3, '12A Registration', 'Upload', 'Tax exemption registration', '["12A Certificate PDF"]'::jsonb, 'NGO Admin', 3, true, true, true, true),
    ('compliance', 'ngo', 4, '80G Certificate', 'Upload', 'Tax exemption certificate', '["80G Certificate PDF"]'::jsonb, 'NGO Admin', 4, true, true, true, true),
    ('compliance', 'ngo', 5, 'FCRA Certificate', 'Upload', 'Foreign contribution registration', '["FCRA Certificate PDF"]'::jsonb, 'NGO Admin', 5, true, true, true, true)
ON CONFLICT (category, role, step_number) DO NOTHING;

-- Step 3: Get the document_repository IDs for NGO onboarding documents
-- We'll need these for the migration

-- Step 4: Migrate data from ngo_documents to document_uploads
DO $$
DECLARE
    doc_repo_id UUID;
    doc_type_map TEXT;
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'ngo_documents') THEN
        -- Map document types to document_repository entries
        FOR doc_type_map IN SELECT DISTINCT document_type FROM ngo_documents
        LOOP
            -- Get the document_repository_id for this document type
            SELECT id INTO doc_repo_id
            FROM document_repository
            WHERE role = 'ngo' 
            AND category = 'compliance'
            AND (
                (doc_type_map = 'csr1' AND document_name ILIKE '%CSR-1%')
                OR (doc_type_map = '12a' AND document_name ILIKE '%12A%')
                OR (doc_type_map = '80g' AND document_name ILIKE '%80G%')
                OR (doc_type_map = 'fcra' AND document_name ILIKE '%FCRA%')
            )
            LIMIT 1;
            
            -- If we found a matching document_repository entry, migrate the data
            IF doc_repo_id IS NOT NULL THEN
                INSERT INTO document_uploads (
                    document_repository_id,
                    ngo_id,
                    file_url,
                    file_name,
                    uploaded_at,
                    status,
                    is_verified,
                    verified_at,
                    verified_by,
                    expiry_date
                )
                SELECT 
                    doc_repo_id,
                    nd.ngo_id,
                    nd.file_url,
                    nd.file_name,
                    COALESCE(nd.created_at, NOW()),
                    CASE WHEN nd.is_verified THEN 'active' ELSE 'active' END,
                    nd.is_verified,
                    nd.verified_at,
                    nd.verified_by,
                    nd.expiry_date
                FROM ngo_documents nd
                WHERE nd.document_type = doc_type_map
                AND NOT EXISTS (
                    SELECT 1 FROM document_uploads du
                    WHERE du.ngo_id = nd.ngo_id
                    AND du.document_repository_id = doc_repo_id
                    AND du.file_name = nd.file_name
                );
            END IF;
        END LOOP;
    END IF;
END $$;

-- Step 5: Drop ngo_documents table (after verifying migration)
-- Uncomment this after verifying the data migration worked correctly
-- DROP TABLE IF EXISTS ngo_documents CASCADE;

-- Note: Keep this commented until you verify the migration worked correctly
-- Then uncomment and run again to drop the old table

