-- 1. Create the ENUM types
CREATE TYPE doc_role_enum AS ENUM ('company', 'ngo', 'foundation');
CREATE TYPE doc_responsibility_enum AS ENUM ('Company', 'NGO', 'Foundation', 'company', 'ngo', 'foundation');
CREATE TYPE doc_target_type_enum AS ENUM ('company', 'ngo', 'foundation');

-- 2. Drop the existing role CHECK constraint (since the ENUM strictly enforces the values now)
ALTER TABLE public.document_repository 
DROP CONSTRAINT IF EXISTS document_repository_role_check;

-- 3. Alter the columns to use the new ENUM types (with safety cast)
ALTER TABLE public.document_repository 
  ALTER COLUMN role TYPE doc_role_enum USING role::doc_role_enum,
  ALTER COLUMN responsibility TYPE doc_responsibility_enum USING responsibility::doc_responsibility_enum,
  ALTER COLUMN target_type TYPE doc_target_type_enum USING target_type::doc_target_type_enum;
