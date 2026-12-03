-- Add admin_budget to companies table
ALTER TABLE companies
ADD COLUMN IF NOT EXISTS admin_budget NUMERIC DEFAULT 0;

-- Add admin_budget to company_entities table
ALTER TABLE company_entities
ADD COLUMN IF NOT EXISTS admin_budget NUMERIC DEFAULT 0;

-- Trigger PostgREST to reload the schema cache so the UI can immediately see these new columns
NOTIFY pgrst, 'reload schema';
