ALTER TABLE public.document_repository
DROP CONSTRAINT IF EXISTS document_repository_role_check;

ALTER TABLE public.document_repository
ADD CONSTRAINT document_repository_role_check check (
    (role = any (array['company'::text, 'ngo'::text, 'foundation'::text]))
);
