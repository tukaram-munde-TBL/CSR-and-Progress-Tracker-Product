-- ============================================================================
-- DOCUMENT REQUESTS TABLE
-- ============================================================================
-- This table stores custom document requests between Companies and NGOs
-- Each request is scoped to a specific company-NGO relationship

CREATE TABLE IF NOT EXISTS document_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    requested_by_type TEXT NOT NULL CHECK (requested_by_type IN ('company', 'ngo')),
    requested_by_id UUID NOT NULL, -- company_id or ngo_id depending on requested_by_type
    requested_to_type TEXT NOT NULL CHECK (requested_to_type IN ('company', 'ngo')),
    requested_to_id UUID NOT NULL, -- company_id or ngo_id depending on requested_to_type
    document_name TEXT NOT NULL,
    description TEXT,
    category TEXT NOT NULL DEFAULT 'compliance' CHECK (category IN ('compliance', 'finance', 'impact')),
    due_date DATE,
    priority TEXT DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high')),
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Ensure requested_by and requested_to are different
    CONSTRAINT check_different_parties CHECK (
        (requested_by_type = 'company' AND requested_to_type = 'ngo') OR
        (requested_by_type = 'ngo' AND requested_to_type = 'company')
    )
);

-- Create indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_document_requests_by_company 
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

-- Enable RLS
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
-- Companies can view requests they created or requests made to them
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

-- NGOs can view requests they created or requests made to them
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
-- Companies can create requests to NGOs they have a relationship with
CREATE POLICY "Companies can create requests"
    ON document_requests
    FOR INSERT
    WITH CHECK (
        requested_by_type = 'company' AND 
        requested_by_id IN (
            SELECT company_id FROM company_users WHERE user_id = auth.uid()
        ) AND
        requested_to_type = 'ngo' AND
        EXISTS (
            SELECT 1 FROM ngos 
            WHERE ngos.id = requested_to_id 
            AND ngos.company_id = requested_by_id
        )
    );

-- NGOs can create requests to companies they have a relationship with
CREATE POLICY "NGOs can create requests"
    ON document_requests
    FOR INSERT
    WITH CHECK (
        requested_by_type = 'ngo' AND 
        requested_by_id IN (
            SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid()
        ) AND
        requested_to_type = 'company' AND
        EXISTS (
            SELECT 1 FROM ngos 
            WHERE ngos.id = requested_by_id 
            AND ngos.company_id = requested_to_id
        )
    );

-- RLS Policies for UPDATE
-- Companies can update requests they created
CREATE POLICY "Companies can update their requests"
    ON document_requests
    FOR UPDATE
    USING (
        requested_by_type = 'company' AND 
        requested_by_id IN (
            SELECT company_id FROM company_users WHERE user_id = auth.uid()
        )
    );

-- NGOs can update requests they created
CREATE POLICY "NGOs can update their requests"
    ON document_requests
    FOR UPDATE
    USING (
        requested_by_type = 'ngo' AND 
        requested_by_id IN (
            SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid()
        )
    );

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_document_requests_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update updated_at
CREATE TRIGGER update_document_requests_timestamp
    BEFORE UPDATE ON document_requests
    FOR EACH ROW
    EXECUTE FUNCTION update_document_requests_updated_at();

-- Add comments for documentation
COMMENT ON TABLE document_requests IS 'Stores custom document requests between companies and NGOs';
COMMENT ON COLUMN document_requests.requested_by_type IS 'Type of entity making the request (company or ngo)';
COMMENT ON COLUMN document_requests.requested_by_id IS 'ID of the entity making the request';
COMMENT ON COLUMN document_requests.requested_to_type IS 'Type of entity receiving the request (company or ngo)';
COMMENT ON COLUMN document_requests.requested_to_id IS 'ID of the entity receiving the request';

