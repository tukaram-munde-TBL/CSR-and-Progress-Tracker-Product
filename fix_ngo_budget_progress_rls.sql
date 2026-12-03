-- ============================================================================
-- Fix RLS policies for NGO Budget, Progress, and Compliance data access
-- ============================================================================
-- This ensures NGOs can view their assigned projects' budget, metrics, and progress data
-- ============================================================================

-- ============================================================================
-- BUDGET_ALLOCATIONS RLS Policies
-- ============================================================================

DROP POLICY IF EXISTS "Companies can view budget allocations" ON budget_allocations;
DROP POLICY IF EXISTS "NGOs can view their project budgets" ON budget_allocations;
DROP POLICY IF EXISTS "Companies can create budget allocations" ON budget_allocations;
DROP POLICY IF EXISTS "Companies can update budget allocations" ON budget_allocations;

-- Companies can view budgets for their projects
CREATE POLICY "Companies can view budget allocations"
    ON budget_allocations FOR SELECT
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- NGOs can view budgets for their assigned projects
CREATE POLICY "NGOs can view their project budgets"
    ON budget_allocations FOR SELECT
    USING (project_assigned_to_user_ngo(project_id));

-- Companies can create/update budgets
CREATE POLICY "Companies can create budget allocations"
    ON budget_allocations FOR INSERT
    WITH CHECK (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

CREATE POLICY "Companies can update budget allocations"
    ON budget_allocations FOR UPDATE
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- ============================================================================
-- PROJECT_EXPENDITURES RLS Policies
-- ============================================================================

DROP POLICY IF EXISTS "Companies can view expenditures" ON project_expenditures;
DROP POLICY IF EXISTS "NGOs can view their project expenditures" ON project_expenditures;
DROP POLICY IF EXISTS "NGOs can create expenditures" ON project_expenditures;
DROP POLICY IF EXISTS "NGOs can update their expenditures" ON project_expenditures;

-- Companies can view expenditures for their projects
CREATE POLICY "Companies can view expenditures"
    ON project_expenditures FOR SELECT
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- NGOs can view/create/update expenditures for their assigned projects
CREATE POLICY "NGOs can view their project expenditures"
    ON project_expenditures FOR SELECT
    USING (project_assigned_to_user_ngo(project_id));

CREATE POLICY "NGOs can create expenditures"
    ON project_expenditures FOR INSERT
    WITH CHECK (project_assigned_to_user_ngo(project_id));

CREATE POLICY "NGOs can update their expenditures"
    ON project_expenditures FOR UPDATE
    USING (project_assigned_to_user_ngo(project_id));

-- ============================================================================
-- PROJECT_METRICS RLS Policies (if this table exists)
-- ============================================================================

-- Check if table exists before creating policies
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'project_metrics') THEN
        DROP POLICY IF EXISTS "Companies can view metrics" ON project_metrics;
        DROP POLICY IF EXISTS "NGOs can view their project metrics" ON project_metrics;
        DROP POLICY IF EXISTS "Companies can create metrics" ON project_metrics;
        DROP POLICY IF EXISTS "NGOs can update their metrics" ON project_metrics;

        CREATE POLICY "Companies can view metrics"
            ON project_metrics FOR SELECT
            USING (
                project_id IN (
                    SELECT id FROM projects WHERE company_id = get_user_company_id()
                )
            );

        CREATE POLICY "NGOs can view their project metrics"
            ON project_metrics FOR SELECT
            USING (project_assigned_to_user_ngo(project_id));

        CREATE POLICY "Companies can create metrics"
            ON project_metrics FOR INSERT
            WITH CHECK (
                project_id IN (
                    SELECT id FROM projects WHERE company_id = get_user_company_id()
                )
            );

        CREATE POLICY "NGOs can update their metrics"
            ON project_metrics FOR UPDATE
            USING (project_assigned_to_user_ngo(project_id));
    END IF;
END $$;

-- ============================================================================
-- PROJECT_METRICS_PROGRESS RLS Policies
-- ============================================================================

DROP POLICY IF EXISTS "Companies can view metrics progress" ON project_metrics_progress;
DROP POLICY IF EXISTS "NGOs can view their metrics progress" ON project_metrics_progress;
DROP POLICY IF EXISTS "NGOs can create metrics progress" ON project_metrics_progress;
DROP POLICY IF EXISTS "NGOs can update their metrics progress" ON project_metrics_progress;
DROP POLICY IF EXISTS "NGOs can delete their metrics progress" ON project_metrics_progress;

CREATE POLICY "Companies can view metrics progress"
    ON project_metrics_progress FOR SELECT
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

CREATE POLICY "NGOs can view their metrics progress"
    ON project_metrics_progress FOR SELECT
    USING (project_assigned_to_user_ngo(project_id));

CREATE POLICY "NGOs can create metrics progress"
    ON project_metrics_progress FOR INSERT
    WITH CHECK (project_assigned_to_user_ngo(project_id));

CREATE POLICY "NGOs can update their metrics progress"
    ON project_metrics_progress FOR UPDATE
    USING (project_assigned_to_user_ngo(project_id));

CREATE POLICY "NGOs can delete their metrics progress"
    ON project_metrics_progress FOR DELETE
    USING (project_assigned_to_user_ngo(project_id));

-- ============================================================================
-- QUARTERLY_PROGRESS RLS Policies (if this table exists)
-- ============================================================================

DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'quarterly_progress') THEN
        DROP POLICY IF EXISTS "Companies can view quarterly progress" ON quarterly_progress;
        DROP POLICY IF EXISTS "NGOs can view their quarterly progress" ON quarterly_progress;
        DROP POLICY IF EXISTS "NGOs can create quarterly progress" ON quarterly_progress;
        DROP POLICY IF EXISTS "NGOs can update their quarterly progress" ON quarterly_progress;

        CREATE POLICY "Companies can view quarterly progress"
            ON quarterly_progress FOR SELECT
            USING (
                project_id IN (
                    SELECT id FROM projects WHERE company_id = get_user_company_id()
                )
            );

        CREATE POLICY "NGOs can view their quarterly progress"
            ON quarterly_progress FOR SELECT
            USING (project_assigned_to_user_ngo(project_id));

        CREATE POLICY "NGOs can create quarterly progress"
            ON quarterly_progress FOR INSERT
            WITH CHECK (project_assigned_to_user_ngo(project_id));

        CREATE POLICY "NGOs can update their quarterly progress"
            ON quarterly_progress FOR UPDATE
            USING (project_assigned_to_user_ngo(project_id));
    END IF;
END $$;

-- ============================================================================
-- COMPLIANCE_SUBMISSIONS RLS Policies
-- ============================================================================

DROP POLICY IF EXISTS "Companies can view compliance submissions" ON compliance_submissions;
DROP POLICY IF EXISTS "NGOs can view their compliance submissions" ON compliance_submissions;
DROP POLICY IF EXISTS "NGOs can create compliance submissions" ON compliance_submissions;
DROP POLICY IF EXISTS "NGOs can update their compliance submissions" ON compliance_submissions;

CREATE POLICY "Companies can view compliance submissions"
    ON compliance_submissions FOR SELECT
    USING (
        ngo_id IN (
            SELECT id FROM ngos WHERE company_id = get_user_company_id()
        )
    );

CREATE POLICY "NGOs can view their compliance submissions"
    ON compliance_submissions FOR SELECT
    USING (ngo_id = get_user_ngo_id());

CREATE POLICY "NGOs can create compliance submissions"
    ON compliance_submissions FOR INSERT
    WITH CHECK (ngo_id = get_user_ngo_id());

CREATE POLICY "NGOs can update their compliance submissions"
    ON compliance_submissions FOR UPDATE
    USING (ngo_id = get_user_ngo_id());

-- ============================================================================
-- COMPLIANCE_TEMPLATES RLS Policies
-- ============================================================================

DROP POLICY IF EXISTS "Companies can view compliance templates" ON compliance_templates;
DROP POLICY IF EXISTS "NGOs can view compliance templates" ON compliance_templates;

-- Companies can view templates they created or standard templates
CREATE POLICY "Companies can view compliance templates"
    ON compliance_templates FOR SELECT
    USING (
        created_by_client_id = get_user_company_id() 
        OR created_by_client_id IS NULL
    );

-- NGOs can view standard templates and templates created by their company
CREATE POLICY "NGOs can view compliance templates"
    ON compliance_templates FOR SELECT
    USING (
        created_by_client_id IS NULL 
        OR created_by_client_id = get_ngo_company_id(get_user_ngo_id())
    );

SELECT 'NGO Budget, Progress, and Compliance RLS policies updated successfully! ✅' AS status;

