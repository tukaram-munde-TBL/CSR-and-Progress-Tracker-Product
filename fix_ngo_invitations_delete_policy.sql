-- ============================================================================
-- Fix NGO invitation delete policy
-- ============================================================================
-- This script lets company users delete their own ngo_invitations records.
-- Run in Supabase SQL editor.
-- ============================================================================

DROP POLICY IF EXISTS "Companies can delete their NGO invitations" ON ngo_invitations;

CREATE POLICY "Companies can delete their NGO invitations"
    ON ngo_invitations FOR DELETE
    USING (company_id = get_user_company_id());

