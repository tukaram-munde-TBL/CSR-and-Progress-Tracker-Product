-- Add setup_type column to companies table
ALTER TABLE companies ADD COLUMN IF NOT EXISTS setup_type TEXT DEFAULT 'group' CHECK (setup_type IN ('single', 'group'));

-- Documentation:
-- 'single': For clients with one main office/entity.
-- 'group': For foundations or corporate groups managing projects across multiple sub-entities or branches.
