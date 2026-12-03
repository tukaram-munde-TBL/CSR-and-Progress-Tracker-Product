-- ============================================================================
-- OPTIONAL: Drop All Tables Script
-- ============================================================================
-- Run this ONLY if you want to start with a completely fresh database
-- WARNING: This will delete ALL data!
-- ============================================================================

-- Drop tables in reverse order of dependencies
DROP TABLE IF EXISTS compliance_document_comments CASCADE;
DROP TABLE IF EXISTS compliance_documents CASCADE;
DROP TABLE IF EXISTS utilization_certificates CASCADE;
DROP TABLE IF EXISTS calendar_events CASCADE;
DROP TABLE IF EXISTS project_milestones CASCADE;
DROP TABLE IF EXISTS project_closure CASCADE;
DROP TABLE IF EXISTS reports CASCADE;
DROP TABLE IF EXISTS kpi_reports CASCADE;
DROP TABLE IF EXISTS fund_disbursements CASCADE;
DROP TABLE IF EXISTS fund_requests CASCADE;
DROP TABLE IF EXISTS project_metrics_progress CASCADE;
DROP TABLE IF EXISTS project_checklists CASCADE;
DROP TABLE IF EXISTS project_ngos CASCADE;
DROP TABLE IF EXISTS projects CASCADE;
DROP TABLE IF EXISTS ngo_documents CASCADE;
DROP TABLE IF EXISTS ngo_users CASCADE;
DROP TABLE IF EXISTS ngos CASCADE;
DROP TABLE IF EXISTS ngo_invitations CASCADE;
DROP TABLE IF EXISTS client_users CASCADE;
DROP TABLE IF EXISTS profiles CASCADE;
DROP TABLE IF EXISTS companies CASCADE;

-- Drop functions
DROP FUNCTION IF EXISTS update_updated_at_column() CASCADE;
DROP FUNCTION IF EXISTS create_ngo_user_on_invitation_accept() CASCADE;
DROP FUNCTION IF EXISTS get_user_company_id() CASCADE;
DROP FUNCTION IF EXISTS get_user_ngo_id() CASCADE;
DROP FUNCTION IF EXISTS get_ngo_company_id(UUID) CASCADE;

-- Note: RLS policies will be automatically dropped when tables are dropped
-- Note: Indexes will be automatically dropped when tables are dropped

