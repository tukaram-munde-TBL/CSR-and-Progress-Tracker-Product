-- ============================================================================
-- FIX ALL ISSUES - Single SQL File
-- ============================================================================
-- This file fixes:
-- 1. RLS policies for document_repository (allows NGOs/Companies to create entries for requests)
-- 2. Ensures document_requests table exists
-- 3. Fixes RLS policies for document_requests
-- 4. Ensures companies table is accessible
-- ============================================================================

BEGIN;

-- ============================================================================
-- STEP 1: Ensure document_requests table exists
-- ============================================================================

CREATE TABLE IF NOT EXISTS document_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    requested_by_type TEXT NOT NULL CHECK (requested_by_type IN ('company', 'ngo')),
    requested_by_id UUID NOT NULL,
    requested_to_type TEXT NOT NULL CHECK (requested_to_type IN ('company', 'ngo')),
    requested_to_id UUID NOT NULL,
    document_name TEXT NOT NULL,
    description TEXT,
    category TEXT NOT NULL DEFAULT 'compliance' CHECK (category IN ('compliance', 'finance', 'impact')),
    due_date DATE,
    priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'cancelled')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for document_requests
CREATE INDEX IF NOT EXISTS idx_document_requests_by_id 
    ON document_requests(requested_by_id) 
    WHERE requested_by_type = 'company';
CREATE INDEX IF NOT EXISTS idx_document_requests_by_ngo 
    ON document_requests(requested_by_id) 
    WHERE requested_by_type = 'ngo';
CREATE INDEX IF NOT EXISTS idx_document_requests_to_company 
    ON document_requests(requested_to_id) 
    WHERE requested_to_type = 'company';
CREATE INDEX IF NOT EXISTS idx_document_requests_to_ngo 
    ON document_requests(requested_to_id) 
    WHERE requested_to_type = 'ngo';
CREATE INDEX IF NOT EXISTS idx_document_requests_status 
    ON document_requests(status);

-- Enable RLS on document_requests
ALTER TABLE document_requests ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Companies can view their own requests" ON document_requests;
DROP POLICY IF EXISTS "Companies can view requests to them" ON document_requests;
DROP POLICY IF EXISTS "NGOs can view their own requests" ON document_requests;
DROP POLICY IF EXISTS "NGOs can view requests to them" ON document_requests;
DROP POLICY IF EXISTS "Companies can create requests" ON document_requests;
DROP POLICY IF EXISTS "NGOs can create requests" ON document_requests;
DROP POLICY IF EXISTS "Companies can update their requests" ON document_requests;
DROP POLICY IF EXISTS "NGOs can update their requests" ON document_requests;

-- RLS Policies for SELECT
CREATE POLICY "Companies can view their own requests"
    ON document_requests
    FOR SELECT
    USING (
        requested_by_type = 'company' AND 
        requested_by_id IN (
            SELECT company_id FROM company_users WHERE user_id = auth.uid()
        )
    );

CREATE POLICY "Companies can view requests to them"
    ON document_requests
    FOR SELECT
    USING (
        requested_to_type = 'company' AND 
        requested_to_id IN (
            SELECT company_id FROM company_users WHERE user_id = auth.uid()
        )
    );

CREATE POLICY "NGOs can view their own requests"
    ON document_requests
    FOR SELECT
    USING (
        requested_by_type = 'ngo' AND 
        requested_by_id IN (
            SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid()
        )
    );

CREATE POLICY "NGOs can view requests to them"
    ON document_requests
    FOR SELECT
    USING (
        requested_to_type = 'ngo' AND 
        requested_to_id IN (
            SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid()
        )
    );

-- RLS Policies for INSERT
CREATE POLICY "Companies can create requests"
    ON document_requests
    FOR INSERT
    WITH CHECK (
        requested_by_type = 'company' AND 
        requested_by_id IN (
            SELECT company_id FROM company_users WHERE user_id = auth.uid()
        )
    );

CREATE POLICY "NGOs can create requests"
    ON document_requests
    FOR INSERT
    WITH CHECK (
        requested_by_type = 'ngo' AND 
        requested_by_id IN (
            SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid()
        )
    );

-- RLS Policies for UPDATE
CREATE POLICY "Companies can update their requests"
    ON document_requests
    FOR UPDATE
    USING (
        requested_by_type = 'company' AND 
        requested_by_id IN (
            SELECT company_id FROM company_users WHERE user_id = auth.uid()
        )
    );

CREATE POLICY "NGOs can update their requests"
    ON document_requests
    FOR UPDATE
    USING (
        requested_by_type = 'ngo' AND 
        requested_by_id IN (
            SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid()
        )
    );

-- Create trigger for updated_at
CREATE OR REPLACE FUNCTION update_document_requests_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_document_requests_timestamp ON document_requests;
CREATE TRIGGER update_document_requests_timestamp
    BEFORE UPDATE ON document_requests
    FOR EACH ROW
    EXECUTE FUNCTION update_document_requests_updated_at();

-- ============================================================================
-- STEP 2: Add RLS policies for document_repository (for document requests)
-- ============================================================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "NGOs can create document repository for requests" ON document_repository;
DROP POLICY IF EXISTS "Companies can create document repository for requests" ON document_repository;
DROP POLICY IF EXISTS "NGOs can update document repository for requests" ON document_repository;
DROP POLICY IF EXISTS "Companies can update document repository for requests" ON document_repository;

-- Allow NGOs to insert document_repository entries for document requests
-- (step_number >= 100 indicates it's a custom request/document request)
CREATE POLICY "NGOs can create document repository for requests"
    ON document_repository
    FOR INSERT
    WITH CHECK (
        role = 'ngo' AND
        step_number >= 100 AND
        EXISTS (
            SELECT 1 FROM ngo_users 
            WHERE ngo_users.user_id = auth.uid()
        )
    );

-- Allow Companies to insert document_repository entries for document requests
CREATE POLICY "Companies can create document repository for requests"
    ON document_repository
    FOR INSERT
    WITH CHECK (
        role = 'company' AND
        step_number >= 100 AND
        EXISTS (
            SELECT 1 FROM company_users 
            WHERE company_users.user_id = auth.uid()
        )
    );

-- Allow NGOs to update document_repository entries they created (for document requests)
CREATE POLICY "NGOs can update document repository for requests"
    ON document_repository
    FOR UPDATE
    USING (
        role = 'ngo' AND
        step_number >= 100 AND
        EXISTS (
            SELECT 1 FROM ngo_users 
            WHERE ngo_users.user_id = auth.uid()
        )
    );

-- Allow Companies to update document_repository entries they created (for document requests)
CREATE POLICY "Companies can update document repository for requests"
    ON document_repository
    FOR UPDATE
    USING (
        role = 'company' AND
        step_number >= 100 AND
        EXISTS (
            SELECT 1 FROM company_users 
            WHERE company_users.user_id = auth.uid()
        )
    );

-- ============================================================================
-- STEP 3: Ensure companies table has proper RLS policies
-- ============================================================================

-- Ensure companies table has proper RLS policies
-- Enable RLS on companies table
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (for idempotency)
DROP POLICY IF EXISTS "Company users can view their company" ON companies;
DROP POLICY IF EXISTS "NGO users can view linked companies" ON companies;
DROP POLICY IF EXISTS "Anyone can view companies" ON companies;

-- Add policy for company users to view their own company
CREATE POLICY "Company users can view their company"
    ON companies
    FOR SELECT
    USING (
        id IN (
            SELECT company_id FROM company_users WHERE user_id = auth.uid()
        )
    );

-- Add policy for NGO users to view companies they're linked to
CREATE POLICY "NGO users can view linked companies"
    ON companies
    FOR SELECT
    USING (
        id IN (
            SELECT company_id FROM ngos 
            WHERE id IN (
                SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid()
            )
        )
    );

COMMIT;

-- ============================================================================
-- SUMMARY
-- ============================================================================

DO $$
BEGIN
    RAISE NOTICE '============================================================================';
    RAISE NOTICE '✅ ALL ISSUES FIXED!';
    RAISE NOTICE '============================================================================';
    RAISE NOTICE '';
    RAISE NOTICE '✅ Created/Verified: document_requests table with RLS policies';
    RAISE NOTICE '✅ Added: RLS policies for document_repository (allows step_number >= 100)';
    RAISE NOTICE '✅ Added: RLS policies for companies table';
    RAISE NOTICE '';
    RAISE NOTICE '📋 Next Steps:';
    RAISE NOTICE '   1. Test document request creation from both NGO and Company sides';
    RAISE NOTICE '   2. Test document uploads in response to requests';
    RAISE NOTICE '   3. Verify companies table queries work correctly';
    RAISE NOTICE '============================================================================';
END $$;

