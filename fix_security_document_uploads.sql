-- ============================================================================
-- Security Fix: Secure Document Uploads Deletions
-- ============================================================================
-- This script replaces the overly permissive DELETE policy on document_uploads
-- ensuring cross-tenant data preservation.
-- Run this in your Supabase SQL Editor.
-- ============================================================================

DROP POLICY
IF EXISTS "Allow authenticated users to delete uploads" ON document_uploads;

CREATE POLICY "Allow users to delete their own uploads or company documents"
  ON document_uploads
  FOR
DELETE
  USING (
    uploaded_by
= auth.uid
()
    OR
    EXISTS
(
        SELECT 1
FROM company_users
WHERE company_users.user_id = auth.uid()
    AND document_uploads.company_id = company_users.company_id
    )
OR
    EXISTS
(
        SELECT 1
FROM ngo_users
WHERE ngo_users.user_id = auth.uid()
    AND document_uploads.ngo_id = ngo_users.ngo_id
    )
);

-- Keep the SELECT policy intact if you still need it open, or similarly restrict it.
