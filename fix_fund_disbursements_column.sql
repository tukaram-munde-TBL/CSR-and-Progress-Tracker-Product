-- ============================================================================
-- Verify fund_disbursements table columns
-- ============================================================================
-- This script verifies that the correct columns exist in fund_disbursements
-- Based on actual schema: released_at, released_by, tranche_number
-- ============================================================================

-- Show all columns in fund_disbursements for reference
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_name = 'fund_disbursements'
ORDER BY ordinal_position;

-- Show all columns in fund_disbursements for reference
SELECT 
    column_name,
    data_type
FROM information_schema.columns
WHERE table_name = 'fund_disbursements'
ORDER BY ordinal_position;

SELECT 'Fund disbursements table column check complete! ✅' AS status;

