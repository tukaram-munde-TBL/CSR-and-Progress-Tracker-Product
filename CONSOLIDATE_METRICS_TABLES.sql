-- ============================================================================
-- CONSOLIDATE METRICS TABLES
-- ============================================================================
-- Merge project_metrics and quarterly_progress into project_metrics_progress
-- ============================================================================

-- Step 1: Add reporting_period field to project_metrics_progress for quarterly tracking
ALTER TABLE project_metrics_progress 
ADD COLUMN IF NOT EXISTS reporting_period TEXT CHECK (reporting_period IN ('monthly', 'quarterly', 'annual', 'milestone')),
ADD COLUMN IF NOT EXISTS period_start DATE,
ADD COLUMN IF NOT EXISTS period_end DATE;

-- Step 2: Ensure project_metrics has all metrics (needed for quarterly_progress foreign key)
-- We need to keep project_metrics because quarterly_progress references it
-- But we can ensure data consistency
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'project_metrics') 
       AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'project_metrics_progress') THEN
        -- Insert any metrics from project_metrics_progress that don't exist in project_metrics
        INSERT INTO project_metrics (
            project_id, metric_name, target_value, unit, baseline_value, created_at, updated_at
        )
        SELECT DISTINCT ON (pmp.project_id, pmp.metric_name)
            pmp.project_id,
            pmp.metric_name,
            pmp.target_value,
            pmp.unit,
            0 as baseline_value,
            NOW() as created_at,
            COALESCE(pmp.updated_at, NOW()) as updated_at
        FROM project_metrics_progress pmp
        WHERE NOT EXISTS (
            SELECT 1 FROM project_metrics pm
            WHERE pm.project_id = pmp.project_id 
            AND pm.metric_name = pmp.metric_name
        );
    END IF;
END $$;

-- Step 3: Migrate data from quarterly_progress to project_metrics_progress
-- Note: quarterly_progress references project_metrics via metric_id, so we need to join
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'quarterly_progress')
       AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'project_metrics') THEN
        -- Insert quarterly progress data
        -- Join with project_metrics to get metric_name, target_value, unit
        -- Calculate quarter dates from quarter (Q1, Q2, Q3, Q4) and year
        INSERT INTO project_metrics_progress (
            project_id, metric_name, target_value, current_value, unit,
            reporting_period, period_start, period_end,
            updated_at
        )
        SELECT DISTINCT ON (qp.project_id, pm.metric_name, qp.quarter, qp.year)
            qp.project_id,
            pm.metric_name,
            pm.target_value,
            qp.achieved_value as current_value,
            pm.unit,
            'quarterly' as reporting_period,
            -- Calculate quarter start date (Indian Financial Year: Apr-Mar)
            CASE qp.quarter
                WHEN 'Q1' THEN (qp.year || '-04-01')::DATE  -- Q1: Apr 1
                WHEN 'Q2' THEN (qp.year || '-07-01')::DATE  -- Q2: Jul 1
                WHEN 'Q3' THEN (qp.year || '-10-01')::DATE  -- Q3: Oct 1
                WHEN 'Q4' THEN ((qp.year + 1)::text || '-01-01')::DATE  -- Q4: Jan 1 (next year)
            END as period_start,
            -- Calculate quarter end date
            CASE qp.quarter
                WHEN 'Q1' THEN (qp.year || '-06-30')::DATE  -- Q1: Jun 30
                WHEN 'Q2' THEN (qp.year || '-09-30')::DATE  -- Q2: Sep 30
                WHEN 'Q3' THEN (qp.year || '-12-31')::DATE  -- Q3: Dec 31
                WHEN 'Q4' THEN ((qp.year + 1)::text || '-03-31')::DATE  -- Q4: Mar 31 (next year)
            END as period_end,
            COALESCE(qp.updated_at, qp.submitted_at, NOW()) as updated_at
        FROM quarterly_progress qp
        INNER JOIN project_metrics pm ON qp.metric_id = pm.id
        WHERE NOT EXISTS (
            SELECT 1 FROM project_metrics_progress pmp
            WHERE pmp.project_id = qp.project_id 
            AND pmp.metric_name = pm.metric_name
            AND pmp.reporting_period = 'quarterly'
            AND pmp.period_start = CASE qp.quarter
                WHEN 'Q1' THEN (qp.year || '-04-01')::DATE
                WHEN 'Q2' THEN (qp.year || '-07-01')::DATE
                WHEN 'Q3' THEN (qp.year || '-10-01')::DATE
                WHEN 'Q4' THEN ((qp.year + 1)::text || '-01-01')::DATE
            END
        );
    END IF;
END $$;

-- Step 4: Drop the redundant tables (after verifying migration)
-- Uncomment these after verifying the data migration worked correctly
-- DROP TABLE IF EXISTS project_metrics CASCADE;
-- DROP TABLE IF EXISTS quarterly_progress CASCADE;

-- Note: Keep these commented until you verify the migration worked correctly
-- Then uncomment and run again to drop the old tables

