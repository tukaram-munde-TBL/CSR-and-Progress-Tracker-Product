-- Enable RLS
ALTER TABLE company_entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE foundation_contributions ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any
DROP POLICY IF EXISTS "Enable read access for authenticated users to their company entities" ON company_entities;
DROP POLICY IF EXISTS "Enable insert access for authenticated users to their company entities" ON company_entities;
DROP POLICY IF EXISTS "Enable update access for authenticated users to their company entities" ON company_entities;
DROP POLICY IF EXISTS "Enable delete access for authenticated users to their company entities" ON company_entities;

DROP POLICY IF EXISTS "Enable read access for authenticated users for foundation contributions" ON foundation_contributions;
DROP POLICY IF EXISTS "Enable insert access for authenticated users for foundation contributions" ON foundation_contributions;
DROP POLICY IF EXISTS "Enable update access for authenticated users for foundation contributions" ON foundation_contributions;
DROP POLICY IF EXISTS "Enable delete access for authenticated users for foundation contributions" ON foundation_contributions;

-- Policies for company_entities
CREATE POLICY "Enable read access for authenticated users to their company entities"
ON company_entities FOR SELECT
TO authenticated
USING (
  company_id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid()) OR
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'Admin')
);

CREATE POLICY "Enable insert access for authenticated users to their company entities"
ON company_entities FOR INSERT
TO authenticated
WITH CHECK (
  company_id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid()) OR
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'Admin')
);

CREATE POLICY "Enable update access for authenticated users to their company entities"
ON company_entities FOR UPDATE
TO authenticated
USING (
  company_id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid()) OR
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'Admin')
);

CREATE POLICY "Enable delete access for authenticated users to their company entities"
ON company_entities FOR DELETE
TO authenticated
USING (
  company_id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid()) OR
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'Admin')
);

-- Policies for foundation_contributions
CREATE POLICY "Enable read access for authenticated users for foundation contributions"
ON foundation_contributions FOR SELECT
TO authenticated
USING (
  company_id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid()) OR
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'Admin')
);

CREATE POLICY "Enable insert access for authenticated users for foundation contributions"
ON foundation_contributions FOR INSERT
TO authenticated
WITH CHECK (
  company_id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid()) OR
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'Admin')
);

CREATE POLICY "Enable update access for authenticated users for foundation contributions"
ON foundation_contributions FOR UPDATE
TO authenticated
USING (
  company_id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid()) OR
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'Admin')
);

CREATE POLICY "Enable delete access for authenticated users for foundation contributions"
ON foundation_contributions FOR DELETE
TO authenticated
USING (
  company_id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid()) OR
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'Admin')
);
