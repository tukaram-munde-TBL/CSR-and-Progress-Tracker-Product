-- ============================================================================
-- Migration Script: Rename "client" to "company" in database
-- ============================================================================
-- This script safely renames client_users to company_users and client_id to company_id
-- It checks for column existence before renaming to avoid errors
-- ============================================================================

-- 1. Rename client_users table to company_users (if it exists)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'client_users') THEN
        ALTER TABLE client_users RENAME TO company_users;
        RAISE NOTICE 'Renamed client_users to company_users';
    ELSE
        RAISE NOTICE 'Table client_users does not exist, skipping rename';
    END IF;
END $$;

-- 2. Rename client_id column to company_id in company_users (if column exists)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'company_users' AND column_name = 'client_id'
    ) THEN
        ALTER TABLE company_users RENAME COLUMN client_id TO company_id;
        RAISE NOTICE 'Renamed client_id to company_id in company_users';
    ELSE
        RAISE NOTICE 'Column client_id does not exist in company_users, skipping rename';
    END IF;
END $$;

-- 3. Rename client_id to company_id in projects table (if column exists)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'projects' AND column_name = 'client_id'
    ) THEN
        ALTER TABLE projects RENAME COLUMN client_id TO company_id;
        RAISE NOTICE 'Renamed client_id to company_id in projects';
    ELSE
        RAISE NOTICE 'Column client_id does not exist in projects (may already be company_id), skipping rename';
    END IF;
END $$;

-- 4. fund_requests table doesn't have client_id/company_id (it uses project_id instead)
-- No migration needed for this table

-- 5. Rename client_id to company_id in compliance_documents table (if column exists)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'compliance_documents' AND column_name = 'client_id'
    ) THEN
        ALTER TABLE compliance_documents RENAME COLUMN client_id TO company_id;
        RAISE NOTICE 'Renamed client_id to company_id in compliance_documents';
    ELSE
        RAISE NOTICE 'Column client_id does not exist in compliance_documents (may already be company_id), skipping rename';
    END IF;
END $$;

-- 6. Rename client_id to company_id in compliance_submissions table (if column exists)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'compliance_submissions' AND column_name = 'client_id'
    ) THEN
        ALTER TABLE compliance_submissions RENAME COLUMN client_id TO company_id;
        RAISE NOTICE 'Renamed client_id to company_id in compliance_submissions';
    ELSE
        RAISE NOTICE 'Column client_id does not exist in compliance_submissions (may already be company_id), skipping rename';
    END IF;
END $$;

-- 7. Rename created_by_client_id to created_by_company_id in compliance_templates (if column exists)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'compliance_templates' AND column_name = 'created_by_client_id'
    ) THEN
        ALTER TABLE compliance_templates RENAME COLUMN created_by_client_id TO created_by_company_id;
        RAISE NOTICE 'Renamed created_by_client_id to created_by_company_id in compliance_templates';
    ELSE
        RAISE NOTICE 'Column created_by_client_id does not exist in compliance_templates, skipping rename';
    END IF;
END $$;

-- 8. Update indexes (drop old if exists, create new)
DROP INDEX IF EXISTS idx_client_users_client_id;
CREATE INDEX IF NOT EXISTS idx_company_users_company_id ON company_users(company_id);

-- Only drop these if they exist (they might already be named with company_id)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_projects_client_id') THEN
        DROP INDEX idx_projects_client_id;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_compliance_documents_client_id') THEN
        DROP INDEX idx_compliance_documents_client_id;
    END IF;
END $$;

-- Create indexes with company_id (if they don't already exist)
-- Note: fund_requests doesn't have company_id, so no index needed
CREATE INDEX IF NOT EXISTS idx_projects_company_id ON projects(company_id);
CREATE INDEX IF NOT EXISTS idx_compliance_documents_company_id ON compliance_documents(company_id);

-- 9. Update RLS policies
-- Drop old policies if they exist
DROP POLICY IF EXISTS "Users can view their own company link" ON company_users;
DROP POLICY IF EXISTS "Users can insert their own company link" ON company_users;
DROP POLICY IF EXISTS "Users can view projects in their company" ON projects;
DROP POLICY IF EXISTS "Users can create projects in their company" ON projects;
DROP POLICY IF EXISTS "Users can update projects in their company" ON projects;
DROP POLICY IF EXISTS "Users can view fund requests in their company" ON fund_requests;
DROP POLICY IF EXISTS "Users can view compliance documents in their company" ON compliance_documents;

-- Also drop any old policies that might reference client_users
DROP POLICY IF EXISTS "Users can view their own client link" ON company_users;
DROP POLICY IF EXISTS "Users can insert their own client link" ON company_users;

-- Recreate policies with company_id
CREATE POLICY "Users can view their own company link" ON company_users
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own company link" ON company_users
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view projects in their company" ON projects
    FOR SELECT USING (
        company_id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid())
    );

CREATE POLICY "Users can create projects in their company" ON projects
    FOR INSERT WITH CHECK (
        company_id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid())
    );

CREATE POLICY "Users can update projects in their company" ON projects
    FOR UPDATE USING (
        company_id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid())
    );

-- Note: fund_requests doesn't have company_id, it uses project_id
-- RLS policies for fund_requests are handled via project relationships

CREATE POLICY "Users can view compliance documents in their company" ON compliance_documents
    FOR SELECT USING (
        company_id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid())
    );

-- 10. Update helper function
CREATE OR REPLACE FUNCTION get_user_company_id()
RETURNS UUID AS $$
BEGIN
    RETURN (SELECT company_id FROM company_users WHERE user_id = auth.uid() LIMIT 1);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- Migration Complete
-- ============================================================================
-- Check the results:
SELECT 
    'company_users' as table_name,
    column_name,
    data_type
FROM information_schema.columns
WHERE table_name = 'company_users'
ORDER BY ordinal_position;
