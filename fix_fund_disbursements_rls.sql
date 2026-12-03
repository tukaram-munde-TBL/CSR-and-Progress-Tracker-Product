-- ============================================================================
-- Fix RLS policies for fund_disbursements table
-- ============================================================================
-- This ensures companies can view and create fund disbursements
-- ============================================================================

-- Ensure helper functions exist
CREATE OR REPLACE FUNCTION get_user_company_id()
RETURNS UUID AS $$
BEGIN
    RETURN (SELECT company_id FROM company_users WHERE user_id = auth.uid() LIMIT 1);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION get_user_ngo_id()
RETURNS UUID AS $$
BEGIN
    RETURN (SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid() LIMIT 1);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Companies can view fund disbursements" ON fund_disbursements;
DROP POLICY IF EXISTS "NGOs can view their fund disbursements" ON fund_disbursements;
DROP POLICY IF EXISTS "Companies can create fund disbursements" ON fund_disbursements;

-- Companies can view fund disbursements for their projects
CREATE POLICY "Companies can view fund disbursements"
    ON fund_disbursements FOR SELECT
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- NGOs can view their own fund disbursements
CREATE POLICY "NGOs can view their fund disbursements"
    ON fund_disbursements FOR SELECT
    USING (ngo_id = get_user_ngo_id());

-- Companies can create fund disbursements for their projects
CREATE POLICY "Companies can create fund disbursements"
    ON fund_disbursements FOR INSERT
    WITH CHECK (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- Verify policies were created
SELECT 
    policyname,
    cmd,
    qual
FROM pg_policies
WHERE tablename = 'fund_disbursements'
ORDER BY cmd, policyname;

SELECT 'Fund disbursements RLS policies fixed! ✅' AS status;

