-- ============================================================================
-- Add csr_mandate column to companies table
-- ============================================================================
-- This adds a csr_mandate column to store the total CSR mandate amount
-- ============================================================================

-- Add the csr_mandate column (nullable, numeric)
ALTER TABLE companies 
ADD COLUMN IF NOT EXISTS csr_mandate NUMERIC(15, 2);

-- Add a comment to document the column
COMMENT ON COLUMN companies.csr_mandate IS 'Total CSR mandate amount for the company';

-- Verify the column was added
SELECT 
    column_name, 
    data_type, 
    is_nullable
FROM information_schema.columns
WHERE table_name = 'companies' 
  AND column_name = 'csr_mandate';

SELECT 'CSR mandate column added successfully!' as status;

