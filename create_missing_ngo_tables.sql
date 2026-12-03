-- ============================================================================
-- Create missing tables for NGO Budget, Progress tracking
-- ============================================================================
-- These tables are referenced by the frontend but may not exist in the schema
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
-- Enable RLS on new tables
-- ============================================================================
ALTER TABLE budget_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_expenditures ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE quarterly_progress ENABLE ROW LEVEL SECURITY;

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

SELECT 'Missing NGO tables created successfully! ✅' AS status;

