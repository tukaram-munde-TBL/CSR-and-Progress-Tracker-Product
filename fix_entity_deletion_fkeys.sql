-- Drop existing constraints that prevent entity deletion
ALTER TABLE public.fund_disbursements
DROP CONSTRAINT IF EXISTS fund_disbursements_entity_id_fkey;

ALTER TABLE public.company_admin_expenses
DROP CONSTRAINT IF EXISTS company_admin_expenses_entity_id_fkey;

-- Re-add constraints with ON DELETE CASCADE
-- This ensures that if a sub-entity is deleted, its explicitly linked
-- financial and compliance records are also deleted.

ALTER TABLE public.fund_disbursements
ADD CONSTRAINT fund_disbursements_entity_id_fkey
FOREIGN KEY (entity_id) REFERENCES public.company_entities(id) ON DELETE CASCADE;

ALTER TABLE public.company_admin_expenses
ADD CONSTRAINT company_admin_expenses_entity_id_fkey
FOREIGN KEY (entity_id) REFERENCES public.company_entities(id) ON DELETE CASCADE;

-- Also update document_assignments if the column exists
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='document_assignments' AND column_name='entity_id') THEN
        ALTER TABLE public.document_assignments DROP CONSTRAINT IF EXISTS document_assignments_entity_id_fkey;
        ALTER TABLE public.document_assignments ADD CONSTRAINT document_assignments_entity_id_fkey FOREIGN KEY (entity_id) REFERENCES public.company_entities(id) ON DELETE CASCADE;
    END IF;
END $$;
