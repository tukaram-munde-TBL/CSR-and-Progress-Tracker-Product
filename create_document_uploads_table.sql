-- ============================================================================
-- DOCUMENT UPLOADS TABLE
-- ============================================================================
-- This table stores actual uploaded documents linked to document_repository

CREATE TABLE IF NOT EXISTS document_uploads (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_repository_id UUID REFERENCES document_repository(id) ON DELETE CASCADE,
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    ngo_id UUID REFERENCES ngos(id) ON DELETE SET NULL,
    project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
    file_url TEXT NOT NULL,
    file_name TEXT NOT NULL,
    file_size BIGINT,
    file_type TEXT,
    uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    uploaded_at TIMESTAMPTZ DEFAULT NOW(),
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'archived', 'deleted')),
    notes TEXT,
    verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    verified_at TIMESTAMPTZ,
    is_verified BOOLEAN DEFAULT FALSE,
    
    -- Ensure we track who uploaded it
    CONSTRAINT check_uploader CHECK (
        (company_id IS NOT NULL AND ngo_id IS NULL) OR
        (company_id IS NULL AND ngo_id IS NOT NULL)
    )
);

-- Create indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_document_uploads_repository 
    ON document_uploads(document_repository_id, status);
CREATE INDEX IF NOT EXISTS idx_document_uploads_company 
    ON document_uploads(company_id, status);
CREATE INDEX IF NOT EXISTS idx_document_uploads_ngo 
    ON document_uploads(ngo_id, status);
CREATE INDEX IF NOT EXISTS idx_document_uploads_project 
    ON document_uploads(project_id, status);

-- Enable RLS
ALTER TABLE document_uploads ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Company users can view their own company's documents
CREATE POLICY "Company users can view their company documents"
    ON document_uploads
    FOR SELECT
    USING (
        company_id IN (
            SELECT company_id FROM company_users WHERE user_id = auth.uid()
        )
    );

-- NGO users can view their own NGO's documents
CREATE POLICY "NGO users can view their NGO documents"
    ON document_uploads
    FOR SELECT
    USING (
        ngo_id IN (
            SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid()
        )
    );

-- Company users can insert documents for their company
CREATE POLICY "Company users can insert their company documents"
    ON document_uploads
    FOR INSERT
    WITH CHECK (
        company_id IN (
            SELECT company_id FROM company_users WHERE user_id = auth.uid()
        )
    );

-- NGO users can insert documents for their NGO
CREATE POLICY "NGO users can insert their NGO documents"
    ON document_uploads
    FOR INSERT
    WITH CHECK (
        ngo_id IN (
            SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid()
        )
    );

-- Company users can update their company's documents
CREATE POLICY "Company users can update their company documents"
    ON document_uploads
    FOR UPDATE
    USING (
        company_id IN (
            SELECT company_id FROM company_users WHERE user_id = auth.uid()
        )
    );

-- NGO users can update their NGO's documents
CREATE POLICY "NGO users can update their NGO documents"
    ON document_uploads
    FOR UPDATE
    USING (
        ngo_id IN (
            SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid()
        )
    );

-- Update document_repository to add visibility settings
ALTER TABLE document_repository 
ADD COLUMN IF NOT EXISTS visible_to_company BOOLEAN DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS visible_to_ngo BOOLEAN DEFAULT TRUE,
ADD COLUMN IF NOT EXISTS can_company_upload BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS can_ngo_upload BOOLEAN DEFAULT FALSE;

-- Update existing records based on role
UPDATE document_repository 
SET visible_to_company = TRUE, 
    visible_to_ngo = FALSE,
    can_company_upload = TRUE,
    can_ngo_upload = FALSE
WHERE role = 'company';

UPDATE document_repository 
SET visible_to_company = TRUE, 
    visible_to_ngo = TRUE,
    can_company_upload = FALSE,
    can_ngo_upload = TRUE
WHERE role = 'ngo' AND category = 'compliance';

UPDATE document_repository 
SET visible_to_company = TRUE, 
    visible_to_ngo = TRUE,
    can_company_upload = FALSE,
    can_ngo_upload = TRUE
WHERE role = 'ngo' AND category = 'finance';

UPDATE document_repository 
SET visible_to_company = TRUE, 
    visible_to_ngo = TRUE,
    can_company_upload = FALSE,
    can_ngo_upload = TRUE
WHERE role = 'ngo' AND category = 'impact';

-- For documents that both can view (like MoU, Fund Requests, etc.)
UPDATE document_repository 
SET visible_to_company = TRUE, 
    visible_to_ngo = TRUE,
    can_company_upload = FALSE,
    can_ngo_upload = TRUE
WHERE document_name LIKE '%MoU%' OR document_name LIKE '%Fund Request%' OR document_name LIKE '%UC%' OR document_name LIKE '%SoE%';

