-- ============================================================================
-- Allow Companies to Update Notes Field for NGO Documents
-- ============================================================================
-- This script adds an RLS policy to allow company users to update the 
-- notes field (for feedback) on documents uploaded by NGOs linked to their company.
-- ============================================================================

-- Drop existing policy if it exists (for idempotency)
DROP POLICY IF EXISTS "Company users can update notes on linked NGO documents" ON document_uploads;

-- Add new policy: Company users can update notes field for NGO documents
CREATE POLICY "Company users can update notes on linked NGO documents"
    ON document_uploads
    FOR UPDATE
    USING (
        ngo_id IS NOT NULL AND
        ngo_id IN (
            SELECT id FROM ngos 
            WHERE company_id IN (
                SELECT company_id FROM company_users WHERE user_id = auth.uid()
            )
        )
    )
    WITH CHECK (
        ngo_id IS NOT NULL AND
        ngo_id IN (
            SELECT id FROM ngos 
            WHERE company_id IN (
                SELECT company_id FROM company_users WHERE user_id = auth.uid()
            )
        )
    );

-- ============================================================================
-- Verification
-- ============================================================================
DO $$
BEGIN
    RAISE NOTICE '============================================================================';
    RAISE NOTICE '✅ RLS Policy Added Successfully!';
    RAISE NOTICE '============================================================================';
    RAISE NOTICE '';
    RAISE NOTICE 'Company users can now update the notes field on documents uploaded by NGOs';
    RAISE NOTICE 'linked to their company. This allows them to provide feedback/request changes.';
    RAISE NOTICE '';
    RAISE NOTICE 'Policy: "Company users can update notes on linked NGO documents"';
    RAISE NOTICE '============================================================================';
END $$;

