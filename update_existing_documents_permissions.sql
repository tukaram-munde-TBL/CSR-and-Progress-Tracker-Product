-- Update all existing compliance document templates to have correct upload & view permissions based on their role
UPDATE document_repository
SET 
  can_company_upload = (role = 'company'),
  can_ngo_upload = (role = 'ngo'),
  visible_to_company = true,
  visible_to_ngo = true
WHERE category = 'compliance';
