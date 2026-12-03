-- ============================================================================
-- LONG-TERM FIX: GANTT CLIENT ACCESS, COMPANIES RLS & PROFILE LINK CONSISTENCY
-- ============================================================================
-- Root Cause Fixed:
--   1. public.companies SELECT RLS previously checked ONLY company_users,
--      blocking Gantt users linked via profiles.client_id or assigned_projects
--      from reading their own company flags (has_csr_access / has_gantt_access).
--      When that SELECT returned null, React defaulted to CSR-incomplete and
--      redirected Gantt clients (e.g. Veerayatan) to /company/first-run.
--   2. Backfills Gantt-only companies' access flags and ensures profiles.client_id
--      is populated when users are linked via assigned_projects.
--
-- Safe to run multiple times (idempotent). Run once in Supabase SQL Editor.
-- ============================================================================

BEGIN;

-- 1. Upgrade user_belongs_to_client(uuid) to honor profiles.client_id,
--    company_users.company_id, AND gantt_projects via assigned_projects.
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
    OR EXISTS (
      SELECT 1
      FROM public.profiles p
      JOIN public.gantt_projects gp ON gp.id = ANY(COALESCE(p.assigned_projects, '{}'::uuid[]))
      WHERE p.id = auth.uid()
        AND gp.client_id = target_client_id
    )
  );
$$;

-- 2. Replace fragmented SELECT policies on public.companies with one canonical,
--    strict tenant-isolated SELECT policy covering CSR, Gantt, NGO, and Admin.
DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'companies' AND cmd = 'SELECT'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.companies', pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "Tenant and admin read companies"
  ON public.companies FOR SELECT TO authenticated
  USING (
    public.is_platform_admin()
    OR public.can_access_client_gantt(id)
    OR id IN (
      SELECT company_id FROM public.company_users WHERE user_id = auth.uid()
    )
    OR id IN (
      SELECT n.company_id
      FROM public.ngos n
      JOIN public.ngo_users nu ON nu.ngo_id = n.id
      WHERE nu.user_id = auth.uid()
    )
  );

-- 3. Ensure Gantt-only companies created during migration have consistent flags
--    so has_csr_access default (true) never sends them into CSR onboarding.
UPDATE public.companies
SET
  has_csr_access = false,
  has_gantt_access = true,
  app_access = 'gantt'
WHERE app_access = 'gantt'
   OR (COALESCE(cin, '') LIKE 'UNKNOWN-%' AND COALESCE(pan, '') LIKE 'UNKNOWN-%');

-- 4. Backfill profiles.client_id for any Gantt user who only has assigned_projects
UPDATE public.profiles p
SET client_id = sub.client_id
FROM (
  SELECT p2.id AS user_id, MIN(gp.client_id::text)::uuid AS client_id
  FROM public.profiles p2
  JOIN public.gantt_projects gp ON gp.id = ANY(COALESCE(p2.assigned_projects, '{}'::uuid[]))
  WHERE p2.client_id IS NULL
    AND gp.client_id IS NOT NULL
  GROUP BY p2.id
) sub
WHERE p.id = sub.user_id
  AND p.client_id IS NULL;

-- 5. Safe SECURITY DEFINER RPC for Service Report Time Log Summary
--    Exposes ONLY (full_name, designation) for staff with designations set,
--    avoiding cross-tenant email/role/ID leaks on public.profiles.
CREATE OR REPLACE FUNCTION public.get_staff_designations()
RETURNS TABLE (full_name text, designation text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.full_name, p.designation
  FROM public.profiles p
  WHERE NULLIF(TRIM(p.full_name), '') IS NOT NULL
    AND NULLIF(TRIM(p.designation), '') IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION public.get_staff_designations() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_staff_designations() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_staff_designations() TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
