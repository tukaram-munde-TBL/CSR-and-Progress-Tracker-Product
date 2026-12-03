-- ============================================================================
-- Fix RLS policies for quarterly_progress table to allow Company Users 
-- specifically for Direct Implementation projects or managing NGO reports.
-- ============================================================================

-- Enable RLS if not already enabled
ALTER TABLE quarterly_progress ENABLE ROW LEVEL SECURITY;

-- 1. DROP old policies to avoid conflicts
DROP POLICY IF EXISTS "Companies can view quarterly progress" ON quarterly_progress;
DROP POLICY IF EXISTS "Companies can insert quarterly progress" ON quarterly_progress;
DROP POLICY IF EXISTS "Companies can update quarterly progress" ON quarterly_progress;
DROP POLICY IF EXISTS "Companies can delete quarterly progress" ON quarterly_progress;

-- 2. CREATE SELECT Policy (Company can view everything for their projects)
CREATE POLICY "Companies can view quarterly progress"
    ON quarterly_progress FOR SELECT
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- 3. CREATE INSERT Policy (Company can insert reports for their own projects)
-- This is critical for Direct Implementation projects
CREATE POLICY "Companies can insert quarterly progress"
    ON quarterly_progress FOR INSERT
    WITH CHECK (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- 4. CREATE UPDATE Policy (Company can update reports for their own projects)
CREATE POLICY "Companies can update quarterly progress"
    ON quarterly_progress FOR UPDATE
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

-- 5. CREATE DELETE Policy (Company can delete reports for their own projects)
CREATE POLICY "Companies can delete quarterly progress"
    ON quarterly_progress FOR DELETE
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- Verify policies
SELECT 
    schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check 
FROM pg_policies 
WHERE tablename = 'quarterly_progress';

SELECT 'Quarterly progress company RLS policies updated successfully! ✅' AS status;
