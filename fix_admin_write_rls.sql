-- ============================================================================
-- FIX: Comprehensive Admin Write Access RLS Policies
-- ============================================================================
-- This script adds FOR ALL policies for Admin users on all key tables
-- to allow them to manage data when impersonating companies.
-- ============================================================================

DO $$
DECLARE
    table_name text;
    tables text[] := ARRAY[
        'companies',
        'company_entities',
        'company_admin_expenses',
        'foundation_contributions',
        'projects',
        'ngos',
        'fund_disbursements',
        'document_assignments',
        'project_ngos',
        'project_metrics',
        'project_metrics_progress',
        'project_expenditures',
        'document_uploads'
    ];
BEGIN
    FOREACH table_name IN ARRAY tables LOOP
        -- Drop existing admin write policies if they exist to avoid duplicates
        EXECUTE format('DROP POLICY IF EXISTS "Admin users can manage all %I" ON %I;', table_name, table_name);
        
        -- Create the ALL (SELECT, INSERT, UPDATE, DELETE) policy for admins
        -- This checks the profiles table case-insensitively for the 'admin' role.
        EXECUTE format('
            CREATE POLICY "Admin users can manage all %I"
                ON %I FOR ALL
                TO authenticated
                USING (
                    EXISTS (
                        SELECT 1 FROM profiles
                        WHERE profiles.id = auth.uid()
                        AND LOWER(profiles.role) LIKE ''%%admin%%''
                    )
                )
                WITH CHECK (
                    EXISTS (
                        SELECT 1 FROM profiles
                        WHERE profiles.id = auth.uid()
                        AND LOWER(profiles.role) LIKE ''%%admin%%''
                    )
                );
        ', table_name, table_name);
        
        RAISE NOTICE 'Created Admin FOR ALL RLS policy for table: %', table_name;
    END LOOP;
END $$;
