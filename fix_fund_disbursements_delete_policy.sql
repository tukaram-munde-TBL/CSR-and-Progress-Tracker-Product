-- ============================================================================
-- Fix RLS policies for fund_disbursements table (Update & Delete)
-- ============================================================================
-- This script adds missing UPDATE and DELETE policies for the companies
-- to allow them to manage direct expenditure records.
-- ============================================================================

-- First, ensure the helper function exist (from fix_fund_disbursements_rls.sql)
-- CREATE OR REPLACE FUNCTION get_user_company_id() ... already exists

-- Drop existing policies if they were accidentally created with different names
DROP POLICY IF EXISTS "Companies can update fund disbursements" ON fund_disbursements;
DROP POLICY IF EXISTS "Companies can delete fund disbursements" ON fund_disbursements;

-- Companies can update fund disbursements for their projects
CREATE POLICY "Companies can update fund disbursements"
    ON fund_disbursements FOR UPDATE
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    )
    WITH CHECK (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- Companies can delete fund disbursements for their projects
CREATE POLICY "Companies can delete fund disbursements"
    ON fund_disbursements FOR DELETE
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- Verify the result
SELECT 
    policyname,
    cmd,
    qual
FROM pg_policies
WHERE tablename = 'fund_disbursements'
ORDER BY cmd, policyname;

SELECT 'Fund disbursements Update/Delete RLS policies added! ✅' AS status;
