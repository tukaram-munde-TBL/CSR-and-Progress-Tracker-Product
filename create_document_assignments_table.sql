-- ============================================================================
-- DOCUMENT ASSIGNMENTS TABLE
-- ============================================================================
-- This table tracks the explicit assignment of a document template (from document_repository)
-- to a specific entity or NGO by the Company Admin.

CREATE TABLE IF NOT EXISTS document_assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_repository_id UUID NOT NULL,
    company_id UUID NOT NULL,
    entity_id UUID, -- If null and ngo_id is null, it means it's for the main Foundation
    ngo_id UUID,
    assigned_by UUID,
    status TEXT DEFAULT 'Pending' CHECK (status IN ('Pending', 'Submitted', 'Under Review', 'Approved', 'Rejected', 'Completed')),
    due_date DATE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Ensure it is assigned to either an entity or an NGO, or main foundation
    CONSTRAINT check_assignment_target CHECK (
        (entity_id IS NOT NULL AND ngo_id IS NULL) OR
        (entity_id IS NULL AND ngo_id IS NOT NULL) OR
        (entity_id IS NULL AND ngo_id IS NULL)
    ),

    -- Avoid duplicate assignments of the same doc to the same target
    UNIQUE NULLS NOT DISTINCT (document_repository_id, company_id, entity_id, ngo_id)
);

-- Create indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_doc_assignments_company ON document_assignments(company_id);
CREATE INDEX IF NOT EXISTS idx_doc_assignments_entity ON document_assignments(entity_id);
CREATE INDEX IF NOT EXISTS idx_doc_assignments_ngo ON document_assignments(ngo_id);

-- Enable RLS
ALTER TABLE document_assignments ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (for idempotency)
DROP POLICY IF EXISTS "Companies can view their assignments" ON document_assignments;
DROP POLICY IF EXISTS "Companies can manage assignments" ON document_assignments;
DROP POLICY IF EXISTS "NGOs can view their assignments" ON document_assignments;

-- RLS Policies
CREATE POLICY "Companies can view their assignments"
    ON document_assignments
    FOR SELECT
    USING (
        company_id IN (
            SELECT company_id FROM company_users WHERE user_id = auth.uid()
        )
    );

CREATE POLICY "Companies can manage assignments"
    ON document_assignments
    FOR ALL
    USING (
        company_id IN (
            SELECT company_id FROM company_users WHERE user_id = auth.uid()
        )
    );

CREATE POLICY "NGOs can view their assignments"
    ON document_assignments
    FOR SELECT
    USING (
        ngo_id IN (
            SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid()
        )
    );

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_document_assignments_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update updated_at
DROP TRIGGER IF EXISTS update_document_assignments_timestamp ON document_assignments;
CREATE TRIGGER update_document_assignments_timestamp
    BEFORE UPDATE ON document_assignments
    FOR EACH ROW
    EXECUTE FUNCTION update_document_assignments_updated_at();

-- Add comments for documentation
COMMENT ON TABLE document_assignments IS 'Stores explicit document assignments to specific entities or NGOs';

-- Also add an assignment_id to document_uploads so we can link an upload directly to an assignment
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'document_uploads' AND column_name = 'assignment_id') THEN
        ALTER TABLE document_uploads ADD COLUMN assignment_id UUID REFERENCES document_assignments(id) ON DELETE CASCADE;
    END IF;
END $$;
