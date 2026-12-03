-- ============================================================================
-- CRITICAL HOTFIX: Privilege Escalation in company_users & ngo_users (FIXED)
-- ============================================================================
-- This script secures the company_users and ngo_users tables by preventing
-- unauthorized users from linking themselves to existing companies or NGOs.
-- ============================================================================

-- 1. FIX COMPANY_USERS POLICIES
ALTER TABLE company_users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own company link" ON company_users;
DROP POLICY IF EXISTS "Users can insert their own company link" ON company_users;
DROP POLICY IF EXISTS "Secure company linking" ON company_users;

-- View policy
CREATE POLICY "Users can view their own company link"
    ON company_users FOR SELECT
    USING (auth.uid() = user_id);

-- Insert policy: Only allow linking if no one else is linked
CREATE POLICY "Secure company linking"
    ON company_users FOR INSERT
    WITH CHECK (
        auth.uid() = user_id
        AND NOT EXISTS (
            SELECT 1 FROM company_users cu 
            WHERE cu.company_id = company_users.company_id
        )
    );

-- 2. FIX NGO_USERS POLICIES
ALTER TABLE ngo_users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own NGO link" ON ngo_users;
DROP POLICY IF EXISTS "Secure NGO linking via invitations" ON ngo_users;

CREATE POLICY "Users can view their own NGO link"
    ON ngo_users FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Secure NGO linking via invitations"
    ON ngo_users FOR INSERT
    WITH CHECK (
        auth.uid() = user_id
        AND EXISTS (
            SELECT 1 FROM ngo_invitations i
            WHERE i.supabase_user_id = auth.uid()
            AND i.status = 'pending'
        )
    );

-- 3. FIX NGOS POLICIES
ALTER TABLE ngos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can insert their NGO if invited" ON ngos;

CREATE POLICY "Users can insert their NGO if invited"
    ON ngos FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM ngo_invitations i
            WHERE i.id = invitation_id
            AND (
                i.supabase_user_id = auth.uid()
                OR 
                i.ngo_email = auth.jwt()->>'email'
            )
        )
    );

SELECT 'Critical RLS patches applied! ✅' as status;
