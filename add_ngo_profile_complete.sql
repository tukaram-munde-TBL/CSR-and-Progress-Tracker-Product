-- ============================================================================
-- Add profile_complete column to ngos table
-- ============================================================================
-- This script adds a profile_complete column to track if NGO has completed
-- their first-run profile setup. This is needed for the redirect logic.
-- Run this in your Supabase SQL Editor.
-- ============================================================================

-- Add profile_complete column if it doesn't exist
ALTER TABLE ngos 
ADD COLUMN IF NOT EXISTS profile_complete BOOLEAN DEFAULT FALSE;

-- Update existing NGOs to mark as complete if they have required fields
UPDATE ngos
SET profile_complete = TRUE
WHERE (status = 'submitted' OR status = 'verified')
  AND legal_name IS NOT NULL 
  AND legal_name != ''
  AND registration_type IS NOT NULL
  AND registration_type != ''
  AND pan IS NOT NULL
  AND pan != ''
  AND address IS NOT NULL
  AND contact IS NOT NULL;

-- ============================================================================
-- Verification
-- ============================================================================
SELECT 
  column_name,
  data_type,
  column_default,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'ngos'
  AND column_name = 'profile_complete';

SELECT 'profile_complete column added successfully! ✅' as status;

