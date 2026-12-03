-- ============================================================================
-- Comprehensive Admin RLS Policies for All Dashboard Tables
-- ============================================================================
-- This script ensures Admin users can read from all necessary tables 
-- when impersonating a company to view the dashboard.
-- ============================================================================

DO $$
DECLARE
    table_name text;
    tables text[] := ARRAY[
        'projects',
        'ngos',
        'company_entities',
        'document_assignments',
        'company_admin_expenses',
        'foundation_contributions',
        'project_ngos',
        'project_metrics',
        'project_metrics_progress',
        'project_expenditures',
        'fund_disbursements',
        'document_uploads'
    ];
BEGIN
    FOREACH table_name IN ARRAY tables LOOP
        -- Drop if exists to avoid conflicts
        EXECUTE format('DROP POLICY IF EXISTS "Admin users can view all %I" ON %I;', table_name, table_name);
        
        -- Create the permissive SELECT policy for admins
        EXECUTE format('
            CREATE POLICY "Admin users can view all %I"
                ON %I FOR SELECT
                USING (
                    EXISTS (
                        SELECT 1 FROM profiles
                        WHERE profiles.id = auth.uid()
                        AND LOWER(profiles.role) LIKE ''%%admin%%''
                    )
                );
        ', table_name, table_name);
        
        RAISE NOTICE 'Created Admin RLS policy for table: %', table_name;
    END LOOP;
END $$;
