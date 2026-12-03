-- Fix document visibility - make all documents visible to both company and NGO
-- This ensures both can see all documents in their respective repositories

-- Update all company documents to be visible to both
UPDATE document_repository 
SET visible_to_company = TRUE, 
    visible_to_ngo = TRUE
WHERE role = 'company';

-- Update all NGO documents to be visible to both
UPDATE document_repository 
SET visible_to_company = TRUE, 
    visible_to_ngo = TRUE
WHERE role = 'ngo';

-- Ensure upload permissions are correct
-- Company can upload their own documents
UPDATE document_repository 
SET can_company_upload = TRUE,
    can_ngo_upload = FALSE
WHERE role = 'company';

-- NGO can upload their own documents
UPDATE document_repository 
SET can_company_upload = FALSE,
    can_ngo_upload = TRUE
WHERE role = 'ngo';

-- For shared documents (MoU, Fund Requests, UC, SoE), both can view but only NGO uploads
UPDATE document_repository 
SET visible_to_company = TRUE, 
    visible_to_ngo = TRUE,
    can_company_upload = FALSE,
    can_ngo_upload = TRUE
WHERE document_name LIKE '%MoU%' 
   OR document_name LIKE '%Fund Request%' 
   OR document_name LIKE '%UC%' 
   OR document_name LIKE '%SoE%'
   OR document_name LIKE '%Utilisation%';

