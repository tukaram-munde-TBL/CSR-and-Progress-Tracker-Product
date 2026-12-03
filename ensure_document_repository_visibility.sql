-- Ensure document_repository table has visibility columns
-- This script adds visible_to_ngo and visible_to_company columns if they don't exist

-- Add visible_to_ngo column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'document_repository' 
        AND column_name = 'visible_to_ngo'
    ) THEN
        ALTER TABLE public.document_repository 
        ADD COLUMN visible_to_ngo BOOLEAN DEFAULT true;
    END IF;
END $$;

-- Add visible_to_company column if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'document_repository' 
        AND column_name = 'visible_to_company'
    ) THEN
        ALTER TABLE public.document_repository 
        ADD COLUMN visible_to_company BOOLEAN DEFAULT true;
    END IF;
END $$;

-- Update existing records to have default visibility
-- Company documents: visible_to_company = true, visible_to_ngo = false (unless explicitly set)
UPDATE public.document_repository 
SET visible_to_company = true 
WHERE role = 'company' AND visible_to_company IS NULL;

UPDATE public.document_repository 
SET visible_to_ngo = COALESCE(visible_to_ngo, false)
WHERE role = 'company' AND visible_to_ngo IS NULL;

-- NGO documents: visible_to_ngo = true, visible_to_company = false (unless explicitly set)
UPDATE public.document_repository 
SET visible_to_ngo = true 
WHERE role = 'ngo' AND visible_to_ngo IS NULL;

UPDATE public.document_repository 
SET visible_to_company = COALESCE(visible_to_company, false)
WHERE role = 'ngo' AND visible_to_company IS NULL;

-- Add comments for documentation
COMMENT ON COLUMN public.document_repository.visible_to_ngo IS 'Whether this document is visible to NGOs';
COMMENT ON COLUMN public.document_repository.visible_to_company IS 'Whether this document is visible to Companies';

