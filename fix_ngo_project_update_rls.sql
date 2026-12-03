-- ============================================================================
-- Fix RLS Policies for NGOs to Update Projects
-- ============================================================================
-- This script adds the missing UPDATE policy for NGOs to update projects
-- assigned to them via the project_ngos junction table.

-- Enable RLS if not already enabled
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

-- Drop existing policy if it exists
DROP POLICY IF EXISTS "NGOs can update assigned projects" ON projects;

-- Create policy for NGOs to update projects assigned to them
-- Use the helper function to avoid RLS recursion
CREATE POLICY "NGOs can update assigned projects"
    ON projects FOR UPDATE
    USING (project_assigned_to_user_ngo(id))
    WITH CHECK (project_assigned_to_user_ngo(id));

-- Verify the policy was created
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
WHERE tablename = 'projects' 
ORDER BY policyname;

