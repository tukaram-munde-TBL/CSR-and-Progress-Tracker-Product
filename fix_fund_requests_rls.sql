-- ============================================================================
-- Fix RLS policies for fund_requests table
-- ============================================================================
-- This ensures NGOs can create fund requests for their assigned projects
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

CREATE OR REPLACE FUNCTION project_assigned_to_user_ngo(project_uuid UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1
        FROM project_ngos
        WHERE project_id = project_uuid
          AND ngo_id = get_user_ngo_id()
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Companies can view fund requests" ON fund_requests;
DROP POLICY IF EXISTS "NGOs can view their fund requests" ON fund_requests;
DROP POLICY IF EXISTS "NGOs can create fund requests" ON fund_requests;
DROP POLICY IF EXISTS "NGOs can update their fund requests" ON fund_requests;

-- Companies can view fund requests for their projects
CREATE POLICY "Companies can view fund requests"
    ON fund_requests FOR SELECT
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- NGOs can view their own fund requests
CREATE POLICY "NGOs can view their fund requests"
    ON fund_requests FOR SELECT
    USING (ngo_id = get_user_ngo_id());

-- NGOs can create fund requests for assigned projects
CREATE POLICY "NGOs can create fund requests"
    ON fund_requests FOR INSERT
    WITH CHECK (
        ngo_id = get_user_ngo_id()
        AND project_assigned_to_user_ngo(project_id)
    );

-- NGOs can update their own fund requests (only if pending)
CREATE POLICY "NGOs can update their fund requests"
    ON fund_requests FOR UPDATE
    USING (
        ngo_id = get_user_ngo_id()
        AND status = 'pending'
    );

-- Verify policies were created
SELECT 
    policyname,
    cmd,
    qual
FROM pg_policies
WHERE tablename = 'fund_requests'
ORDER BY cmd, policyname;

SELECT 'Fund requests RLS policies fixed! ✅' AS status;

