-- ============================================================================
-- Remove Unique Constraints on CIN and PAN
-- ============================================================================
-- This script removes the UNIQUE constraints from the 'cin' and 'pan' columns
-- in the 'companies' table. This allows multiple company records to be created
-- with the same CIN and PAN (e.g., for different financial years).
-- ============================================================================

DO $$
BEGIN
    -- Drop the CIN unique constraint if it exists
    IF EXISTS (
        SELECT 1
        FROM information_schema.table_constraints
        WHERE table_name = 'companies'
          AND constraint_name = 'companies_cin_key'
    ) THEN
        ALTER TABLE public.companies DROP CONSTRAINT companies_cin_key;
        RAISE NOTICE 'Dropped unique constraint companies_cin_key';
    END IF;

    -- Drop the PAN unique constraint if it exists
    IF EXISTS (
        SELECT 1
        FROM information_schema.table_constraints
        WHERE table_name = 'companies'
          AND constraint_name = 'companies_pan_key'
    ) THEN
        ALTER TABLE public.companies DROP CONSTRAINT companies_pan_key;
        RAISE NOTICE 'Dropped unique constraint companies_pan_key';
    END IF;
    
    -- Sometimes constraints are named differently, e.g., companies_cin_unique
    IF EXISTS (
        SELECT 1
        FROM information_schema.table_constraints
        WHERE table_name = 'companies'
          AND constraint_name = 'companies_cin_unique'
    ) THEN
        ALTER TABLE public.companies DROP CONSTRAINT companies_cin_unique;
        RAISE NOTICE 'Dropped unique constraint companies_cin_unique';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM information_schema.table_constraints
        WHERE table_name = 'companies'
          AND constraint_name = 'companies_pan_unique'
    ) THEN
        ALTER TABLE public.companies DROP CONSTRAINT companies_pan_unique;
        RAISE NOTICE 'Dropped unique constraint companies_pan_unique';
    END IF;

END $$;
