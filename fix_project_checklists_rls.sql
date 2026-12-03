-- ============================================================================
-- Fix RLS policies for project_checklists table
-- ============================================================================
-- This ensures companies can view, create, and update checklist items
-- ============================================================================

-- Ensure helper functions exist
CREATE OR REPLACE FUNCTION get_user_company_id()
RETURNS UUID AS $$
BEGIN
    RETURN (SELECT company_id FROM company_users WHERE user_id = auth.uid() LIMIT 1);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Companies can view their project checklists" ON project_checklists;
DROP POLICY IF EXISTS "Companies can create checklist items" ON project_checklists;
DROP POLICY IF EXISTS "Companies can update checklist items" ON project_checklists;

-- Companies can view checklist items for their projects
CREATE POLICY "Companies can view their project checklists"
    ON project_checklists FOR SELECT
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- Companies can create checklist items for their projects
CREATE POLICY "Companies can create checklist items"
    ON project_checklists FOR INSERT
    WITH CHECK (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- Companies can update checklist items for their projects
CREATE POLICY "Companies can update checklist items"
    ON project_checklists FOR UPDATE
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

-- Verify policies were created
SELECT 
    policyname,
    cmd,
    qual
FROM pg_policies
WHERE tablename = 'project_checklists'
ORDER BY cmd, policyname;

SELECT 'Project checklists RLS policies fixed! ✅' AS status;

