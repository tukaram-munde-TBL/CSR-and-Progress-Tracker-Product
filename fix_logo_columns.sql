-- Add missing logo_url columns to companies and ngos tables
-- This fixes the issue where uploaded logos were disappearing on page reload because the database had nowhere to store the URL.

ALTER TABLE companies ADD COLUMN IF NOT EXISTS logo_url text;
ALTER TABLE ngos ADD COLUMN IF NOT EXISTS logo_url text;

-- Verify the columns exist
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name IN ('companies', 'ngos') AND column_name = 'logo_url';
