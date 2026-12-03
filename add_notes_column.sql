-- SQL to add the missing 'notes' column to 'foundation_contributions' table
-- Run this in your Supabase SQL Editor

ALTER TABLE foundation_contributions ADD COLUMN IF NOT EXISTS notes text;

-- Refresh the schema cache after running this by making a request from the app or 
-- clicking "Reload Schema" in some environments.
