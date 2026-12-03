-- ============================================================================
-- REMOVE UNUSED/LEGACY TABLES
-- ============================================================================
-- This script removes tables that are no longer used in the application
-- Run this AFTER backing up your database
-- ============================================================================

-- 1. Drop compliance_templates (completely unused)
DROP TABLE IF EXISTS compliance_templates CASCADE;

-- 2. Drop compliance_document_comments (completely unused)
DROP TABLE IF EXISTS compliance_document_comments CASCADE;

-- 3. Drop compliance_master (legacy, replaced by document_repository)
-- Note: Check if ComplianceTracker.tsx is still in use first
DROP TABLE IF EXISTS compliance_master CASCADE;

-- 4. Drop compliance_documents (legacy, replaced by document_uploads)
-- Note: Check if ComplianceTracker.tsx is still in use first
DROP TABLE IF EXISTS compliance_documents CASCADE;

-- 5. Drop compliance_submissions (legacy, replaced by document_uploads)
-- Note: Check if ComplianceTracker.tsx is still in use first
DROP TABLE IF EXISTS compliance_submissions CASCADE;

-- Drop any views that depend on these tables
DROP VIEW IF EXISTS my_ngo_compliance CASCADE;
DROP VIEW IF EXISTS my_client_compliance CASCADE;

