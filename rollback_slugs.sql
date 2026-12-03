-- ============================================================================
-- ROLLBACK: Remove slug columns added by add_slugs_to_orgs.sql
-- ============================================================================

-- 1. Drop slug column from ngos
ALTER TABLE ngos DROP COLUMN IF EXISTS slug;

-- 2. Drop slug column from companies
ALTER TABLE companies DROP COLUMN IF EXISTS slug;

-- 3. Drop the helper function
DROP FUNCTION IF EXISTS generate_slug
(TEXT);

SELECT 'Slug columns removed successfully ✅' AS status;
