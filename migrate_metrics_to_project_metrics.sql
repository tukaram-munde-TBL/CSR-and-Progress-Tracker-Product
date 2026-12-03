-- ============================================================================
-- Migration: Populate project_metrics from project_metrics_progress
-- ============================================================================
-- This script copies existing metrics from project_metrics_progress to project_metrics
-- to establish the proper two-table structure
-- ============================================================================

-- Step 1: Copy all metrics from project_metrics_progress to project_metrics
INSERT INTO project_metrics (
  project_id,
  metric_name,
  target_value,
  unit,
  baseline_value,
  description
)
SELECT 
  project_id,
  metric_name,
  target_value,
  unit,
  0 as baseline_value,  -- Default baseline to 0
  '' as description     -- Empty description
FROM project_metrics_progress
ON CONFLICT (project_id, metric_name) DO NOTHING;

-- Step 2: Verify the migration
SELECT 
  'Migration Summary' as info,
  (SELECT COUNT(*) FROM project_metrics) as project_metrics_count,
  (SELECT COUNT(*) FROM project_metrics_progress) as project_metrics_progress_count,
  (SELECT COUNT(*) FROM project_metrics_progress 
   WHERE (project_id, metric_name) IN (
     SELECT project_id, metric_name FROM project_metrics
   )) as matched_count;

-- Step 3: Show any metrics in project_metrics_progress that don't have a match in project_metrics
SELECT 
  'Metrics in project_metrics_progress without match in project_metrics:' as warning,
  project_id,
  metric_name
FROM project_metrics_progress
WHERE (project_id, metric_name) NOT IN (
  SELECT project_id, metric_name FROM project_metrics
);

SELECT 'Migration completed! ✅' AS status;

