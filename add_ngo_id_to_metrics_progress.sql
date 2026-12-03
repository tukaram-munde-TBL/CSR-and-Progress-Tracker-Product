-- ============================================================================
-- SAFE MIGRATION: Add ngo_id column to project_metrics_progress
-- ============================================================================
-- This adds a nullable ngo_id column to track which NGO the metric belongs to
-- It's safe because:
-- 1. Column is nullable - existing rows won't break
-- 2. No default value - doesn't affect existing data
-- 3. Foreign key is optional - can be added later if needed
-- ============================================================================

-- Step 1: Add the ngo_id column (nullable)
ALTER TABLE project_metrics_progress 
ADD COLUMN IF NOT EXISTS ngo_id UUID REFERENCES ngos(id) ON DELETE SET NULL;

-- Step 2: Create an index for better query performance
CREATE INDEX IF NOT EXISTS idx_project_metrics_progress_ngo_id 
ON project_metrics_progress(ngo_id);

-- Step 3: Optional - Populate ngo_id for existing records based on project_ngos
-- This will set ngo_id for metrics where the project has an accepted NGO
UPDATE project_metrics_progress pmp
SET ngo_id = (
    SELECT pn.ngo_id
    FROM project_ngos pn
    WHERE pn.project_id = pmp.project_id
      AND pn.status = 'accepted'
    LIMIT 1  -- If multiple NGOs, take the first one
)
WHERE pmp.ngo_id IS NULL
  AND EXISTS (
    SELECT 1
    FROM project_ngos pn
    WHERE pn.project_id = pmp.project_id
      AND pn.status = 'accepted'
  );

-- Step 4: Verify the migration
SELECT 
    'Migration complete!' as status,
    COUNT(*) as total_metrics,
    COUNT(ngo_id) as metrics_with_ngo,
    COUNT(*) - COUNT(ngo_id) as metrics_without_ngo
FROM project_metrics_progress;

-- ============================================================================
-- NOTES:
-- - The column is nullable, so existing queries won't break
-- - New metrics can optionally include ngo_id when created
-- - If a project has multiple NGOs, we take the first accepted one
-- - You can update ngo_id later if needed
-- ============================================================================

