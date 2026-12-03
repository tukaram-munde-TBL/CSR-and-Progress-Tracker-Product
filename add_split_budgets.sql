-- Drop the unused project_budget column from earlier iterations
ALTER TABLE company_entities
DROP COLUMN IF EXISTS project_budget;

-- Add primary_account_budget and entity_budget to company_entities table
ALTER TABLE company_entities
ADD COLUMN IF NOT EXISTS primary_account_budget NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS entity_budget NUMERIC DEFAULT 0;

-- Trigger PostgREST to reload the schema cache so the UI can immediately see these new columns
NOTIFY pgrst, 'reload schema';
