-- Add RLS policy to allow company users to insert project_expenditures
-- This is needed when company approves UC certificates

-- Drop existing policy if it exists
DROP POLICY IF EXISTS "Companies can insert expenditures for their projects" ON project_expenditures;

-- Create policy for companies to insert expenditures
CREATE POLICY "Companies can insert expenditures for their projects"
    ON project_expenditures FOR INSERT
    TO authenticated
    WITH CHECK (
        project_id IN (
            SELECT id FROM projects 
            WHERE company_id = (
                SELECT company_id FROM company_users 
                WHERE user_id = auth.uid() 
                LIMIT 1
            )
        )
    );

