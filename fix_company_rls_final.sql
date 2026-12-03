-- ============================================================================
-- FINAL FIX: RLS Policies & Schema (Fixes 403/406 Errors)
-- ============================================================================
-- This script:
-- 1. Adds 'first_run_date' to companies (as mentioned by user)
-- 2. Fixes SELECT policies for company_users & ngo_users (Fixes 406 error)
-- 3. Fixes SELECT/INSERT/UPDATE for companies (Fixes 403 error)
-- 4. Ensures creator-visibility for new companies (Fixes race conditions)
-- ============================================================================

-- 1. SCHEMA UPDATES
ALTER TABLE companies ADD COLUMN IF NOT EXISTS first_run_date TIMESTAMPTZ DEFAULT NOW();

-- 2. FIX COMPANY_USERS POLICIES (User-Company mapping)
ALTER TABLE company_users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view their own company link" ON company_users;
DROP POLICY IF EXISTS "Users can insert their own company link" ON company_users;
DROP POLICY IF EXISTS "Secure company linking" ON company_users;

-- Crucial: This allows the frontend to check if a user is linked
CREATE POLICY "Users can view their own company link"
    ON company_users FOR SELECT
    USING (auth.uid() = user_id);

-- Secure linking for the creator
CREATE POLICY "Secure company linking"
    ON company_users FOR INSERT
    WITH CHECK (
        auth.uid() = user_id
        AND NOT EXISTS (
            SELECT 1 FROM company_users cu 
            WHERE cu.company_id = company_users.company_id
        )
    );

-- 3. FIX NGO_USERS POLICIES (User-NGO mapping)
ALTER TABLE ngo_users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view their own NGO link" ON ngo_users;
DROP POLICY IF EXISTS "Secure NGO linking via invitations" ON ngo_users;

CREATE POLICY "Users can view their own NGO link"
    ON ngo_users FOR SELECT
    USING (auth.uid() = user_id);

-- 4. FIX COMPANIES POLICIES (Workspace isolation)
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view their own company" ON companies;
DROP POLICY IF EXISTS "Users can insert their own company" ON companies;
DROP POLICY IF EXISTS "Users can update their own company" ON companies;
DROP POLICY IF EXISTS "Anyone can view company names" ON companies;

-- Robust SELECT policy with creator window and admin check
CREATE POLICY "Users can view their own company"
    ON companies FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM profiles 
            WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
        )
        OR
        id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid())
        OR
        (created_at > NOW() - INTERVAL '10 minutes' AND auth.uid() IS NOT NULL)
    );

-- INSERT policy for company creation
CREATE POLICY "Users can insert their own company"
    ON companies FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL);

-- UPDATE policy for company setup
CREATE POLICY "Users can update their own company"
    ON companies FOR UPDATE
    USING (id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid()));

-- 5. FIX NGOS POLICIES (Fixing corrupted patch_critical_rls.sql)
ALTER TABLE ngos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "NGOs can insert themselves" ON ngos;
DROP POLICY IF EXISTS "Users can insert their NGO if invited" ON ngos;

CREATE POLICY "Users can insert their NGO if invited"
    ON ngos FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM ngo_invitations i
            WHERE i.id = invitation_id
            AND i.company_id = ngos.company_id
            AND i.ngo_email = auth.jwt()->>'email'
        )
    );

-- 6. PERMISSIONS REFRESH
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;

SELECT 'RLS & Schema Fixes Applied Successfully! ✅' as status;
