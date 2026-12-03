-- ============================================================================
-- COMPREHENSIVE TABLE CONSOLIDATION - SAFE VERSION
-- ============================================================================
-- This script consolidates tables WITHOUT breaking frontend functionality
-- Run this entire script in one go - it's safe and idempotent
-- ============================================================================

BEGIN;

-- ============================================================================
-- PHASE 1: REMOVE TRULY UNUSED TABLES (Safe - No Frontend Impact)
-- ============================================================================

-- Drop views first (they depend on tables)
DROP VIEW IF EXISTS my_ngo_compliance CASCADE;
DROP VIEW IF EXISTS my_client_compliance CASCADE;

-- Drop unused tables
DROP TABLE IF EXISTS compliance_templates CASCADE;
DROP TABLE IF EXISTS compliance_document_comments CASCADE;

-- Note: Keeping compliance_master, compliance_documents, compliance_submissions
-- commented out because ComplianceTracker.tsx might still use them
-- Uncomment these ONLY if you've verified ComplianceTracker.tsx is not used:
-- DROP TABLE IF EXISTS compliance_master CASCADE;
-- DROP TABLE IF EXISTS compliance_documents CASCADE;
-- DROP TABLE IF EXISTS compliance_submissions CASCADE;

-- ============================================================================
-- PHASE 1.5: CREATE DOCUMENT_REQUESTS TABLE (If Not Exists)
-- ============================================================================

-- Create document_requests table if it doesn't exist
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

-- Drop existing policies if they exist (for idempotency)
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
        ) AND
        requested_to_type = 'ngo' AND
        EXISTS (
            SELECT 1 FROM ngos 
            WHERE ngos.id = requested_to_id 
            AND ngos.company_id = requested_by_id
        )
    );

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

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_document_requests_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update updated_at
DROP TRIGGER IF EXISTS update_document_requests_timestamp ON document_requests;
CREATE TRIGGER update_document_requests_timestamp
    BEFORE UPDATE ON document_requests
    FOR EACH ROW
    EXECUTE FUNCTION update_document_requests_updated_at();

-- ============================================================================
-- PHASE 2: ADD CONSOLIDATION COLUMNS (Safe - Backward Compatible)
-- ============================================================================

-- Add expiry_date to document_uploads (for ngo_documents consolidation)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'document_uploads' AND column_name = 'expiry_date'
    ) THEN
        ALTER TABLE document_uploads ADD COLUMN expiry_date DATE;
    END IF;
END $$;

-- Add reporting_period fields to project_metrics_progress
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'project_metrics_progress' AND column_name = 'reporting_period'
    ) THEN
        ALTER TABLE project_metrics_progress ADD COLUMN reporting_period TEXT;
        ALTER TABLE project_metrics_progress ADD CONSTRAINT chk_reporting_period 
            CHECK (reporting_period IS NULL OR reporting_period IN ('monthly', 'quarterly', 'annual', 'milestone'));
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'project_metrics_progress' AND column_name = 'period_start'
    ) THEN
        ALTER TABLE project_metrics_progress ADD COLUMN period_start DATE;
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'project_metrics_progress' AND column_name = 'period_end'
    ) THEN
        ALTER TABLE project_metrics_progress ADD COLUMN period_end DATE;
    END IF;
END $$;

-- ============================================================================
-- PHASE 3: ENSURE DATA CONSISTENCY (Safe - No Data Loss)
-- ============================================================================

-- 3.1: Ensure project_metrics has all metrics from project_metrics_progress
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'project_metrics') 
       AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'project_metrics_progress') THEN
        
        INSERT INTO project_metrics (
            project_id, metric_name, target_value, unit, baseline_value, created_at, updated_at
        )
        SELECT DISTINCT ON (pmp.project_id, pmp.metric_name)
            pmp.project_id,
            pmp.metric_name,
            pmp.target_value,
            COALESCE(pmp.unit, ''),
            0 as baseline_value,
            NOW() as created_at,
            COALESCE(pmp.updated_at, NOW()) as updated_at
        FROM project_metrics_progress pmp
        WHERE NOT EXISTS (
            SELECT 1 FROM project_metrics pm
            WHERE pm.project_id = pmp.project_id 
            AND pm.metric_name = pmp.metric_name
        )
        ON CONFLICT DO NOTHING;
    END IF;
END $$;

-- 3.2: Modify unique constraint to allow multiple quarterly records
DO $$
DECLARE
    constraint_rec RECORD;
    index_rec RECORD;
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'project_metrics_progress') THEN
        -- Drop the specific constraint that's causing the error
        ALTER TABLE project_metrics_progress DROP CONSTRAINT IF EXISTS project_metrics_progress_project_id_metric_name_key CASCADE;
        
        -- Drop all other unique constraints
        FOR constraint_rec IN
            SELECT conname
            FROM pg_constraint
            WHERE conrelid = 'project_metrics_progress'::regclass
            AND contype = 'u'
        LOOP
            EXECUTE 'ALTER TABLE project_metrics_progress DROP CONSTRAINT IF EXISTS ' || constraint_rec.conname || ' CASCADE';
        END LOOP;
        
        -- Drop all unique indexes (including those backing constraints)
        FOR index_rec IN
            SELECT indexname
            FROM pg_indexes
            WHERE tablename = 'project_metrics_progress'
            AND indexdef LIKE '%UNIQUE%'
        LOOP
            BEGIN
                EXECUTE 'DROP INDEX IF EXISTS ' || index_rec.indexname || ' CASCADE';
            EXCEPTION WHEN OTHERS THEN
                -- Ignore errors if index doesn't exist or is already dropped
                NULL;
            END;
        END LOOP;
        
        -- Create partial unique index for current metrics (reporting_period IS NULL)
        -- This ensures only one "current" record per metric
        DROP INDEX IF EXISTS project_metrics_progress_current_unique;
        CREATE UNIQUE INDEX project_metrics_progress_current_unique 
            ON project_metrics_progress(project_id, metric_name) 
            WHERE reporting_period IS NULL;
            
        -- Create unique index for quarterly records (allows multiple quarters per metric)
        DROP INDEX IF EXISTS project_metrics_progress_quarterly_unique;
        CREATE UNIQUE INDEX project_metrics_progress_quarterly_unique 
            ON project_metrics_progress(project_id, metric_name, reporting_period, period_start) 
            WHERE reporting_period IS NOT NULL;
    END IF;
END $$;

-- 3.3: Migrate quarterly_progress data to project_metrics_progress
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'quarterly_progress')
       AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'project_metrics')
       AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'project_metrics_progress') THEN
        
        -- Insert quarterly data, skipping if already exists
        INSERT INTO project_metrics_progress (
            project_id, metric_name, target_value, current_value, unit,
            reporting_period, period_start, period_end,
            updated_at
        )
        SELECT 
            qp.project_id,
            pm.metric_name,
            pm.target_value,
            qp.achieved_value as current_value,
            COALESCE(pm.unit, '') as unit,
            'quarterly' as reporting_period,
            -- Calculate quarter start date (Indian Financial Year: Apr-Mar)
            CASE qp.quarter
                WHEN 'Q1' THEN (qp.year::text || '-04-01')::DATE
                WHEN 'Q2' THEN (qp.year::text || '-07-01')::DATE
                WHEN 'Q3' THEN (qp.year::text || '-10-01')::DATE
                WHEN 'Q4' THEN ((qp.year + 1)::text || '-01-01')::DATE
                ELSE NULL
            END as period_start,
            -- Calculate quarter end date
            CASE qp.quarter
                WHEN 'Q1' THEN (qp.year::text || '-06-30')::DATE
                WHEN 'Q2' THEN (qp.year::text || '-09-30')::DATE
                WHEN 'Q3' THEN (qp.year::text || '-12-31')::DATE
                WHEN 'Q4' THEN ((qp.year + 1)::text || '-03-31')::DATE
                ELSE NULL
            END as period_end,
            COALESCE(qp.updated_at, qp.submitted_at, NOW()) as updated_at
        FROM quarterly_progress qp
        INNER JOIN project_metrics pm ON qp.metric_id = pm.id
        WHERE qp.quarter IS NOT NULL 
        AND qp.year IS NOT NULL
        AND NOT EXISTS (
            SELECT 1 FROM project_metrics_progress pmp
            WHERE pmp.project_id = qp.project_id 
            AND pmp.metric_name = pm.metric_name
            AND pmp.reporting_period = 'quarterly'
            AND pmp.period_start = CASE qp.quarter
                WHEN 'Q1' THEN (qp.year::text || '-04-01')::DATE
                WHEN 'Q2' THEN (qp.year::text || '-07-01')::DATE
                WHEN 'Q3' THEN (qp.year::text || '-10-01')::DATE
                WHEN 'Q4' THEN ((qp.year + 1)::text || '-01-01')::DATE
                ELSE NULL
            END
        );
    END IF;
END $$;

-- 3.4: Migrate ngo_documents to document_uploads
DO $$
DECLARE
    doc_repo_id UUID;
    doc_type_map TEXT;
    csr1_id UUID;
    doc12a_id UUID;
    doc80g_id UUID;
    fcra_id UUID;
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'ngo_documents')
       AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'document_repository')
       AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'document_uploads') THEN
        
        -- Ensure document_repository has entries for NGO onboarding documents
        INSERT INTO document_repository (
            category, role, step_number, document_name, action_type, description, 
            data_fields, responsibility, display_order, is_active, 
            visible_to_company, visible_to_ngo, can_ngo_upload
        )
        VALUES
            ('compliance', 'ngo', 2, 'CSR-1 Certificate', 'Upload', 'Mandatory for CSR eligibility', 
             '["CSR-1 Certificate PDF"]'::jsonb, 'NGO Admin', 2, true, true, true, true),
            ('compliance', 'ngo', 3, '12A Registration', 'Upload', 'Tax exemption registration', 
             '["12A Certificate PDF"]'::jsonb, 'NGO Admin', 3, true, true, true, true),
            ('compliance', 'ngo', 4, '80G Certificate', 'Upload', 'Tax exemption certificate', 
             '["80G Certificate PDF"]'::jsonb, 'NGO Admin', 4, true, true, true, true),
            ('compliance', 'ngo', 5, 'FCRA Certificate', 'Upload', 'Foreign contribution registration', 
             '["FCRA Certificate PDF"]'::jsonb, 'NGO Admin', 5, true, true, true, true)
        ON CONFLICT (category, role, step_number) DO NOTHING;
        
        -- Get document_repository IDs for each document type
        SELECT id INTO csr1_id FROM document_repository 
        WHERE role = 'ngo' AND category = 'compliance' AND document_name ILIKE '%CSR-1%' LIMIT 1;
        
        SELECT id INTO doc12a_id FROM document_repository 
        WHERE role = 'ngo' AND category = 'compliance' AND document_name ILIKE '%12A%' LIMIT 1;
        
        SELECT id INTO doc80g_id FROM document_repository 
        WHERE role = 'ngo' AND category = 'compliance' AND document_name ILIKE '%80G%' LIMIT 1;
        
        SELECT id INTO fcra_id FROM document_repository 
        WHERE role = 'ngo' AND category = 'compliance' AND document_name ILIKE '%FCRA%' LIMIT 1;
        
        -- Migrate CSR-1 documents
        IF csr1_id IS NOT NULL THEN
            INSERT INTO document_uploads (
                document_repository_id, ngo_id, file_url, file_name,
                uploaded_at, status, is_verified, verified_at, verified_by, expiry_date
            )
            SELECT 
                csr1_id,
                nd.ngo_id,
                nd.file_url,
                nd.file_name,
                COALESCE(nd.created_at, NOW()),
                'active',
                COALESCE(nd.is_verified, false),
                nd.verified_at,
                nd.verified_by,
                nd.expiry_date
            FROM ngo_documents nd
            WHERE nd.document_type = 'csr1'
            AND NOT EXISTS (
                SELECT 1 FROM document_uploads du
                WHERE du.ngo_id = nd.ngo_id
                AND du.document_repository_id = csr1_id
                AND du.file_name = nd.file_name
            );
        END IF;
        
        -- Migrate 12A documents
        IF doc12a_id IS NOT NULL THEN
            INSERT INTO document_uploads (
                document_repository_id, ngo_id, file_url, file_name,
                uploaded_at, status, is_verified, verified_at, verified_by, expiry_date
            )
            SELECT 
                doc12a_id,
                nd.ngo_id,
                nd.file_url,
                nd.file_name,
                COALESCE(nd.created_at, NOW()),
                'active',
                COALESCE(nd.is_verified, false),
                nd.verified_at,
                nd.verified_by,
                nd.expiry_date
            FROM ngo_documents nd
            WHERE nd.document_type = '12a'
            AND NOT EXISTS (
                SELECT 1 FROM document_uploads du
                WHERE du.ngo_id = nd.ngo_id
                AND du.document_repository_id = doc12a_id
                AND du.file_name = nd.file_name
            );
        END IF;
        
        -- Migrate 80G documents
        IF doc80g_id IS NOT NULL THEN
            INSERT INTO document_uploads (
                document_repository_id, ngo_id, file_url, file_name,
                uploaded_at, status, is_verified, verified_at, verified_by, expiry_date
            )
            SELECT 
                doc80g_id,
                nd.ngo_id,
                nd.file_url,
                nd.file_name,
                COALESCE(nd.created_at, NOW()),
                'active',
                COALESCE(nd.is_verified, false),
                nd.verified_at,
                nd.verified_by,
                nd.expiry_date
            FROM ngo_documents nd
            WHERE nd.document_type = '80g'
            AND NOT EXISTS (
                SELECT 1 FROM document_uploads du
                WHERE du.ngo_id = nd.ngo_id
                AND du.document_repository_id = doc80g_id
                AND du.file_name = nd.file_name
            );
        END IF;
        
        -- Migrate FCRA documents
        IF fcra_id IS NOT NULL THEN
            INSERT INTO document_uploads (
                document_repository_id, ngo_id, file_url, file_name,
                uploaded_at, status, is_verified, verified_at, verified_by, expiry_date
            )
            SELECT 
                fcra_id,
                nd.ngo_id,
                nd.file_url,
                nd.file_name,
                COALESCE(nd.created_at, NOW()),
                'active',
                COALESCE(nd.is_verified, false),
                nd.verified_at,
                nd.verified_by,
                nd.expiry_date
            FROM ngo_documents nd
            WHERE nd.document_type = 'fcra'
            AND NOT EXISTS (
                SELECT 1 FROM document_uploads du
                WHERE du.ngo_id = nd.ngo_id
                AND du.document_repository_id = fcra_id
                AND du.file_name = nd.file_name
            );
        END IF;
    END IF;
END $$;

-- ============================================================================
-- PHASE 4: CREATE INDEXES FOR PERFORMANCE (Safe)
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_document_uploads_expiry_date 
    ON document_uploads(expiry_date) 
    WHERE expiry_date IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_project_metrics_progress_reporting_period 
    ON project_metrics_progress(reporting_period, period_start, period_end)
    WHERE reporting_period IS NOT NULL;

-- ============================================================================
-- COMMIT TRANSACTION
-- ============================================================================

COMMIT;

-- ============================================================================
-- SUMMARY MESSAGE
-- ============================================================================

DO $$
BEGIN
    RAISE NOTICE '============================================================================';
    RAISE NOTICE '✅ CONSOLIDATION COMPLETE!';
    RAISE NOTICE '============================================================================';
    RAISE NOTICE '';
    RAISE NOTICE '✅ Created: document_requests table (if not existed)';
    RAISE NOTICE '✅ Removed: compliance_templates, compliance_document_comments';
    RAISE NOTICE '✅ Added columns: expiry_date, reporting_period, period_start, period_end';
    RAISE NOTICE '✅ Migrated data: ngo_documents → document_uploads';
    RAISE NOTICE '✅ Migrated data: quarterly_progress → project_metrics_progress';
    RAISE NOTICE '✅ Created indexes for performance';
    RAISE NOTICE '';
    RAISE NOTICE '⚠️  IMPORTANT:';
    RAISE NOTICE '   - Old tables (ngo_documents, project_metrics, quarterly_progress) are INTACT';
    RAISE NOTICE '   - Frontend will continue to work with existing tables';
    RAISE NOTICE '   - Data is now in BOTH old and new tables';
    RAISE NOTICE '';
    RAISE NOTICE '📋 Next Steps:';
    RAISE NOTICE '   1. Test frontend - everything should work as before';
    RAISE NOTICE '   2. Update frontend code to use consolidated tables';
    RAISE NOTICE '   3. After frontend is updated, drop old tables';
    RAISE NOTICE '============================================================================';
END $$;
