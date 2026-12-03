-- ============================================================================
-- Fix Companies RLS Policies
-- ============================================================================
-- This script fixes RLS policies for the companies table to allow users
-- to create new companies and update their own companies
-- ============================================================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own company" ON companies;
DROP POLICY IF EXISTS "Users can insert their own company" ON companies;
DROP POLICY IF EXISTS "Users can update their own company" ON companies;

-- Enable RLS on companies table if not already enabled
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;

-- Policy 1: Users can view companies they are linked to via company_users
CREATE POLICY "Users can view their own company"
    ON companies FOR SELECT
    USING (
        id IN (
            SELECT company_id 
            FROM company_users 
            WHERE user_id = auth.uid()
        )
    );

-- Policy 2: Users can insert new companies (needed for first-time company creation)
-- This allows any authenticated user to create a company
-- The company_users link will be created immediately after, which will allow SELECT/UPDATE
-- Using WITH CHECK (true) allows any authenticated user to insert
CREATE POLICY "Users can insert their own company"
    ON companies FOR INSERT
    WITH CHECK (true); -- Allow any authenticated user to create a company

-- Policy 3: Users can update companies they are linked to via company_users
CREATE POLICY "Users can update their own company"
    ON companies FOR UPDATE
    USING (
        id IN (
            SELECT company_id 
            FROM company_users 
            WHERE user_id = auth.uid()
        )
    );

-- ============================================================================
-- Verification
-- ============================================================================
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies
WHERE tablename = 'companies'
ORDER BY policyname;

