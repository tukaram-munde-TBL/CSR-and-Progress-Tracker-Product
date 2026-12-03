-- 1. Add the column (just in case it actually failed to add previously)
ALTER TABLE public.company_admin_expenses 
ADD COLUMN IF NOT EXISTS entity_id UUID REFERENCES public.company_entities(id) ON DELETE SET NULL;

-- 2. Force Supabase PostgREST to reload its schema cache
NOTIFY pgrst, 'reload schema';
