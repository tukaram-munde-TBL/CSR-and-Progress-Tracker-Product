-- ============================================================================
-- ADD RLS POLICY FOR DOCUMENT REQUESTS IN DOCUMENT_REPOSITORY
-- ============================================================================
-- This allows NGO and Company users to create document_repository entries
-- when responding to document requests
-- ============================================================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "NGOs can create document repository for requests" ON document_repository;
DROP POLICY IF EXISTS "Companies can create document repository for requests" ON document_repository;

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

