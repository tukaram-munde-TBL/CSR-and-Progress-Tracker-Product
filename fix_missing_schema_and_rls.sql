-- ============================================================================
-- FIX MISSING SCHEMA COLUMNS, TABLES & STRICT TENANT RLS
-- ============================================================================
-- Resolves the 404 / 400 errors on the staging database (cjtiikzjqxvsokysqcmd):
--   1. companies.journey_images (400 in JourneySoFar.tsx)
--   2. fund_disbursements.released_at / released_by / tranche_number / routing_method (400 in CompanyFinance / CorporateFinancials / FundRequestReview)
--   3. project_expenditures (404 in CompanyDashboard / NGODashboard / NGOBudget)
--   4. Related missing CSR tables: budget_allocations, project_metrics,
--      quarterly_progress, fund_receipts, mom_settings
--
-- Safe to run multiple times (idempotent) and enforces strict multi-tenant RLS
-- built on the helper functions from security_hardening_rls.sql.
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Ensure security helper functions exist (matches security_hardening_rls.sql)
CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND LOWER(COALESCE(role, '')) IN ('admin', 'global_admin', 'super_admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_viewer_role()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND LOWER(COALESCE(role, '')) = 'viewer'
  );
$$;

CREATE OR REPLACE FUNCTION public.user_belongs_to_client(target_client_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT target_client_id IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid()
        AND client_id = target_client_id
    )
    OR EXISTS (
      SELECT 1 FROM public.company_users
      WHERE user_id = auth.uid()
        AND company_id = target_client_id
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.user_assigned_to_project_ngo(target_project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT target_project_id IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.project_ngos pn
    JOIN public.ngo_users nu ON nu.ngo_id = pn.ngo_id
    WHERE pn.project_id = target_project_id
      AND nu.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.user_belongs_to_project_company(target_project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT target_project_id IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.projects p
    WHERE p.id = target_project_id
      AND public.user_belongs_to_client(p.company_id)
  );
$$;

-- ============================================================================
-- 1. ADD MISSING COLUMN: companies.journey_images
-- ============================================================================
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS journey_images text[] DEFAULT '{}'::text[];

-- ============================================================================
-- 2. ADD MISSING COLUMNS: fund_disbursements
-- ============================================================================
ALTER TABLE public.fund_disbursements
  ADD COLUMN IF NOT EXISTS released_at TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS released_by UUID,
  ADD COLUMN IF NOT EXISTS tranche_number INTEGER,
  ADD COLUMN IF NOT EXISTS routing_method TEXT,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

UPDATE public.fund_disbursements
SET
  released_at = COALESCE(released_at, disbursed_at, NOW()),
  released_by = COALESCE(released_by, disbursed_by)
WHERE released_at IS NULL OR released_by IS NULL;

CREATE OR REPLACE FUNCTION public.sync_fund_disbursements_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.released_at IS NULL AND NEW.disbursed_at IS NOT NULL THEN
    NEW.released_at := NEW.disbursed_at;
  ELSIF NEW.disbursed_at IS NULL AND NEW.released_at IS NOT NULL THEN
    NEW.disbursed_at := NEW.released_at;
  END IF;

  IF NEW.released_by IS NULL AND NEW.disbursed_by IS NOT NULL THEN
    NEW.released_by := NEW.disbursed_by;
  ELSIF NEW.disbursed_by IS NULL AND NEW.released_by IS NOT NULL THEN
    NEW.disbursed_by := NEW.released_by;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_fund_disbursements_columns ON public.fund_disbursements;
CREATE TRIGGER trg_sync_fund_disbursements_columns
  BEFORE INSERT OR UPDATE ON public.fund_disbursements
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_fund_disbursements_columns();

-- ============================================================================
-- 3. CREATE MISSING TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.budget_allocations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
  total_budget NUMERIC(15, 2) NOT NULL,
  allocated_at TIMESTAMPTZ DEFAULT NOW(),
  allocated_by UUID,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(project_id)
);

CREATE TABLE IF NOT EXISTS public.project_expenditures (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
  expenditure_quarter TEXT NOT NULL CHECK (expenditure_quarter IN ('Q1', 'Q2', 'Q3', 'Q4')),
  expenditure_year INTEGER NOT NULL,
  expenditure_amount NUMERIC(15, 2) NOT NULL,
  description TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_metrics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
  metric_name TEXT NOT NULL,
  target_value NUMERIC NOT NULL,
  unit TEXT,
  baseline_value NUMERIC DEFAULT 0,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(project_id, metric_name)
);

CREATE TABLE IF NOT EXISTS public.quarterly_progress (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
  metric_id UUID REFERENCES public.project_metrics(id) ON DELETE CASCADE,
  quarter TEXT NOT NULL CHECK (quarter IN ('Q1', 'Q2', 'Q3', 'Q4')),
  year INTEGER NOT NULL,
  achieved_value NUMERIC NOT NULL,
  notes TEXT,
  submitted_by UUID,
  submitted_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(project_id, metric_id, quarter, year)
);

CREATE TABLE IF NOT EXISTS public.fund_receipts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
  ngo_id UUID REFERENCES public.ngos(id) ON DELETE CASCADE,
  fund_disbursement_id UUID REFERENCES public.fund_disbursements(id) ON DELETE SET NULL,
  tranche_number INTEGER,
  receipt_date DATE NOT NULL,
  amount NUMERIC(15, 2) NOT NULL,
  receipt_file_url TEXT NOT NULL,
  notes TEXT,
  uploaded_by UUID REFERENCES public.profiles(id),
  uploaded_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.mom_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id UUID REFERENCES public.companies(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  value TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_budget_allocations_project_id ON public.budget_allocations(project_id);
CREATE INDEX IF NOT EXISTS idx_project_expenditures_project_id ON public.project_expenditures(project_id);
CREATE INDEX IF NOT EXISTS idx_project_expenditures_quarter_year ON public.project_expenditures(expenditure_quarter, expenditure_year);
CREATE INDEX IF NOT EXISTS idx_project_metrics_project_id ON public.project_metrics(project_id);
CREATE INDEX IF NOT EXISTS idx_quarterly_progress_project_id ON public.quarterly_progress(project_id);
CREATE INDEX IF NOT EXISTS idx_quarterly_progress_metric_id ON public.quarterly_progress(metric_id);
CREATE INDEX IF NOT EXISTS idx_quarterly_progress_quarter_year ON public.quarterly_progress(quarter, year);
CREATE INDEX IF NOT EXISTS idx_fund_receipts_project_id ON public.fund_receipts(project_id);
CREATE INDEX IF NOT EXISTS idx_fund_receipts_ngo_id ON public.fund_receipts(ngo_id);
CREATE INDEX IF NOT EXISTS idx_mom_settings_company_id ON public.mom_settings(company_id);

-- ============================================================================
-- 4. ENABLE STRICT TENANT-ISOLATED RLS ON NEW TABLES
-- ============================================================================

ALTER TABLE public.budget_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_expenditures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quarterly_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fund_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mom_settings ENABLE ROW LEVEL SECURITY;

-- ---- budget_allocations ----
DROP POLICY IF EXISTS "Tenant read budget_allocations" ON public.budget_allocations;
DROP POLICY IF EXISTS "Tenant write budget_allocations" ON public.budget_allocations;
CREATE POLICY "Tenant read budget_allocations"
  ON public.budget_allocations FOR SELECT
  USING (
    public.is_platform_admin()
    OR public.user_belongs_to_project_company(project_id)
    OR public.user_assigned_to_project_ngo(project_id)
  );
CREATE POLICY "Tenant write budget_allocations"
  ON public.budget_allocations FOR ALL
  USING (
    public.is_platform_admin()
    OR (public.user_belongs_to_project_company(project_id) AND NOT public.is_viewer_role())
  )
  WITH CHECK (
    public.is_platform_admin()
    OR (public.user_belongs_to_project_company(project_id) AND NOT public.is_viewer_role())
  );

-- ---- project_expenditures ----
DROP POLICY IF EXISTS "Tenant read project_expenditures" ON public.project_expenditures;
DROP POLICY IF EXISTS "Tenant write project_expenditures" ON public.project_expenditures;
CREATE POLICY "Tenant read project_expenditures"
  ON public.project_expenditures FOR SELECT
  USING (
    public.is_platform_admin()
    OR public.user_belongs_to_project_company(project_id)
    OR public.user_assigned_to_project_ngo(project_id)
  );
CREATE POLICY "Tenant write project_expenditures"
  ON public.project_expenditures FOR ALL
  USING (
    public.is_platform_admin()
    OR (
      (public.user_belongs_to_project_company(project_id) OR public.user_assigned_to_project_ngo(project_id))
      AND NOT public.is_viewer_role()
    )
  )
  WITH CHECK (
    public.is_platform_admin()
    OR (
      (public.user_belongs_to_project_company(project_id) OR public.user_assigned_to_project_ngo(project_id))
      AND NOT public.is_viewer_role()
    )
  );

-- ---- project_metrics ----
DROP POLICY IF EXISTS "Tenant read project_metrics" ON public.project_metrics;
DROP POLICY IF EXISTS "Tenant write project_metrics" ON public.project_metrics;
CREATE POLICY "Tenant read project_metrics"
  ON public.project_metrics FOR SELECT
  USING (
    public.is_platform_admin()
    OR public.user_belongs_to_project_company(project_id)
    OR public.user_assigned_to_project_ngo(project_id)
  );
CREATE POLICY "Tenant write project_metrics"
  ON public.project_metrics FOR ALL
  USING (
    public.is_platform_admin()
    OR (
      (public.user_belongs_to_project_company(project_id) OR public.user_assigned_to_project_ngo(project_id))
      AND NOT public.is_viewer_role()
    )
  )
  WITH CHECK (
    public.is_platform_admin()
    OR (
      (public.user_belongs_to_project_company(project_id) OR public.user_assigned_to_project_ngo(project_id))
      AND NOT public.is_viewer_role()
    )
  );

-- ---- quarterly_progress ----
DROP POLICY IF EXISTS "Tenant read quarterly_progress" ON public.quarterly_progress;
DROP POLICY IF EXISTS "Tenant write quarterly_progress" ON public.quarterly_progress;
CREATE POLICY "Tenant read quarterly_progress"
  ON public.quarterly_progress FOR SELECT
  USING (
    public.is_platform_admin()
    OR public.user_belongs_to_project_company(project_id)
    OR public.user_assigned_to_project_ngo(project_id)
  );
CREATE POLICY "Tenant write quarterly_progress"
  ON public.quarterly_progress FOR ALL
  USING (
    public.is_platform_admin()
    OR (
      (public.user_belongs_to_project_company(project_id) OR public.user_assigned_to_project_ngo(project_id))
      AND NOT public.is_viewer_role()
    )
  )
  WITH CHECK (
    public.is_platform_admin()
    OR (
      (public.user_belongs_to_project_company(project_id) OR public.user_assigned_to_project_ngo(project_id))
      AND NOT public.is_viewer_role()
    )
  );

-- ---- fund_receipts ----
DROP POLICY IF EXISTS "Tenant read fund_receipts" ON public.fund_receipts;
DROP POLICY IF EXISTS "Tenant write fund_receipts" ON public.fund_receipts;
CREATE POLICY "Tenant read fund_receipts"
  ON public.fund_receipts FOR SELECT
  USING (
    public.is_platform_admin()
    OR public.user_belongs_to_project_company(project_id)
    OR public.user_assigned_to_project_ngo(project_id)
  );
CREATE POLICY "Tenant write fund_receipts"
  ON public.fund_receipts FOR ALL
  USING (
    public.is_platform_admin()
    OR (
      (public.user_belongs_to_project_company(project_id) OR public.user_assigned_to_project_ngo(project_id))
      AND NOT public.is_viewer_role()
    )
  )
  WITH CHECK (
    public.is_platform_admin()
    OR (
      (public.user_belongs_to_project_company(project_id) OR public.user_assigned_to_project_ngo(project_id))
      AND NOT public.is_viewer_role()
    )
  );

-- ---- mom_settings ----
DROP POLICY IF EXISTS "Tenant read mom_settings" ON public.mom_settings;
DROP POLICY IF EXISTS "Tenant write mom_settings" ON public.mom_settings;
CREATE POLICY "Tenant read mom_settings"
  ON public.mom_settings FOR SELECT
  USING (
    public.is_platform_admin()
    OR public.user_belongs_to_client(company_id)
  );
CREATE POLICY "Tenant write mom_settings"
  ON public.mom_settings FOR ALL
  USING (
    public.is_platform_admin()
    OR (public.user_belongs_to_client(company_id) AND NOT public.is_viewer_role())
  )
  WITH CHECK (
    public.is_platform_admin()
    OR (public.user_belongs_to_client(company_id) AND NOT public.is_viewer_role())
  );

-- Refresh PostgREST schema cache so REST endpoints recognize new tables/columns immediately
NOTIFY pgrst, 'reload schema';

COMMIT;
