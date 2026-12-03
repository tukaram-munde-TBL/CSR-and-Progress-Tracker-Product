-- Create the company_entities table exactly as it was in the old schema
CREATE TABLE IF NOT EXISTS public.company_entities (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  company_id uuid NOT NULL,
  name text NOT NULL,
  csr_mandate numeric NOT NULL DEFAULT 0,
  created_at timestamp with time zone DEFAULT now(),
  logo_url text,
  admin_budget numeric DEFAULT 0,
  primary_account_budget numeric DEFAULT 0,
  entity_budget numeric DEFAULT 0,
  financial_year text,
  net_worth_crore numeric DEFAULT 0,
  turnover_crore numeric DEFAULT 0,
  net_profit_crore numeric DEFAULT 0,
  is_escrow boolean DEFAULT false,
  CONSTRAINT company_entities_pkey PRIMARY KEY (id),
  CONSTRAINT company_entities_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE
);

-- Turn on Row Level Security for entities
ALTER TABLE public.company_entities ENABLE ROW LEVEL SECURITY;

-- Safely recreate policies for company_entities
DROP POLICY IF EXISTS "Companies can view their own entities" ON public.company_entities;
CREATE POLICY "Companies can view their own entities"
    ON public.company_entities FOR SELECT
    USING (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "Companies can insert their own entities" ON public.company_entities;
CREATE POLICY "Companies can insert their own entities"
    ON public.company_entities FOR INSERT
    WITH CHECK (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "Companies can update their own entities" ON public.company_entities;
CREATE POLICY "Companies can update their own entities"
    ON public.company_entities FOR UPDATE
    USING (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()))
    WITH CHECK (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "Companies can delete their own entities" ON public.company_entities;
CREATE POLICY "Companies can delete their own entities"
    ON public.company_entities FOR DELETE
    USING (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()));

-- Grant access
GRANT ALL ON public.company_entities TO authenticated;
GRANT ALL ON public.company_entities TO service_role;


-- Create the foundation_contributions table exactly as it was in the old schema
CREATE TABLE IF NOT EXISTS public.foundation_contributions (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  company_id uuid NOT NULL,
  entity_id uuid NOT NULL,
  amount numeric NOT NULL,
  contribution_date date NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  notes text,
  CONSTRAINT foundation_contributions_pkey PRIMARY KEY (id),
  CONSTRAINT foundation_contributions_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE,
  CONSTRAINT foundation_contributions_entity_id_fkey FOREIGN KEY (entity_id) REFERENCES public.company_entities(id) ON DELETE CASCADE
);

-- Turn on Row Level Security for contributions
ALTER TABLE public.foundation_contributions ENABLE ROW LEVEL SECURITY;

-- Safely recreate policies for foundation_contributions
DROP POLICY IF EXISTS "Companies can view their own foundation contributions" ON public.foundation_contributions;
CREATE POLICY "Companies can view their own foundation contributions"
    ON public.foundation_contributions FOR SELECT
    USING (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "Companies can insert their own foundation contributions" ON public.foundation_contributions;
CREATE POLICY "Companies can insert their own foundation contributions"
    ON public.foundation_contributions FOR INSERT
    WITH CHECK (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "Companies can update their own foundation contributions" ON public.foundation_contributions;
CREATE POLICY "Companies can update their own foundation contributions"
    ON public.foundation_contributions FOR UPDATE
    USING (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()))
    WITH CHECK (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "Companies can delete their own foundation contributions" ON public.foundation_contributions;
CREATE POLICY "Companies can delete their own foundation contributions"
    ON public.foundation_contributions FOR DELETE
    USING (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()));

-- Grant access
GRANT ALL ON public.foundation_contributions TO authenticated;
GRANT ALL ON public.foundation_contributions TO service_role;


-- Create the company_admin_expenses table exactly as it was in the old schema
CREATE TABLE IF NOT EXISTS public.company_admin_expenses (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  company_id uuid NOT NULL,
  expense_date date NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  category text NOT NULL CHECK (category = ANY (ARRAY['Travel'::text, 'Salaries'::text, 'Office/Rent'::text, 'Software/IT'::text, 'Other'::text])),
  description text,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  entity_id uuid,
  financial_year text,
  CONSTRAINT company_admin_expenses_pkey PRIMARY KEY (id),
  CONSTRAINT company_admin_expenses_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE,
  CONSTRAINT company_admin_expenses_entity_id_fkey FOREIGN KEY (entity_id) REFERENCES public.company_entities(id) ON DELETE SET NULL
);

-- Turn on Row Level Security for company_admin_expenses
ALTER TABLE public.company_admin_expenses ENABLE ROW LEVEL SECURITY;

-- Safely recreate policies for company_admin_expenses
DROP POLICY IF EXISTS "Companies can view their own admin expenses" ON public.company_admin_expenses;
CREATE POLICY "Companies can view their own admin expenses"
    ON public.company_admin_expenses FOR SELECT
    USING (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "Companies can insert their own admin expenses" ON public.company_admin_expenses;
CREATE POLICY "Companies can insert their own admin expenses"
    ON public.company_admin_expenses FOR INSERT
    WITH CHECK (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "Companies can update their own admin expenses" ON public.company_admin_expenses;
CREATE POLICY "Companies can update their own admin expenses"
    ON public.company_admin_expenses FOR UPDATE
    USING (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()))
    WITH CHECK (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()));

DROP POLICY IF EXISTS "Companies can delete their own admin expenses" ON public.company_admin_expenses;
CREATE POLICY "Companies can delete their own admin expenses"
    ON public.company_admin_expenses FOR DELETE
    USING (company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()));

-- Grant access
GRANT ALL ON public.company_admin_expenses TO authenticated;
GRANT ALL ON public.company_admin_expenses TO service_role;


-- Force PostgREST to reload the schema cache so the UI immediately sees the new tables
NOTIFY pgrst, 'reload schema';
