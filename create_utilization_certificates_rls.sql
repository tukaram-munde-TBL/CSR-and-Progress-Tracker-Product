-- ============================================================================
-- CREATE RLS POLICIES FOR UTILIZATION_CERTIFICATES TABLE
-- ============================================================================
-- This script creates Row Level Security policies for the utilization_certificates table
-- Run this in your Supabase SQL Editor
-- ============================================================================

-- Enable RLS (if not already enabled)
ALTER TABLE utilization_certificates ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (to avoid conflicts)
DROP POLICY IF EXISTS "NGOs can insert their own UC submissions" ON utilization_certificates;
DROP POLICY IF EXISTS "NGOs can view their own UC submissions" ON utilization_certificates;
DROP POLICY IF EXISTS "Companies can view UC for their projects" ON utilization_certificates;
DROP POLICY IF EXISTS "Companies can update UC for their projects" ON utilization_certificates;
DROP POLICY IF EXISTS "NGOs can update their own UC submissions" ON utilization_certificates;

-- RLS Policies
-- NGOs can insert their own UC submissions
CREATE POLICY "NGOs can insert their own UC submissions"
ON utilization_certificates FOR INSERT
TO authenticated
WITH CHECK (
    ngo_id IN (SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid())
);

-- NGOs can view their own UC submissions
CREATE POLICY "NGOs can view their own UC submissions"
ON utilization_certificates FOR SELECT
TO authenticated
USING (
    ngo_id IN (SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid())
    OR
    project_id IN (
        SELECT p.id FROM projects p
        JOIN company_users cu ON cu.company_id = p.company_id
        WHERE cu.user_id = auth.uid()
    )
);

-- Companies can view UC submissions for their projects
CREATE POLICY "Companies can view UC for their projects"
ON utilization_certificates FOR SELECT
TO authenticated
USING (
    project_id IN (
        SELECT p.id FROM projects p
        JOIN company_users cu ON cu.company_id = p.company_id
        WHERE cu.user_id = auth.uid()
    )
);

-- Companies can update/approve/reject UC submissions for their projects
CREATE POLICY "Companies can update UC for their projects"
ON utilization_certificates FOR UPDATE
TO authenticated
USING (
    project_id IN (
        SELECT p.id FROM projects p
        JOIN company_users cu ON cu.company_id = p.company_id
        WHERE cu.user_id = auth.uid()
    )
)
WITH CHECK (
    project_id IN (
        SELECT p.id FROM projects p
        JOIN company_users cu ON cu.company_id = p.company_id
        WHERE cu.user_id = auth.uid()
    )
);

-- NGOs can update their own UC submissions (before approval)
CREATE POLICY "NGOs can update their own UC submissions"
ON utilization_certificates FOR UPDATE
TO authenticated
USING (
    ngo_id IN (SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid())
    AND status = 'pending'
)
WITH CHECK (
    ngo_id IN (SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid())
    AND status = 'pending'
);

