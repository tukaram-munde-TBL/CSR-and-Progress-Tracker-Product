-- ============================================================================
-- Fix RLS policies for fund_requests table (Update & Delete)
-- ============================================================================
-- This script ensures NGOs can edit/delete their requests in 'clarification_requested' status
-- and ensures Companies can approve/reject/clarify requests.
-- ============================================================================

-- First, drop existing policies to ensure clean state
DROP POLICY IF EXISTS "NGOs can update their fund requests" ON fund_requests;
DROP POLICY IF EXISTS "NGOs can delete their fund requests" ON fund_requests;
DROP POLICY IF EXISTS "Companies can update fund requests" ON fund_requests;

-- NGOs can update their own fund requests if pending or clarification requested
CREATE POLICY "NGOs can update their fund requests"
    ON fund_requests FOR UPDATE
    USING (
        ngo_id = get_user_ngo_id() 
        AND (status = 'pending' OR status = 'clarification_requested')
    )
    WITH CHECK (
        ngo_id = get_user_ngo_id() 
        AND (status = 'pending' OR status = 'clarification_requested')
    );

-- NGOs can delete their own fund requests if pending or clarification requested
CREATE POLICY "NGOs can delete their fund requests"
    ON fund_requests FOR DELETE
    USING (
        ngo_id = get_user_ngo_id() 
        AND (status = 'pending' OR status = 'clarification_requested')
    );

-- Ensure Companies can update fund requests (needed for Approval/Rejection/Clarification)
CREATE POLICY "Companies can update fund requests"
    ON fund_requests FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM projects 
            WHERE projects.id = fund_requests.project_id 
            AND projects.company_id = get_user_company_id()
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM projects 
            WHERE projects.id = fund_requests.project_id 
            AND projects.company_id = get_user_company_id()
        )
    );

SELECT 'Fund requests RLS policies fully fixed! ✅' AS status;
