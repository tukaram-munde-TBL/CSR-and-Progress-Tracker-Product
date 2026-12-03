-- ============================================================================
-- Fix RLS recursion between projects and project_ngos
-- ============================================================================

-- Helper function to check if a project belongs to the authenticated company
CREATE OR REPLACE FUNCTION project_belongs_to_user_company(project_uuid UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1
        FROM projects
        WHERE id = project_uuid
          AND company_id = get_user_company_id()
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Helper function to check if a project is assigned to the authenticated NGO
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

-- ============================================================================
-- Update PROJECTS policies
-- ============================================================================

DROP POLICY IF EXISTS "NGOs can view assigned projects" ON projects;

CREATE POLICY "NGOs can view assigned projects"
    ON projects FOR SELECT
    USING (project_assigned_to_user_ngo(id));

-- ============================================================================
-- Update PROJECT_NGOS policies
-- ============================================================================

DROP POLICY IF EXISTS "Companies can view project-NGO assignments" ON project_ngos;
DROP POLICY IF EXISTS "Companies can create project-NGO assignments" ON project_ngos;

CREATE POLICY "Companies can view project-NGO assignments"
    ON project_ngos FOR SELECT
    USING (project_belongs_to_user_company(project_id));

CREATE POLICY "Companies can create project-NGO assignments"
    ON project_ngos FOR INSERT
    WITH CHECK (project_belongs_to_user_company(project_id));

-- ============================================================================
-- (Optional) Re-run to verify policies are in place
-- ============================================================================

SELECT 'Project RLS policies updated successfully! ✅' AS status;

