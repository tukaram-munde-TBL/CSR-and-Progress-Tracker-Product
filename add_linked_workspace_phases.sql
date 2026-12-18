-- ============================================================================
-- LINKED WORKSPACE PHASES / FINANCIAL YEARS (GANTT + FUTURE CSR READY)
-- ============================================================================
-- Enables one organization (e.g., Veerayatan) to maintain multiple 100%
-- isolated Phase / FY workspaces (Phase 1, Phase 2, FY 2025-26, FY 2026-27)
-- under the SAME client login without data mixing or duplicate user logins.
--
-- Safe to run multiple times (idempotent). Run once in Supabase SQL Editor.
-- ============================================================================

BEGIN;

-- 1. Add phase/FY grouping metadata to public.companies
ALTER TABLE public.companies
  ADD COLUMN IF NOT EXISTS parent_company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS phase_label TEXT DEFAULT 'Phase 1',
  ADD COLUMN IF NOT EXISTS financial_year TEXT,
  ADD COLUMN IF NOT EXISTS phase_status TEXT DEFAULT 'Active',
  ADD COLUMN IF NOT EXISTS phase_order INTEGER DEFAULT 1;

CREATE INDEX IF NOT EXISTS idx_companies_parent_company_id
  ON public.companies (parent_company_id);

-- Backfill existing workspaces cleanly
UPDATE public.companies
SET
  phase_label = COALESCE(NULLIF(TRIM(phase_label), ''), 'Phase 1'),
  phase_status = COALESCE(NULLIF(TRIM(phase_status), ''), 'Active'),
  phase_order = COALESCE(phase_order, 1)
WHERE phase_label IS NULL
   OR TRIM(phase_label) = ''
   OR phase_status IS NULL
   OR TRIM(phase_status) = ''
   OR phase_order IS NULL;

-- 2. Resolve canonical organization root ID (parent or self)
CREATE OR REPLACE FUNCTION public.get_company_root_id(target_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT COALESCE(c.parent_company_id, c.id) FROM public.companies c WHERE c.id = target_id),
    target_id
  );
$$;

-- 3. Upgrade user_belongs_to_client(uuid) so users linked to any workspace
--    in an organization tree can switch cleanly across their own org's phases/FYs
--    while remaining strictly isolated from all other clients.
CREATE OR REPLACE FUNCTION public.user_belongs_to_client(target_client_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT target_client_id IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.client_id IS NOT NULL
        AND (
          p.client_id = target_client_id
          OR public.get_company_root_id(p.client_id) = public.get_company_root_id(target_client_id)
        )
    )
    OR EXISTS (
      SELECT 1 FROM public.company_users cu
      WHERE cu.user_id = auth.uid()
        AND cu.company_id IS NOT NULL
        AND (
          cu.company_id = target_client_id
          OR public.get_company_root_id(cu.company_id) = public.get_company_root_id(target_client_id)
        )
    )
    OR EXISTS (
      SELECT 1
      FROM public.profiles p
      JOIN public.gantt_projects gp ON gp.id = ANY(COALESCE(p.assigned_projects, '{}'::uuid[]))
      WHERE p.id = auth.uid()
        AND gp.client_id IS NOT NULL
        AND (
          gp.client_id = target_client_id
          OR public.get_company_root_id(gp.client_id) = public.get_company_root_id(target_client_id)
        )
    )
  );
$$;

-- 4. Upgrade is_project_admin_for_client(uuid) so project_admin users assigned
--    to an org's project can also manage/view sibling phases of that same client.
CREATE OR REPLACE FUNCTION public.is_project_admin_for_client(target_client_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT target_client_id IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.gantt_projects gp ON gp.id = ANY(COALESCE(p.assigned_projects, '{}'::uuid[]))
    WHERE p.id = auth.uid()
      AND LOWER(COALESCE(p.role, '')) = 'project_admin'
      AND gp.client_id IS NOT NULL
      AND (
        gp.client_id = target_client_id
        OR public.get_company_root_id(gp.client_id) = public.get_company_root_id(target_client_id)
      )
  );
$$;

-- 5. Ensure Platform Admins can UPDATE / INSERT / DELETE companies & phases
--    (Previously companies FOR UPDATE checked only company_users, silently
--    blocking admin updates such as marking Phase 1 as Completed.)
DROP POLICY IF EXISTS "Platform admin update companies" ON public.companies;
CREATE POLICY "Platform admin update companies"
  ON public.companies FOR UPDATE TO authenticated
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "Platform admin delete companies" ON public.companies;
CREATE POLICY "Platform admin delete companies"
  ON public.companies FOR DELETE TO authenticated
  USING (public.is_platform_admin());

-- 6. Ensure Platform Admins can view, assign, reassign, and unlink company_users
DROP POLICY IF EXISTS "Platform admin select company_users" ON public.company_users;
CREATE POLICY "Platform admin select company_users"
  ON public.company_users FOR SELECT TO authenticated
  USING (public.is_platform_admin());

DROP POLICY IF EXISTS "Platform admin update company_users" ON public.company_users;
CREATE POLICY "Platform admin update company_users"
  ON public.company_users FOR UPDATE TO authenticated
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "Platform admin delete company_users" ON public.company_users;
CREATE POLICY "Platform admin delete company_users"
  ON public.company_users FOR DELETE TO authenticated
  USING (public.is_platform_admin());

COMMIT;
