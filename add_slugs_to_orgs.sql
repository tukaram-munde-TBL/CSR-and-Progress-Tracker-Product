-- Migration: Add semantic slugs to Companies and NGOs

-- 1. Helper function to generate slugs
CREATE OR REPLACE FUNCTION generate_slug(name TEXT) RETURNS TEXT AS $$
BEGIN
  RETURN LOWER(REGEXP_REPLACE(REGEXP_REPLACE(TRIM(name), '[^a-zA-Z0-9\s]+', '', 'g'), '\s+', '-', 'g'));
END;
$$ LANGUAGE plpgsql;

-- 2. Update Companies
ALTER TABLE companies ADD COLUMN IF NOT EXISTS slug TEXT UNIQUE;

-- Populate existing slugs for companies
UPDATE companies 
SET slug = generate_slug(name) 
WHERE slug IS NULL;

-- Handle potential duplicates by appending ID prefix if needed (simplified)
UPDATE companies 
SET slug = slug || '-' || substring(id::text, 1, 4)
WHERE id IN (
  SELECT id FROM (
    SELECT id, row_number() OVER (PARTITION BY slug ORDER BY created_at) as rn
    FROM companies
  ) t WHERE rn > 1
);

ALTER TABLE companies ALTER COLUMN slug SET NOT NULL;


-- 3. Update NGOs
ALTER TABLE ngos ADD COLUMN IF NOT EXISTS slug TEXT UNIQUE;

-- Populate existing slugs for NGOs
UPDATE ngos 
SET slug = generate_slug(legal_name) 
WHERE slug IS NULL;

-- Handle potential duplicates
UPDATE ngos 
SET slug = slug || '-' || substring(id::text, 1, 4)
WHERE id IN (
  SELECT id FROM (
    SELECT id, row_number() OVER (PARTITION BY slug ORDER BY created_at) as rn
    FROM ngos
  ) t WHERE rn > 1
);

ALTER TABLE ngos ALTER COLUMN slug SET NOT NULL;
