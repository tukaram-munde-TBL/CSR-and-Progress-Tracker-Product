-- ============================================================================
-- Fix RLS Policies for NGOs Table to Allow Signup
-- ============================================================================
-- This script adds an INSERT policy to allow NGO users to create their
-- NGO record during signup when they have a pending invitation.
-- Run this in your Supabase SQL Editor.
-- ============================================================================

-- Drop existing INSERT policy if it exists
DROP POLICY IF EXISTS "NGOs can create their own record" ON ngos;
DROP POLICY IF EXISTS "Allow NGO creation during signup" ON ngos;

-- Create policy to allow NGO users to insert their own NGO record
-- This is needed during signup when the user has a pending invitation
CREATE POLICY "NGOs can create their own record"
    ON ngos FOR INSERT
    WITH CHECK (
        -- Allow if user has a pending invitation for this NGO
        invitation_id IN (
            SELECT id 
            FROM ngo_invitations 
            WHERE ngo_email = (SELECT email FROM auth.users WHERE id = auth.uid())
              AND status = 'pending'
        )
        OR
        -- Allow if user is already linked to this NGO (for updates/retries)
        id IN (
            SELECT ngo_id 
            FROM ngo_users 
            WHERE user_id = auth.uid()
        )
    );

-- Alternative simpler policy: Allow if invitation exists and matches user email
-- This is more permissive but necessary for signup flow
CREATE POLICY "Allow NGO creation during signup"
    ON ngos FOR INSERT
    WITH CHECK (
        -- Check if there's a pending invitation with matching email
        EXISTS (
            SELECT 1 
            FROM ngo_invitations 
            WHERE ngo_invitations.id = ngos.invitation_id
              AND LOWER(TRIM(ngo_invitations.ngo_email)) = LOWER(TRIM((SELECT email FROM auth.users WHERE id = auth.uid())))
              AND ngo_invitations.status = 'pending'
        )
        OR
        -- Allow if user is already linked (for retries)
        EXISTS (
            SELECT 1 
            FROM ngo_users 
            WHERE ngo_users.ngo_id = ngos.id
              AND ngo_users.user_id = auth.uid()
        )
    );

-- ============================================================================
-- Verification
-- ============================================================================
SELECT
  policyname,
  permissive,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'ngos'
ORDER BY policyname;

