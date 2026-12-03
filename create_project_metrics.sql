BEGIN;

-- 1. Create the project_metrics table if it doesn't exist
CREATE TABLE IF NOT EXISTS project_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    metric_name TEXT NOT NULL,
    target_value NUMERIC NOT NULL DEFAULT 0,
    unit TEXT,
    baseline_value NUMERIC DEFAULT 0,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(project_id, metric_name)
);

-- 2. Enable RLS
ALTER TABLE project_metrics ENABLE ROW LEVEL SECURITY;

-- 3. Add open policy for dashboard access
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON project_metrics;
CREATE POLICY "Enable read access for authenticated users"
    ON project_metrics FOR SELECT
    USING (auth.role() = 'authenticated');

-- 4. In case the schema cache needs a hard refresh, we notify PostgREST
NOTIFY pgrst, 'reload schema';

COMMIT;
