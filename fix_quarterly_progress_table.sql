-- ============================================================================
-- Fix quarterly_progress table - add missing columns for impact reporting
-- ============================================================================
-- The table currently only has metric-level progress tracking
-- We need to add columns for narrative reports, photos, videos, and stories
-- ============================================================================

-- Check if columns exist and add them if missing
DO $$
BEGIN
    -- Add ngo_id if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'quarterly_progress' AND column_name = 'ngo_id'
    ) THEN
        ALTER TABLE quarterly_progress ADD COLUMN ngo_id UUID REFERENCES ngos(id) ON DELETE CASCADE;
        RAISE NOTICE 'Added ngo_id column to quarterly_progress table';
    END IF;

    -- Add narrative_summary if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'quarterly_progress' AND column_name = 'narrative_summary'
    ) THEN
        ALTER TABLE quarterly_progress ADD COLUMN narrative_summary TEXT;
        RAISE NOTICE 'Added narrative_summary column to quarterly_progress table';
    END IF;

    -- Add photos if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'quarterly_progress' AND column_name = 'photos'
    ) THEN
        ALTER TABLE quarterly_progress ADD COLUMN photos JSONB DEFAULT '[]'::jsonb;
        RAISE NOTICE 'Added photos column to quarterly_progress table';
    END IF;

    -- Add videos if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'quarterly_progress' AND column_name = 'videos'
    ) THEN
        ALTER TABLE quarterly_progress ADD COLUMN videos JSONB DEFAULT '[]'::jsonb;
        RAISE NOTICE 'Added videos column to quarterly_progress table';
    END IF;

    -- Add beneficiary_stories if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'quarterly_progress' AND column_name = 'beneficiary_stories'
    ) THEN
        ALTER TABLE quarterly_progress ADD COLUMN beneficiary_stories JSONB DEFAULT '[]'::jsonb;
        RAISE NOTICE 'Added beneficiary_stories column to quarterly_progress table';
    END IF;

    -- Add status if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'quarterly_progress' AND column_name = 'status'
    ) THEN
        ALTER TABLE quarterly_progress ADD COLUMN status TEXT DEFAULT 'submitted' CHECK (status IN ('submitted', 'approved', 'changes_requested'));
        RAISE NOTICE 'Added status column to quarterly_progress table';
    END IF;

    -- Note: metric_id can be NULL for project-level reports
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'quarterly_progress' AND column_name = 'metric_id' AND is_nullable = 'NO'
    ) THEN
        ALTER TABLE quarterly_progress ALTER COLUMN metric_id DROP NOT NULL;
        RAISE NOTICE 'Made metric_id nullable in quarterly_progress table';
    END IF;
END $$;

-- Show all columns in quarterly_progress for reference
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_name = 'quarterly_progress'
ORDER BY ordinal_position;

SELECT 'Quarterly progress table updated! ✅' AS status;

