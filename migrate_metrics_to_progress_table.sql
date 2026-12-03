-- ============================================================================
-- Migrate Metrics from projects.metrics to project_metrics_progress
-- ============================================================================
-- This script moves all metrics data from the JSONB column in projects table
-- to the dedicated project_metrics_progress table
-- ============================================================================

-- Step 1: Migrate existing metrics from projects.metrics to project_metrics_progress
-- This handles metrics stored as JSONB array in projects table
INSERT INTO project_metrics_progress (project_id, metric_name, target_value, unit, current_value)
SELECT 
    p.id AS project_id,
    (metric->>'name')::text AS metric_name,
    CASE 
        WHEN (metric->>'target') ~ '^[0-9]+\.?[0-9]*$' THEN (metric->>'target')::numeric
        WHEN (metric->>'target_value') ~ '^[0-9]+\.?[0-9]*$' THEN (metric->>'target_value')::numeric
        ELSE NULL
    END AS target_value,
    COALESCE((metric->>'unit')::text, '') AS unit,
    0 AS current_value
FROM projects p
CROSS JOIN LATERAL jsonb_array_elements(
    CASE 
        WHEN p.metrics IS NULL THEN '[]'::jsonb
        WHEN jsonb_typeof(p.metrics) = 'string' THEN p.metrics::jsonb
        ELSE p.metrics
    END
) AS metric
WHERE p.metrics IS NOT NULL 
  AND p.metrics != '[]'::jsonb
  AND jsonb_typeof(p.metrics) = 'array'
  AND (metric->>'name') IS NOT NULL
  AND (metric->>'name') != ''
ON CONFLICT (project_id, metric_name) 
DO UPDATE SET
    target_value = EXCLUDED.target_value,
    unit = EXCLUDED.unit;

-- Step 2: Show migration summary
SELECT 
    'Migration Summary' AS status,
    COUNT(DISTINCT project_id) AS projects_migrated,
    COUNT(*) AS total_metrics_migrated
FROM project_metrics_progress;

-- Step 3: Show projects that still have metrics in JSONB (for verification)
SELECT 
    id,
    name,
    jsonb_array_length(metrics) AS metrics_count_in_jsonb
FROM projects
WHERE metrics IS NOT NULL 
  AND metrics != '[]'::jsonb
  AND jsonb_typeof(metrics) = 'array'
  AND jsonb_array_length(metrics) > 0;

SELECT '✅ Migration completed! Review the summary above.' AS status;

