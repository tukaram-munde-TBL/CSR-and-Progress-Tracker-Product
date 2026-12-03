-- ============================================================================
-- FIX COMPLIANCE TABLES
-- ============================================================================
-- Fix compliance_submissions table to support both company and NGO

-- Check if company_id column exists, if not add it
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'compliance_submissions' 
        AND column_name = 'company_id'
    ) THEN
        ALTER TABLE compliance_submissions 
        ADD COLUMN company_id UUID REFERENCES companies(id) ON DELETE CASCADE;
        
        -- If client_id exists, migrate data
        IF EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'compliance_submissions' 
            AND column_name = 'client_id'
        ) THEN
            UPDATE compliance_submissions 
            SET company_id = client_id 
            WHERE company_id IS NULL;
        END IF;
    END IF;
END $$;

-- Ensure ngo_id column exists
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'compliance_submissions' 
        AND column_name = 'ngo_id'
    ) THEN
        ALTER TABLE compliance_submissions 
        ADD COLUMN ngo_id UUID REFERENCES ngos(id) ON DELETE CASCADE;
    END IF;
END $$;

-- Add submitted_at column if missing
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'compliance_submissions' 
        AND column_name = 'submitted_at'
    ) THEN
        ALTER TABLE compliance_submissions 
        ADD COLUMN submitted_at TIMESTAMPTZ DEFAULT NOW();
    END IF;
END $$;

-- Update RLS policies to support company_id
DROP POLICY IF EXISTS "Companies can view compliance submissions" ON compliance_submissions;
CREATE POLICY "Companies can view compliance submissions"
    ON compliance_submissions FOR SELECT
    USING (
        company_id IN (
            SELECT company_id FROM company_users WHERE user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Companies can create compliance submissions" ON compliance_submissions;
CREATE POLICY "Companies can create compliance submissions"
    ON compliance_submissions FOR INSERT
    WITH CHECK (
        company_id IN (
            SELECT company_id FROM company_users WHERE user_id = auth.uid()
        )
    );

DROP POLICY IF EXISTS "Companies can update compliance submissions" ON compliance_submissions;
CREATE POLICY "Companies can update compliance submissions"
    ON compliance_submissions FOR UPDATE
    USING (
        company_id IN (
            SELECT company_id FROM company_users WHERE user_id = auth.uid()
        )
    );

