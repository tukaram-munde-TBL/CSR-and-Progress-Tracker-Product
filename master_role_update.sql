-- Update Foundation Documents
UPDATE document_repository
SET role = 'foundation'
WHERE role = 'company' AND document_name IN (
    'CSR 1 Certificate',
    '12 A Certificate',
    '80G Certificate',
    'Registration Certificate',
    'AOA',
    'Pan Card',
    'MOA'
);

-- Note: The rest of the 'company' documents will naturally remain as 'company'
-- (Impact Report, MoU With NGO Partner, Board Resolutions, Proposal From NGO Partner, UC-Audited, Fund Request Letter, CSR Policy, CSR-2 Form)

-- Note: All 'ngo' documents remain exactly as they are.
