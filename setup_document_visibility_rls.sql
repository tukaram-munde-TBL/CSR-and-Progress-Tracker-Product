-- ============================================================================
-- RLS Policies for document_repository_ngo_visibility table
-- ============================================================================
-- This script sets up Row Level Security policies to allow companies to
-- manage document visibility and NGOs to view their accessible documents.
-- ============================================================================

DO $$
BEGIN
    -- Enable RLS on the table
    ALTER TABLE document_repository_ngo_visibility ENABLE ROW LEVEL SECURITY;

    -- Drop existing policies if they exist
    DROP POLICY IF EXISTS "Company users can view their document visibility" ON document_repository_ngo_visibility;
    DROP POLICY IF EXISTS "Company users can manage their document visibility" ON document_repository_ngo_visibility;
    DROP POLICY IF EXISTS "NGO users can view their accessible documents" ON document_repository_ngo_visibility;

    -- Company users can view visibility settings for their company's documents
    CREATE POLICY "Company users can view their document visibility"
        ON document_repository_ngo_visibility
        FOR SELECT
        USING (
            company_id IN (
                SELECT company_id FROM company_users WHERE user_id = auth.uid()
            )
        );

    -- Company users can manage (INSERT, UPDATE, DELETE) visibility for their company's documents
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

    -- NGO users can view visibility settings for documents they have access to
    CREATE POLICY "NGO users can view their accessible documents"
        ON document_repository_ngo_visibility
        FOR SELECT
        USING (
            ngo_id IN (
                SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid()
            ) AND is_visible = TRUE
        );

    RAISE NOTICE '============================================================================';
    RAISE NOTICE '✅ RLS policies for document_repository_ngo_visibility created successfully!';
    RAISE NOTICE '============================================================================';
END $$;

-- Create or replace the trigger function for updated_at
CREATE OR REPLACE FUNCTION update_document_visibility_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create the trigger if it doesn't exist
DROP TRIGGER IF EXISTS document_visibility_updated_at ON document_repository_ngo_visibility;
CREATE TRIGGER document_visibility_updated_at
    BEFORE UPDATE ON document_repository_ngo_visibility
    FOR EACH ROW
    EXECUTE FUNCTION update_document_visibility_updated_at();


