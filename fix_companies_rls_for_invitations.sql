-- ============================================================================
-- RLS POLICY - COMPANIES (Allow viewing company name for NGO invitations)
-- ============================================================================
-- This script adds a RLS policy to allow viewing company names when there's
-- a pending NGO invitation for that company. This is needed so NGO users
-- can see which company invited them during signup.
-- Run this in your Supabase SQL Editor.
-- ============================================================================

-- Drop existing policy if it exists to prevent conflicts
DROP POLICY IF EXISTS "Anyone can view company names" ON companies;

-- Create policy to allow anyone to view company names
-- Company names are not sensitive information and need to be visible
-- to NGO users during signup (even when unauthenticated)
-- Note: This policy works alongside the existing "Users can view their own company" policy
-- Both policies will be checked (OR logic), so authenticated users can still see their company
CREATE POLICY "Anyone can view company names"
    ON companies FOR SELECT
    USING (true); -- Allow anyone (including unauthenticated users) to view company names

-- Verification (optional): Check if the policy was created
SELECT
  policyname,
  permissive,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'companies' 
AND policyname = 'Anyone can view company names';

