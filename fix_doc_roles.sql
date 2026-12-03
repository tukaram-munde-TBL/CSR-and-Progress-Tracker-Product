-- Fix Document Repository Roles & Schema (Foolproof Version)
-- Drops the restrictive unique constraint so we never get collision errors!

ALTER TABLE document_repository DROP CONSTRAINT IF EXISTS document_repository_role_check;
ALTER TABLE document_repository ADD CONSTRAINT document_repository_role_check CHECK (role IN ('company', 'ngo', 'foundation'));

-- Drop the unique constraint that is blocking the updates
ALTER TABLE document_repository DROP CONSTRAINT IF EXISTS document_repository_category_role_step_number_key;
ALTER TABLE document_repository DROP CONSTRAINT IF EXISTS document_repository_category_role_step_number_key1;

-- 1. Foundation Documents (Compliance)
UPDATE document_repository 
SET role = 'foundation'
WHERE role != 'foundation' 
  AND (document_name ILIKE '%CSR 1 Certificate%'
   OR document_name ILIKE '%80G%'
   OR document_name ILIKE '%12A%'
   OR document_name ILIKE '%FCRA%'
   OR document_name ILIKE '%AOA%'
   OR document_name ILIKE '%MOA%');

-- 2. NGO Documents (Compliance, Finance, Impact)
UPDATE document_repository 
SET role = 'ngo'
WHERE role != 'ngo'
  AND (document_name ILIKE '%Proposal From NGO%'
   OR document_name ILIKE '%MoU With NGO%'
   OR document_name ILIKE '%NGO%'
   OR document_name ILIKE '%Due Diligence%'
   OR document_name ILIKE '%Utilization Certificate%'
   OR document_name ILIKE '%UC-Audited%'
   OR document_name ILIKE '%Tranche%'
   OR document_name ILIKE '%Baseline Data%'
   OR document_name ILIKE '%Fund Request Submission%'
   OR document_name ILIKE '%Fund Receipt Acknowledgement%'
   OR document_name ILIKE '%Impact Assessment Report%'
   OR document_name ILIKE '%Variance Explanation%'
   OR document_name ILIKE '%Photo & Story%'
   OR document_name ILIKE '%Audit Report%');

-- 3. Company Documents (Compliance, Finance, Impact)
UPDATE document_repository 
SET role = 'company'
WHERE role != 'company'
  AND (document_name ILIKE '%CSR-2 Form%'
   OR document_name ILIKE '%CSR Committee%'
   OR document_name ILIKE '%Board Resolution%'
   OR document_name ILIKE '%CSR Policy%'
   OR document_name ILIKE '%Fund Request Letter%'
   OR document_name ILIKE '%Fund Release%'
   OR document_name ILIKE '%Fund Request Review%'
   OR document_name ILIKE '%KPI Framework%'
   OR document_name ILIKE '%Budget Approval%'
   OR document_name ILIKE '%CSR Mandate%');
