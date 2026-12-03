-- Revert Local Document Repository to Match Production (25 Documents)
-- This script clears out the 77 default templates and replaces them with your exact 25 documents
-- BUT it correctly assigns the roles (NGO/Foundation/Company) so your dashboard works perfectly.

-- 1. Clear existing templates (this will cascade to assignments/uploads in the local test DB)
TRUNCATE TABLE document_repository CASCADE;

-- 2. Insert the 25 custom documents with their CORRECT roles
INSERT INTO document_repository (category, role, step_number, document_name, action_type, description, responsibility) VALUES
-- STEP 1
('compliance', 'ngo', 1, 'Trust Deed', 'Upload', 'NGO Trust Deed', 'NGO Admin'),
('compliance', 'foundation', 1, 'MOA', 'Upload', 'Foundation MOA', 'Foundation Admin'),
('compliance', 'company', 1, 'CSR Policy', 'Upload', 'Company CSR Policy', 'Company Admin'),

-- STEP 2
('compliance', 'ngo', 2, 'Registration Certificate', 'Upload', 'NGO Registration', 'NGO Admin'),
('compliance', 'company', 2, 'Board Resolutions', 'Upload', 'Company Board Resolutions', 'Company Admin'),
('compliance', 'foundation', 2, 'AOA', 'Upload', 'Foundation AOA', 'Foundation Admin'),

-- STEP 3
('compliance', 'foundation', 3, 'Registration Certificate', 'Upload', 'Foundation Registration', 'Foundation Admin'),
('compliance', 'ngo', 3, 'Proposal From NGO Partner', 'Upload', 'Project Proposal from NGO', 'NGO Admin'), -- FIXED ROLE (Was Company)
('compliance', 'ngo', 4, 'Proposal', 'Upload', 'Project Proposal', 'NGO Admin'), -- Shifted step to avoid clash

-- STEP 4
('compliance', 'foundation', 4, 'Pan Card', 'Upload', 'Foundation PAN', 'Foundation Admin'),
('compliance', 'ngo', 5, 'MoU With NGO Partner', 'Upload', 'Signed MoU', 'NGO Admin'), -- FIXED ROLE (Was Company)
('compliance', 'ngo', 6, 'Pan Card', 'Upload', 'NGO PAN', 'NGO Admin'),

-- STEP 5
('compliance', 'ngo', 7, 'CSR 1 Certificate', 'Upload', 'NGO CSR 1', 'NGO Admin'),
('compliance', 'foundation', 5, 'CSR 1 Certificate', 'Upload', 'Foundation CSR 1', 'Foundation Admin'),
('compliance', 'ngo', 8, 'Fund Request Letter', 'Upload', 'Fund Request from NGO', 'NGO Admin'), -- FIXED ROLE (Was Company)

-- STEP 6
('compliance', 'ngo', 9, '12 A Certificate', 'Upload', 'NGO 12A', 'NGO Admin'),
('compliance', 'ngo', 10, 'UC-Audited', 'Upload', 'Audited UC from NGO', 'NGO Finance'), -- FIXED ROLE (Was Company)
('compliance', 'foundation', 6, '12 A Certificate', 'Upload', 'Foundation 12A', 'Foundation Admin'),

-- STEP 7
('compliance', 'ngo', 11, 'Impact Report', 'Upload', 'Project Impact Report', 'NGO Admin'), -- FIXED ROLE (Was Company)
('compliance', 'ngo', 12, '80G Certificate', 'Upload', 'NGO 80G', 'NGO Admin'),
('compliance', 'foundation', 7, '80G Certificate', 'Upload', 'Foundation 80G', 'Foundation Admin'),

-- STEP 8
('compliance', 'ngo', 13, 'Annual Report', 'Upload', 'NGO Annual Report', 'NGO Admin'),
('compliance', 'company', 3, 'CSR-2 Form', 'Upload', 'Company CSR-2', 'Company Admin'),

-- STEP 9 & 10
('compliance', 'ngo', 14, 'Audit Report', 'Upload', 'NGO Audit Report', 'NGO Admin'),
('compliance', 'ngo', 15, 'UC Certificate', 'Upload', 'NGO UC Certificate', 'NGO Finance');
