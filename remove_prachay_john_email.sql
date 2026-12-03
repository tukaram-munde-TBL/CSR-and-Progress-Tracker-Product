-- Remove the incorrect email 'john@gmail.com' from Prachay Foundation
UPDATE companies
SET csr_contact = csr_contact - 'email'
WHERE name ILIKE '%Prachay%' 
  AND csr_contact->>'email' = 'john@gmail.com';
