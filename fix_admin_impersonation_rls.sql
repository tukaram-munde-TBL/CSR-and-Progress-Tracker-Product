-- Fix RLS for Admin Impersonation
-- Allows CSR Admins to view all data across all tables when using the "View as Company" feature.

-- 1. Helper Function to check if user is admin
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM profiles 
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Projects
DROP POLICY IF EXISTS "Admins can view all projects" ON projects;
CREATE POLICY "Admins can view all projects" ON projects FOR SELECT USING (is_admin());

-- 3. NGOs
DROP POLICY IF EXISTS "Admins can view all ngos" ON ngos;
CREATE POLICY "Admins can view all ngos" ON ngos FOR SELECT USING (is_admin());

-- 4. Company Entities
DROP POLICY IF EXISTS "Admins can view all company_entities" ON company_entities;
CREATE POLICY "Admins can view all company_entities" ON company_entities FOR SELECT USING (is_admin());

-- 5. Document Assignments
DROP POLICY IF EXISTS "Admins can view all document_assignments" ON document_assignments;
CREATE POLICY "Admins can view all document_assignments" ON document_assignments FOR SELECT USING (is_admin());

-- 6. Company Admin Expenses
DROP POLICY IF EXISTS "Admins can view all company_admin_expenses" ON company_admin_expenses;
CREATE POLICY "Admins can view all company_admin_expenses" ON company_admin_expenses FOR SELECT USING (is_admin());

-- 7. Foundation Contributions
DROP POLICY IF EXISTS "Admins can view all foundation_contributions" ON foundation_contributions;
CREATE POLICY "Admins can view all foundation_contributions" ON foundation_contributions FOR SELECT USING (is_admin());


-- 9. Fund Requests
DROP POLICY IF EXISTS "Admins can view all fund_requests" ON fund_requests;
CREATE POLICY "Admins can view all fund_requests" ON fund_requests FOR SELECT USING (is_admin());

-- 10. Fund Disbursements
DROP POLICY IF EXISTS "Admins can view all fund_disbursements" ON fund_disbursements;
CREATE POLICY "Admins can view all fund_disbursements" ON fund_disbursements FOR SELECT USING (is_admin());

-- 11. Utilization Certificates
DROP POLICY IF EXISTS "Admins can view all utilization_certificates" ON utilization_certificates;
CREATE POLICY "Admins can view all utilization_certificates" ON utilization_certificates FOR SELECT USING (is_admin());

-- 12. Document Uploads
DROP POLICY IF EXISTS "Admins can view all document_uploads" ON document_uploads;
CREATE POLICY "Admins can view all document_uploads" ON document_uploads FOR SELECT USING (is_admin());
