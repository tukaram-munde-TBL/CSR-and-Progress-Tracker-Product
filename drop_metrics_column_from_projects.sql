-- ============================================================================
-- Drop metrics column from projects table
-- ============================================================================
-- WARNING: Run this ONLY after:
-- 1. Running migrate_metrics_to_progress_table.sql
-- 2. Verifying all metrics are in project_metrics_progress table
-- 3. Testing the application to ensure everything works
-- ============================================================================

-- Step 1: Verify all metrics have been migrated
-- Run this first to check if it's safe to drop the column
SELECT 
    'Verification: Projects with metrics in JSONB column' AS check_type,
    COUNT(*) AS count
FROM projects
WHERE metrics IS NOT NULL 
  AND metrics != '[]'::jsonb
  AND jsonb_typeof(metrics) = 'array'
  AND jsonb_array_length(metrics) > 0;

-- Step 2: Show comparison
SELECT 
    'Metrics in projects.metrics (JSONB)' AS source,
    COUNT(*) AS count
FROM projects
CROSS JOIN LATERAL jsonb_array_elements(
    CASE 
        WHEN metrics IS NULL THEN '[]'::jsonb
        WHEN jsonb_typeof(metrics) = 'string' THEN metrics::jsonb
        ELSE metrics
    END
) AS metric
WHERE metrics IS NOT NULL 
  AND metrics != '[]'::jsonb
  AND jsonb_typeof(metrics) = 'array'
  AND (metric->>'name') IS NOT NULL
UNION ALL
SELECT 
    'Metrics in project_metrics_progress (table)' AS source,
    COUNT(*) AS count
FROM project_metrics_progress;

-- Step 3: Drop the metrics column (UNCOMMENT WHEN READY)
-- ALTER TABLE projects DROP COLUMN IF EXISTS metrics;

-- Step 4: Verify column is dropped
-- SELECT column_name, data_type 
-- FROM information_schema.columns 
-- WHERE table_name = 'projects' AND column_name = 'metrics';

-- SELECT '✅ Metrics column dropped from projects table!' AS status;

