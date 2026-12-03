-- ============================================================================
-- CONSOLIDATE DOCUMENT REQUESTS INTO EXISTING TABLES
-- ============================================================================
-- Instead of creating a new table, we'll extend document_repository to support
-- custom document requests. This reduces table count and reuses existing infrastructure.
-- ============================================================================

-- Add columns to document_repository for custom requests
ALTER TABLE document_repository 
ADD COLUMN IF NOT EXISTS is_custom_request BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS requested_by_type TEXT CHECK (requested_by_type IN ('company', 'ngo')),
ADD COLUMN IF NOT EXISTS requested_by_id UUID,
ADD COLUMN IF NOT EXISTS requested_to_type TEXT CHECK (requested_to_type IN ('company', 'ngo')),
ADD COLUMN IF NOT EXISTS requested_to_id UUID,
ADD COLUMN IF NOT EXISTS due_date DATE,
ADD COLUMN IF NOT EXISTS priority TEXT DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high')),
ADD COLUMN IF NOT EXISTS request_status TEXT DEFAULT 'pending' CHECK (request_status IN ('pending', 'in_progress', 'completed', 'cancelled'));

-- Create index for faster queries on custom requests
CREATE INDEX IF NOT EXISTS idx_document_repository_custom_requests 
    ON document_repository(is_custom_request, requested_by_id, requested_to_id)
    WHERE is_custom_request = TRUE;

-- Add constraint to ensure custom requests have proper fields
ALTER TABLE document_repository
ADD CONSTRAINT check_custom_request_fields CHECK (
    (is_custom_request = FALSE) OR 
    (is_custom_request = TRUE AND requested_by_type IS NOT NULL AND requested_by_id IS NOT NULL 
     AND requested_to_type IS NOT NULL AND requested_to_id IS NOT NULL)
);

-- Update RLS policies to handle custom requests
-- Companies can view custom requests they created or received
DROP POLICY IF EXISTS "Companies can view custom requests" ON document_repository;
CREATE POLICY "Companies can view custom requests"
    ON document_repository
    FOR SELECT
    USING (
        (is_custom_request = TRUE AND requested_by_type = 'company' AND 
         requested_by_id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid()))
        OR
        (is_custom_request = TRUE AND requested_to_type = 'company' AND 
         requested_to_id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid()))
    );

-- NGOs can view custom requests they created or received
DROP POLICY IF EXISTS "NGOs can view custom requests" ON document_repository;
CREATE POLICY "NGOs can view custom requests"
    ON document_repository
    FOR SELECT
    USING (
        (is_custom_request = TRUE AND requested_by_type = 'ngo' AND 
         requested_by_id IN (SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid()))
        OR
        (is_custom_request = TRUE AND requested_to_type = 'ngo' AND 
         requested_to_id IN (SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid()))
    );

-- Companies can create custom requests to NGOs
DROP POLICY IF EXISTS "Companies can create custom requests" ON document_repository;
CREATE POLICY "Companies can create custom requests"
    ON document_repository
    FOR INSERT
    WITH CHECK (
        is_custom_request = TRUE AND
        requested_by_type = 'company' AND 
        requested_by_id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid()) AND
        requested_to_type = 'ngo' AND
        EXISTS (
            SELECT 1 FROM ngos 
            WHERE ngos.id = requested_to_id 
            AND ngos.company_id = requested_by_id
        )
    );

-- NGOs can create custom requests to companies
DROP POLICY IF EXISTS "NGOs can create custom requests" ON document_repository;
CREATE POLICY "NGOs can create custom requests"
    ON document_repository
    FOR INSERT
    WITH CHECK (
        is_custom_request = TRUE AND
        requested_by_type = 'ngo' AND 
        requested_by_id IN (SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid()) AND
        requested_to_type = 'company' AND
        EXISTS (
            SELECT 1 FROM ngos 
            WHERE ngos.id = requested_by_id 
            AND ngos.company_id = requested_to_id
        )
    );

-- Companies can update custom requests they created
DROP POLICY IF EXISTS "Companies can update custom requests" ON document_repository;
CREATE POLICY "Companies can update custom requests"
    ON document_repository
    FOR UPDATE
    USING (
        is_custom_request = TRUE AND
        requested_by_type = 'company' AND 
        requested_by_id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid())
    );

-- NGOs can update custom requests they created
DROP POLICY IF EXISTS "NGOs can update custom requests" ON document_repository;
CREATE POLICY "NGOs can update custom requests"
    ON document_repository
    FOR UPDATE
    USING (
        is_custom_request = TRUE AND
        requested_by_type = 'ngo' AND 
        requested_by_id IN (SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid())
    );

-- If document_requests table exists, migrate data and drop it
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'document_requests') THEN
        -- Migrate existing data
        INSERT INTO document_repository (
            category, role, step_number, document_name, description,
            is_custom_request, requested_by_type, requested_by_id,
            requested_to_type, requested_to_id, due_date, priority, request_status,
            action_type, responsibility, data_fields, display_order,
            is_active, visible_to_company, visible_to_ngo, can_company_upload, can_ngo_upload
        )
        SELECT 
            dr.category,
            CASE WHEN dr.requested_to_type = 'ngo' THEN 'ngo' ELSE 'company' END as role,
            999 as step_number, -- High number for custom requests
            dr.document_name,
            dr.description,
            TRUE as is_custom_request,
            dr.requested_by_type,
            dr.requested_by_id,
            dr.requested_to_type,
            dr.requested_to_id,
            dr.due_date,
            dr.priority,
            dr.status as request_status,
            'Upload' as action_type,
            CASE WHEN dr.requested_to_type = 'ngo' THEN 'NGO Admin' ELSE 'Company Admin' END as responsibility,
            jsonb_build_array(dr.document_name) as data_fields,
            999 as display_order,
            TRUE as is_active,
            TRUE as visible_to_company,
            TRUE as visible_to_ngo,
            FALSE as can_company_upload,
            CASE WHEN dr.requested_to_type = 'ngo' THEN TRUE ELSE FALSE END as can_ngo_upload
        FROM document_requests dr;
        
        -- Drop the old table
        DROP TABLE IF EXISTS document_requests CASCADE;
    END IF;
END $$;

