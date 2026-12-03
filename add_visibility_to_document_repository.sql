-- ============================================================================
-- Add Visibility Management to Existing document_repository Table
-- ============================================================================
-- This script adds a JSONB column to store which NGOs can see each document
-- This avoids creating a new table while still allowing per-NGO visibility control
-- ============================================================================

-- Add JSONB column to store visible NGO IDs
-- Format: {"visible_ngo_ids": ["ngo_id_1", "ngo_id_2", ...]}
-- If null or empty array, document is visible to all NGOs (backward compatible)
ALTER TABLE document_repository 
ADD COLUMN IF NOT EXISTS visible_ngo_ids JSONB DEFAULT NULL;

-- Create index for faster queries on the JSONB column
CREATE INDEX IF NOT EXISTS idx_document_repository_visible_ngo_ids 
ON document_repository USING GIN (visible_ngo_ids);

-- Add comment for documentation
COMMENT ON COLUMN document_repository.visible_ngo_ids IS 
'JSONB array of NGO IDs that can view this document. If NULL or empty, visible to all NGOs linked to the company.';

-- ============================================================================
-- Allow Companies to Create Custom Documents
-- ============================================================================
-- Update RLS policies to allow companies to insert/update their own documents
-- in document_repository (for custom documents with step_number >= 100)

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Companies can create custom documents" ON document_repository;
DROP POLICY IF EXISTS "Companies can update custom documents" ON document_repository;

-- Allow companies to create custom documents (step_number >= 100)
CREATE POLICY "Companies can create custom documents"
    ON document_repository
    FOR INSERT
    WITH CHECK (
        role = 'company' AND
        step_number >= 100 AND
        EXISTS (
            SELECT 1 FROM company_users 
            WHERE company_users.user_id = auth.uid()
        )
    );

-- Allow companies to update their custom documents
CREATE POLICY "Companies can update custom documents"
    ON document_repository
    FOR UPDATE
    USING (
        role = 'company' AND
        step_number >= 100 AND
        EXISTS (
            SELECT 1 FROM company_users 
            WHERE company_users.user_id = auth.uid()
        )
    )
    WITH CHECK (
        role = 'company' AND
        step_number >= 100 AND
        EXISTS (
            SELECT 1 FROM company_users 
            WHERE company_users.user_id = auth.uid()
        )
    );

-- ============================================================================
-- Verification
-- ============================================================================
DO $$
BEGIN
    RAISE NOTICE '============================================================================';
    RAISE NOTICE '✅ Document Visibility Management Added to document_repository!';
    RAISE NOTICE '============================================================================';
    RAISE NOTICE '';
    RAISE NOTICE '✅ Added: visible_ngo_ids JSONB column to document_repository';
    RAISE NOTICE '✅ Added: GIN index for fast JSONB queries';
    RAISE NOTICE '✅ Added: RLS policies for companies to create custom documents';
    RAISE NOTICE '';
    RAISE NOTICE 'Companies can now:';
    RAISE NOTICE '  1. Create custom documents (step_number >= 100)';
    RAISE NOTICE '  2. Control which NGOs can see which documents via visible_ngo_ids';
    RAISE NOTICE '  3. If visible_ngo_ids is NULL or empty, visible to all NGOs';
    RAISE NOTICE '============================================================================';
END $$;

