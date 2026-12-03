-- ============================================================================
-- Create missing tables for NGO Budget, Progress, and Compliance tracking
-- ============================================================================
-- Based on your current schema, these tables are missing and needed by the frontend
-- ============================================================================

-- ============================================================================
-- BUDGET_ALLOCATIONS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS budget_allocations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    total_budget NUMERIC(15, 2) NOT NULL,
    allocated_at TIMESTAMPTZ DEFAULT NOW(),
    allocated_by UUID, -- company user
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(project_id)
);

-- ============================================================================
-- PROJECT_EXPENDITURES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS project_expenditures (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    expenditure_quarter TEXT NOT NULL CHECK (expenditure_quarter IN ('Q1', 'Q2', 'Q3', 'Q4')),
    expenditure_year INTEGER NOT NULL,
    expenditure_amount NUMERIC(15, 2) NOT NULL,
    description TEXT,
    created_by UUID, -- NGO user
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- PROJECT_METRICS TABLE (Separate from project_metrics_progress)
-- ============================================================================
-- Note: You have project_metrics_progress, but the code also needs project_metrics
-- for defining metrics (targets) separately from tracking progress
CREATE TABLE IF NOT EXISTS project_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    metric_name TEXT NOT NULL,
    target_value NUMERIC NOT NULL,
    unit TEXT,
    baseline_value NUMERIC DEFAULT 0,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(project_id, metric_name)
);

-- ============================================================================
-- QUARTERLY_PROGRESS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS quarterly_progress (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    metric_id UUID REFERENCES project_metrics(id) ON DELETE CASCADE,
    quarter TEXT NOT NULL CHECK (quarter IN ('Q1', 'Q2', 'Q3', 'Q4')),
    year INTEGER NOT NULL,
    achieved_value NUMERIC NOT NULL,
    notes TEXT,
    submitted_by UUID, -- NGO user
    submitted_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(project_id, metric_id, quarter, year)
);

-- ============================================================================
-- COMPLIANCE_SUBMISSIONS TABLE
-- ============================================================================
-- Note: You have compliance_documents, but the code uses compliance_submissions
CREATE TABLE IF NOT EXISTS compliance_submissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    ngo_id UUID REFERENCES ngos(id) ON DELETE CASCADE,
    template_id UUID, -- Will reference compliance_templates when created
    status TEXT NOT NULL DEFAULT 'Not Submitted' CHECK (status IN ('Not Submitted', 'Under Review', 'Completed', 'Rejected')),
    file_name TEXT,
    file_url TEXT,
    link_name TEXT,
    link_url TEXT,
    admin_notes TEXT, -- Company notes
    submitted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- COMPLIANCE_TEMPLATES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS compliance_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    requirement_name TEXT NOT NULL,
    description TEXT,
    type TEXT NOT NULL CHECK (type IN ('NGO', 'Company')),
    created_by_client_id UUID REFERENCES companies(id) ON DELETE CASCADE, -- NULL for standard templates
    sample_file_name TEXT,
    sample_file_url TEXT,
    suggested_start_date DATE,
    suggested_end_date DATE,
    suggested_period TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add foreign key constraint for compliance_submissions.template_id
ALTER TABLE compliance_submissions 
    ADD CONSTRAINT compliance_submissions_template_id_fkey 
    FOREIGN KEY (template_id) REFERENCES compliance_templates(id) ON DELETE SET NULL;

-- ============================================================================
-- Enable RLS on new tables
-- ============================================================================
ALTER TABLE budget_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_expenditures ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE quarterly_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance_templates ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- Create indexes for performance
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_budget_allocations_project_id ON budget_allocations(project_id);
CREATE INDEX IF NOT EXISTS idx_project_expenditures_project_id ON project_expenditures(project_id);
CREATE INDEX IF NOT EXISTS idx_project_expenditures_quarter_year ON project_expenditures(expenditure_quarter, expenditure_year);
CREATE INDEX IF NOT EXISTS idx_project_metrics_project_id ON project_metrics(project_id);
CREATE INDEX IF NOT EXISTS idx_quarterly_progress_project_id ON quarterly_progress(project_id);
CREATE INDEX IF NOT EXISTS idx_quarterly_progress_metric_id ON quarterly_progress(metric_id);
CREATE INDEX IF NOT EXISTS idx_quarterly_progress_quarter_year ON quarterly_progress(quarter, year);
CREATE INDEX IF NOT EXISTS idx_compliance_submissions_ngo_id ON compliance_submissions(ngo_id);
CREATE INDEX IF NOT EXISTS idx_compliance_submissions_template_id ON compliance_submissions(template_id);
CREATE INDEX IF NOT EXISTS idx_compliance_templates_type ON compliance_templates(type);

SELECT 'Missing NGO tables created successfully! ✅' AS status;

