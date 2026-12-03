-- ============================================================================
-- Security Fix: Ensure NGO Users can read their own Invitations
-- ============================================================================
-- This script fixes the issue where the "Accept Invite" page cannot find the 
-- invitation because Row-Level Security blocks the newly logged in NGO user
-- from reading the ngo_invitations table.
-- ============================================================================

-- Safely ensure RLS is enabled
ALTER TABLE ngo_invitations ENABLE ROW LEVEL SECURITY;

-- 1. Companies can view invitations they sent
DROP POLICY IF EXISTS "Companies can view NGO invitations" ON ngo_invitations;
CREATE POLICY "Companies can view NGO invitations"
  ON ngo_invitations FOR SELECT
  USING (
    company_id IN (
      SELECT company_id FROM company_users WHERE user_id = auth.uid()
    )
  );

-- 2. Invited users can view their own invitations
DROP POLICY IF EXISTS "Invited users can view their invitations" ON ngo_invitations;
CREATE POLICY "Invited users can view their invitations"
  ON ngo_invitations FOR SELECT
  USING (
    (LOWER(TRIM(ngo_email)) = LOWER(TRIM(auth.email())))
    OR
    (supabase_user_id = auth.uid())
    OR
    (invitation_token = auth.uid()::text)
  );

-- 3. Also allow updating their own invitation (AcceptInvite.tsx updates status)
DROP POLICY IF EXISTS "Invited users can update their invitations" ON ngo_invitations;
CREATE POLICY "Invited users can update their invitations"
  ON ngo_invitations FOR UPDATE
  USING (
    (LOWER(TRIM(ngo_email)) = LOWER(TRIM(auth.email())))
    OR
    (supabase_user_id = auth.uid())
  );
