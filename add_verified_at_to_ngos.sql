-- ============================================================================
-- Add missing columns to ngos table (verified_at, verified_by, profile_complete)
-- ============================================================================
-- This script safely adds columns that may be missing from the ngos table.
-- Run this in your Supabase SQL Editor.
-- ============================================================================

-- Add verified_at column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_schema = 'public'
        AND table_name = 'ngos' 
        AND column_name = 'verified_at'
    ) THEN
        ALTER TABLE ngos ADD COLUMN verified_at TIMESTAMPTZ;
        RAISE NOTICE 'Added verified_at column to ngos table';
    ELSE
        RAISE NOTICE 'verified_at column already exists in ngos table';
    END IF;
END $$;

-- Add verified_by column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_schema = 'public'
        AND table_name = 'ngos' 
        AND column_name = 'verified_by'
    ) THEN
        ALTER TABLE ngos ADD COLUMN verified_by UUID;
        RAISE NOTICE 'Added verified_by column to ngos table';
    ELSE
        RAISE NOTICE 'verified_by column already exists in ngos table';
    END IF;
END $$;

-- Add profile_complete column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_schema = 'public'
        AND table_name = 'ngos' 
        AND column_name = 'profile_complete'
    ) THEN
        ALTER TABLE ngos ADD COLUMN profile_complete BOOLEAN DEFAULT FALSE;
        RAISE NOTICE 'Added profile_complete column to ngos table';
    ELSE
        RAISE NOTICE 'profile_complete column already exists in ngos table';
    END IF;
END $$;

-- Verify the columns exist
SELECT 
    column_name, 
    data_type, 
    is_nullable,
    column_default
FROM information_schema.columns 
WHERE table_schema = 'public'
AND table_name = 'ngos' 
AND column_name IN ('verified_at', 'verified_by', 'profile_complete')
ORDER BY column_name;

SELECT 'All required columns verified! ✅' as status;
