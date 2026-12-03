UPDATE document_repository
SET role = 'foundation'
WHERE document_name IN (
    'CSR 1 Certificate',
    '12 A Certificate',
    '80G Certificate',
    'Registration Certificate',
    'AOA',
    'Pan Card',
    'MOA'
) AND role = 'company';
