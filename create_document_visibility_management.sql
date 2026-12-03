-- ============================================================================
-- Document Visibility Management for Companies
-- ============================================================================
-- This script creates a table to manage which company documents are visible
-- to which NGOs, allowing companies to control document visibility per NGO.
-- ============================================================================

-- Create junction table for document visibility per NGO
CREATE TABLE IF NOT EXISTS document_repository_ngo_visibility (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_repository_id UUID REFERENCES document_repository(id) ON DELETE CASCADE,
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    ngo_id UUID REFERENCES ngos(id) ON DELETE CASCADE,
    is_visible BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Ensure one record per document-ngo-company combination
    UNIQUE(document_repository_id, company_id, ngo_id)
);

-- Create indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_doc_visibility_document 
    ON document_repository_ngo_visibility(document_repository_id, company_id);
CREATE INDEX IF NOT EXISTS idx_doc_visibility_ngo 
    ON document_repository_ngo_visibility(ngo_id, company_id);
CREATE INDEX IF NOT EXISTS idx_doc_visibility_company 
    ON document_repository_ngo_visibility(company_id);

-- Enable RLS
ALTER TABLE document_repository_ngo_visibility ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Company users can view visibility settings for their company's documents
CREATE POLICY "Company users can view their document visibility"
    ON document_repository_ngo_visibility
    FOR SELECT
    USING (
        company_id IN (
            SELECT company_id FROM company_users WHERE user_id = auth.uid()
        )
    );

-- NGO users can view visibility settings for documents they have access to
CREATE POLICY "NGO users can view their accessible documents"
    ON document_repository_ngo_visibility
    FOR SELECT
    USING (
        ngo_id IN (
            SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid()
        ) AND is_visible = TRUE
    );

-- Company users can manage visibility for their company's documents
CREATE POLICY "Company users can manage their document visibility"
    ON document_repository_ngo_visibility
    FOR ALL
    USING (
        company_id IN (
            SELECT company_id FROM company_users WHERE user_id = auth.uid()
        )
    )
    WITH CHECK (
        company_id IN (
            SELECT company_id FROM company_users WHERE user_id = auth.uid()
        )
    );

-- Add trigger to update updated_at
CREATE OR REPLACE FUNCTION update_document_visibility_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER document_visibility_updated_at
    BEFORE UPDATE ON document_repository_ngo_visibility
    FOR EACH ROW
    EXECUTE FUNCTION update_document_visibility_updated_at();

-- ============================================================================
-- Allow Companies to Create Custom Documents
-- ============================================================================
-- Update RLS policies to allow companies to insert/update their own documents
-- in document_repository (for custom documents with step_number >= 100)

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Companies can create custom documents" ON document_repository;
DROP POLICY IF EXISTS "Companies can update custom documents" ON document_repository;

-- Allow companies to create custom documents (step_number >= 100)
CREATE POLICY "Companies can create custom documents"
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

-- Allow companies to update their custom documents
CREATE POLICY "Companies can update custom documents"
    ON document_repository
    FOR UPDATE
    USING (
        role = 'company' AND
        step_number >= 100 AND
        EXISTS (
            SELECT 1 FROM company_users 
            WHERE company_users.user_id = auth.uid()
        )
    )
    WITH CHECK (
        role = 'company' AND
        step_number >= 100 AND
        EXISTS (
            SELECT 1 FROM company_users 
            WHERE company_users.user_id = auth.uid()
        )
    );

-- ============================================================================
-- Verification
-- ============================================================================
DO $$
BEGIN
    RAISE NOTICE '============================================================================';
    RAISE NOTICE '✅ Document Visibility Management Created!';
    RAISE NOTICE '============================================================================';
    RAISE NOTICE '';
    RAISE NOTICE '✅ Created: document_repository_ngo_visibility table';
    RAISE NOTICE '✅ Added: RLS policies for visibility management';
    RAISE NOTICE '✅ Added: RLS policies for companies to create custom documents';
    RAISE NOTICE '';
    RAISE NOTICE 'Companies can now:';
    RAISE NOTICE '  1. Create custom documents (step_number >= 100)';
    RAISE NOTICE '  2. Control which NGOs can see which documents';
    RAISE NOTICE '  3. Manage document visibility per NGO';
    RAISE NOTICE '============================================================================';
END $$;

