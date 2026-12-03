-- ============================================================================
-- RLS POLICIES FOR project_metrics AND project_metrics_progress
-- ============================================================================
-- These tables need RLS policies to allow NGOs to insert/update metrics
-- for projects assigned to them, and companies to view/update metrics
-- for their projects.

-- Enable RLS if not already enabled
ALTER TABLE project_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_metrics_progress ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- PROJECT_METRICS RLS POLICIES
-- ============================================================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Companies can view metrics for their projects" ON project_metrics;
DROP POLICY IF EXISTS "NGOs can view metrics for assigned projects" ON project_metrics;
DROP POLICY IF EXISTS "Companies can insert metrics for their projects" ON project_metrics;
DROP POLICY IF EXISTS "NGOs can insert metrics for assigned projects" ON project_metrics;
DROP POLICY IF EXISTS "Companies can update metrics for their projects" ON project_metrics;
DROP POLICY IF EXISTS "NGOs can update metrics for assigned projects" ON project_metrics;
DROP POLICY IF EXISTS "Companies can delete metrics for their projects" ON project_metrics;
DROP POLICY IF EXISTS "NGOs can delete metrics for assigned projects" ON project_metrics;

-- Companies can view metrics for their projects
CREATE POLICY "Companies can view metrics for their projects"
    ON project_metrics FOR SELECT
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- NGOs can view metrics for projects assigned to them
CREATE POLICY "NGOs can view metrics for assigned projects"
    ON project_metrics FOR SELECT
    USING (
        project_id IN (
            SELECT project_id FROM project_ngos 
            WHERE ngo_id = get_user_ngo_id()
        )
    );

-- Companies can insert metrics for their projects
CREATE POLICY "Companies can insert metrics for their projects"
    ON project_metrics FOR INSERT
    WITH CHECK (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- NGOs can insert metrics for projects assigned to them
CREATE POLICY "NGOs can insert metrics for assigned projects"
    ON project_metrics FOR INSERT
    WITH CHECK (
        project_id IN (
            SELECT project_id FROM project_ngos 
            WHERE ngo_id = get_user_ngo_id()
        )
    );

-- Companies can update metrics for their projects
CREATE POLICY "Companies can update metrics for their projects"
    ON project_metrics FOR UPDATE
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- NGOs can update metrics for projects assigned to them
CREATE POLICY "NGOs can update metrics for assigned projects"
    ON project_metrics FOR UPDATE
    USING (
        project_id IN (
            SELECT project_id FROM project_ngos 
            WHERE ngo_id = get_user_ngo_id()
        )
    );

-- Companies can delete metrics for their projects
CREATE POLICY "Companies can delete metrics for their projects"
    ON project_metrics FOR DELETE
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- NGOs can delete metrics for projects assigned to them
CREATE POLICY "NGOs can delete metrics for assigned projects"
    ON project_metrics FOR DELETE
    USING (
        project_id IN (
            SELECT project_id FROM project_ngos 
            WHERE ngo_id = get_user_ngo_id()
        )
    );

-- ============================================================================
-- PROJECT_METRICS_PROGRESS RLS POLICIES
-- ============================================================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Companies can view progress for their projects" ON project_metrics_progress;
DROP POLICY IF EXISTS "NGOs can view progress for assigned projects" ON project_metrics_progress;
DROP POLICY IF EXISTS "Companies can insert progress for their projects" ON project_metrics_progress;
DROP POLICY IF EXISTS "NGOs can insert progress for assigned projects" ON project_metrics_progress;
DROP POLICY IF EXISTS "Companies can update progress for their projects" ON project_metrics_progress;
DROP POLICY IF EXISTS "NGOs can update progress for assigned projects" ON project_metrics_progress;
DROP POLICY IF EXISTS "Companies can delete progress for their projects" ON project_metrics_progress;
DROP POLICY IF EXISTS "NGOs can delete progress for assigned projects" ON project_metrics_progress;

-- Companies can view progress for their projects
CREATE POLICY "Companies can view progress for their projects"
    ON project_metrics_progress FOR SELECT
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- NGOs can view progress for projects assigned to them
CREATE POLICY "NGOs can view progress for assigned projects"
    ON project_metrics_progress FOR SELECT
    USING (
        project_id IN (
            SELECT project_id FROM project_ngos 
            WHERE ngo_id = get_user_ngo_id()
        )
    );

-- Companies can insert progress for their projects
CREATE POLICY "Companies can insert progress for their projects"
    ON project_metrics_progress FOR INSERT
    WITH CHECK (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- NGOs can insert progress for projects assigned to them
CREATE POLICY "NGOs can insert progress for assigned projects"
    ON project_metrics_progress FOR INSERT
    WITH CHECK (
        project_id IN (
            SELECT project_id FROM project_ngos 
            WHERE ngo_id = get_user_ngo_id()
        )
    );

-- Companies can update progress for their projects
CREATE POLICY "Companies can update progress for their projects"
    ON project_metrics_progress FOR UPDATE
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- NGOs can update progress for projects assigned to them
CREATE POLICY "NGOs can update progress for assigned projects"
    ON project_metrics_progress FOR UPDATE
    USING (
        project_id IN (
            SELECT project_id FROM project_ngos 
            WHERE ngo_id = get_user_ngo_id()
        )
    );

-- Companies can delete progress for their projects
CREATE POLICY "Companies can delete progress for their projects"
    ON project_metrics_progress FOR DELETE
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- NGOs can delete progress for projects assigned to them
CREATE POLICY "NGOs can delete progress for assigned projects"
    ON project_metrics_progress FOR DELETE
    USING (
        project_id IN (
            SELECT project_id FROM project_ngos 
            WHERE ngo_id = get_user_ngo_id()
        )
    );

