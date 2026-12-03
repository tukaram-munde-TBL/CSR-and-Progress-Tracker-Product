-- ============================================================================
-- Fix: Allow Companies to View NGO-Uploaded Documents
-- ============================================================================
-- This script adds an RLS policy to allow company users to view documents
-- uploaded by NGOs that are linked to their company.
-- ============================================================================

-- Drop existing policy if it exists (for idempotency)
DROP POLICY IF EXISTS "Company users can view their linked NGO documents" ON document_uploads;

-- Add new policy: Company users can view documents uploaded by NGOs linked to their company
CREATE POLICY "Company users can view their linked NGO documents"
    ON document_uploads
    FOR SELECT
    USING (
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
    RAISE NOTICE 'Company users can now view documents uploaded by NGOs linked to their company.';
    RAISE NOTICE '';
    RAISE NOTICE 'Policy: "Company users can view their linked NGO documents"';
    RAISE NOTICE '============================================================================';
END $$;

