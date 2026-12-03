-- ============================================================================
-- Fix Profiles RLS Policies
-- ============================================================================
-- This script adds RLS policies for the profiles table so users can create
-- and manage their own profiles
-- ============================================================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own profile" ON profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON profiles;

-- Create policies for profiles table
CREATE POLICY "Users can view their own profile"
    ON profiles FOR SELECT
    USING (auth.uid() = id);

CREATE POLICY "Users can insert their own profile"
    ON profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
    ON profiles FOR UPDATE
    USING (auth.uid() = id);

-- Also ensure company_users and ngo_users have proper policies
DROP POLICY IF EXISTS "Users can view their own company link" ON company_users;
DROP POLICY IF EXISTS "Users can insert their own company link" ON company_users;

CREATE POLICY "Users can view their own company link"
    ON company_users FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own company link"
    ON company_users FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view their own NGO link" ON ngo_users;
DROP POLICY IF EXISTS "Users can insert their own NGO link" ON ngo_users;

CREATE POLICY "Users can view their own NGO link"
    ON ngo_users FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own NGO link"
    ON ngo_users FOR INSERT
    WITH CHECK (auth.uid() = user_id);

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
WHERE tablename IN ('profiles', 'company_users', 'ngo_users')
ORDER BY tablename, policyname;

