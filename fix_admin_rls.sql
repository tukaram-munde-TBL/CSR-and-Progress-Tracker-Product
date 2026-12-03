-- Fix Admin RLS for company_users and profiles
DO $$
DECLARE
    table_name text;
    tables text[] := ARRAY[
        'company_users',
        'profiles'
    ];
BEGIN
    FOREACH table_name IN ARRAY tables LOOP
        EXECUTE format('DROP POLICY IF EXISTS "Admin users can view all %I" ON %I;', table_name, table_name);
        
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
