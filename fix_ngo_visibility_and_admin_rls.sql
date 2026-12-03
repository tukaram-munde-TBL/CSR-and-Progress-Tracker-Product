-- ============================================================================
-- FIX NGO PARTNERS, PROJECT ASSIGNMENTS & ADMIN IMPERSONATION RLS (CSR)
-- ============================================================================
-- Run this in Supabase Dashboard -> SQL Editor on cjtiikzjqxvsokysqcmd.
-- Root cause:
--   1. public.project_ngos had no admin impersonation policy (and only checked
--      company_users), causing:
--        - Programs -> Projects to show "Not assigned" for NGO-led projects
--        - Dashboard -> Impact Metrics to fall back to "(Direct Implementation)"
--   2. public.ngo_invitations had no admin impersonation policy, causing
--      Programs -> NGO Partners -> Invited NGOs to show "No invitations sent yet".
--   3. public.is_admin() only checked role = 'admin', excluding 'global_admin'
--      and 'super_admin' when impersonating a company.
--   4. Company tenant checks only checked company_users instead of
--      public.user_belongs_to_client(company_id) / user_belongs_to_project_company(project_id).
-- Safe to run multiple times (idempotent).
-- ============================================================================

BEGIN;

-- 1. Helper functions (align is_admin() with is_platform_admin())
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

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_platform_admin();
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

CREATE OR REPLACE FUNCTION public.get_user_company_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT company_id FROM public.company_users WHERE user_id = auth.uid() LIMIT 1),
    (SELECT client_id FROM public.profiles WHERE id = auth.uid() LIMIT 1)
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

-- 2. public.ngo_invitations
ALTER TABLE public.ngo_invitations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Companies can view their NGO invitations" ON public.ngo_invitations;
DROP POLICY IF EXISTS "Companies can view NGO invitations" ON public.ngo_invitations;
DROP POLICY IF EXISTS "Companies can create NGO invitations" ON public.ngo_invitations;
DROP POLICY IF EXISTS "Companies can update their NGO invitations" ON public.ngo_invitations;
DROP POLICY IF EXISTS "Companies can delete their NGO invitations" ON public.ngo_invitations;
DROP POLICY IF EXISTS "Invited users can view their invitations" ON public.ngo_invitations;
DROP POLICY IF EXISTS "Invited users can update their invitations" ON public.ngo_invitations;
DROP POLICY IF EXISTS "Admins can view all ngo_invitations" ON public.ngo_invitations;
DROP POLICY IF EXISTS "Companies and admins can view NGO invitations" ON public.ngo_invitations;
DROP POLICY IF EXISTS "Companies and admins can insert NGO invitations" ON public.ngo_invitations;
DROP POLICY IF EXISTS "Companies and admins can update NGO invitations" ON public.ngo_invitations;
DROP POLICY IF EXISTS "Companies and admins can delete NGO invitations" ON public.ngo_invitations;

CREATE POLICY "Companies and admins can view NGO invitations"
  ON public.ngo_invitations FOR SELECT TO authenticated
  USING (
    public.is_platform_admin()
    OR public.user_belongs_to_client(company_id)
  );

CREATE POLICY "Companies and admins can insert NGO invitations"
  ON public.ngo_invitations FOR INSERT TO authenticated
  WITH CHECK (
    public.is_platform_admin()
    OR (public.user_belongs_to_client(company_id) AND NOT public.is_viewer_role())
  );

CREATE POLICY "Companies and admins can update NGO invitations"
  ON public.ngo_invitations FOR UPDATE TO authenticated
  USING (
    public.is_platform_admin()
    OR (public.user_belongs_to_client(company_id) AND NOT public.is_viewer_role())
  )
  WITH CHECK (
    public.is_platform_admin()
    OR (public.user_belongs_to_client(company_id) AND NOT public.is_viewer_role())
  );

CREATE POLICY "Companies and admins can delete NGO invitations"
  ON public.ngo_invitations FOR DELETE TO authenticated
  USING (
    public.is_platform_admin()
    OR (public.user_belongs_to_client(company_id) AND NOT public.is_viewer_role())
  );

CREATE POLICY "Invited users can view their invitations"
  ON public.ngo_invitations FOR SELECT TO authenticated
  USING (
    LOWER(TRIM(ngo_email)) = LOWER(TRIM(COALESCE(auth.jwt()->>'email', '')))
    OR invitation_token = auth.uid()::text
  );

CREATE POLICY "Invited users can update their invitations"
  ON public.ngo_invitations FOR UPDATE TO authenticated
  USING (
    LOWER(TRIM(ngo_email)) = LOWER(TRIM(COALESCE(auth.jwt()->>'email', '')))
    OR invitation_token = auth.uid()::text
  );

-- 3. public.ngos
ALTER TABLE public.ngos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view all ngos" ON public.ngos;
DROP POLICY IF EXISTS "Admin users can view all ngos" ON public.ngos;
DROP POLICY IF EXISTS "Companies can view their NGOs" ON public.ngos;
DROP POLICY IF EXISTS "Companies can update their NGOs" ON public.ngos;
DROP POLICY IF EXISTS "Companies and admins can view their NGOs" ON public.ngos;
DROP POLICY IF EXISTS "Companies and admins can update their NGOs" ON public.ngos;
DROP POLICY IF EXISTS "NGOs can view themselves" ON public.ngos;

CREATE POLICY "Companies and admins can view their NGOs"
  ON public.ngos FOR SELECT TO authenticated
  USING (
    public.is_platform_admin()
    OR public.user_belongs_to_client(company_id)
  );

CREATE POLICY "NGOs can view themselves"
  ON public.ngos FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.ngo_users nu
      WHERE nu.ngo_id = ngos.id AND nu.user_id = auth.uid()
    )
  );

CREATE POLICY "Companies and admins can update their NGOs"
  ON public.ngos FOR UPDATE TO authenticated
  USING (
    public.is_platform_admin()
    OR (public.user_belongs_to_client(company_id) AND NOT public.is_viewer_role())
  )
  WITH CHECK (
    public.is_platform_admin()
    OR (public.user_belongs_to_client(company_id) AND NOT public.is_viewer_role())
  );

-- 4. public.project_ngos (fixes "Not assigned" in Projects & "(Direct Implementation)" on Dashboard)
ALTER TABLE public.project_ngos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view all project_ngos" ON public.project_ngos;
DROP POLICY IF EXISTS "Admin users can view all project_ngos" ON public.project_ngos;
DROP POLICY IF EXISTS "Companies and admins can view project_ngos" ON public.project_ngos;
DROP POLICY IF EXISTS "Companies and admins can manage project_ngos" ON public.project_ngos;

CREATE POLICY "Companies and admins can view project_ngos"
  ON public.project_ngos FOR SELECT TO authenticated
  USING (
    public.is_platform_admin()
    OR public.user_belongs_to_project_company(project_id)
    OR EXISTS (
      SELECT 1 FROM public.ngo_users nu
      WHERE nu.ngo_id = project_ngos.ngo_id AND nu.user_id = auth.uid()
    )
  );

CREATE POLICY "Companies and admins can manage project_ngos"
  ON public.project_ngos FOR ALL TO authenticated
  USING (
    public.is_platform_admin()
    OR (public.user_belongs_to_project_company(project_id) AND NOT public.is_viewer_role())
    OR EXISTS (
      SELECT 1 FROM public.ngo_users nu
      WHERE nu.ngo_id = project_ngos.ngo_id AND nu.user_id = auth.uid()
    )
  )
  WITH CHECK (
    public.is_platform_admin()
    OR (public.user_belongs_to_project_company(project_id) AND NOT public.is_viewer_role())
    OR EXISTS (
      SELECT 1 FROM public.ngo_users nu
      WHERE nu.ngo_id = project_ngos.ngo_id AND nu.user_id = auth.uid()
    )
  );

-- 5. Ensure remaining CSR project/company child tables allow platform admins + tenant access
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'projects',
    'company_entities',
    'company_admin_expenses',
    'foundation_contributions',
    'document_assignments',
    'document_uploads'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Admins can view all %I" ON public.%I;', tbl, tbl);
    EXECUTE format('DROP POLICY IF EXISTS "Admin users can view all %I" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "Admin users can view all %I" ON public.%I FOR SELECT TO authenticated USING (public.is_platform_admin());',
      tbl, tbl
    );
  END LOOP;

  FOREACH tbl IN ARRAY ARRAY[
    'project_metrics_progress',
    'project_checklists',
    'project_closure',
    'project_milestones',
    'fund_requests',
    'fund_disbursements',
    'kpi_reports',
    'utilization_certificates',
    'reports'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Admin users can view all %I" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "Admin users can view all %I" ON public.%I FOR SELECT TO authenticated USING (public.is_platform_admin());',
      tbl, tbl
    );
  END LOOP;
END $$;

DROP POLICY IF EXISTS "Admin users can view all ngo_documents" ON public.ngo_documents;
CREATE POLICY "Admin users can view all ngo_documents"
  ON public.ngo_documents FOR SELECT TO authenticated
  USING (public.is_platform_admin());

NOTIFY pgrst, 'reload schema';

COMMIT;
