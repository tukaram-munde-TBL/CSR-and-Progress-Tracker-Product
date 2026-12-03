-- ============================================================================
-- Fix Metric Deletion RLS Policy
-- ============================================================================
-- This ensures NGOs can delete metrics from project_metrics_progress
-- ============================================================================

-- First, ensure the helper function exists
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

-- Ensure get_user_ngo_id() exists
CREATE OR REPLACE FUNCTION get_user_ngo_id()
RETURNS UUID AS $$
BEGIN
    RETURN (SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid() LIMIT 1);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Now drop and recreate the DELETE policy for project_metrics_progress
DROP POLICY IF EXISTS "NGOs can delete their metrics progress" ON project_metrics_progress;

CREATE POLICY "NGOs can delete their metrics progress"
    ON project_metrics_progress FOR DELETE
    USING (project_assigned_to_user_ngo(project_id));

-- Verify the policy was created
SELECT 
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual
FROM pg_policies
WHERE tablename = 'project_metrics_progress'
  AND policyname = 'NGOs can delete their metrics progress';

-- List all policies on project_metrics_progress for verification
SELECT 
    policyname,
    cmd,
    qual
FROM pg_policies
WHERE tablename = 'project_metrics_progress'
ORDER BY cmd;

-- Verify helper functions exist
SELECT 
    routine_name,
    routine_type
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_name IN ('project_assigned_to_user_ngo', 'get_user_ngo_id');

SELECT 'Metric deletion RLS policy fixed! ✅' AS status;

