-- ============================================================================
-- CSR PERIMETER RLS HARDENING & PROBE CLEANUP
-- ============================================================================
-- Closes the unauthenticated INSERT leak on public.companies (confirmed 201
-- via public publishable key) and hardens tenant-link & document policies.
-- Safe to run multiple times (idempotent).
-- ============================================================================

BEGIN;

-- 0. Clean up the security probe test row inserted during verification
DELETE FROM public.companies
WHERE name = 'hack' AND cin IS NULL AND pan IS NULL;

-- 1. LOCK DOWN public.companies INSERT (block unauthenticated / viewer writes)
--    Replaces any legacy "WITH CHECK (true)" policy on public.companies
DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'companies' AND cmd = 'INSERT'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.companies', pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "Authenticated non-viewer users can create company"
  ON public.companies FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND NOT public.is_viewer_role()
  );

-- Also ensure no permissive anonymous SELECT policy sits on public.companies
DROP POLICY IF EXISTS "Allow public read for invitations" ON public.companies;
DROP POLICY IF EXISTS "Anyone can view companies" ON public.companies;

-- 2. LOCK DOWN public.company_users INSERT (prevent linking self to existing company)
DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'company_users' AND cmd = 'INSERT'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.company_users', pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "Secure company_users link creation"
  ON public.company_users FOR INSERT TO authenticated
  WITH CHECK (
    public.is_platform_admin()
    OR (
      auth.uid() = user_id
      AND NOT EXISTS (
        SELECT 1 FROM public.company_users cu
        WHERE cu.company_id = company_users.company_id
      )
    )
  );

-- 3. LOCK DOWN public.ngo_users INSERT (only admin or invited email matching invitation)
DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'ngo_users' AND cmd = 'INSERT'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.ngo_users', pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "Secure ngo_users link creation"
  ON public.ngo_users FOR INSERT TO authenticated
  WITH CHECK (
    public.is_platform_admin()
    OR (
      auth.uid() = user_id
      AND EXISTS (
        SELECT 1
        FROM public.ngos n
        JOIN public.ngo_invitations i ON i.id = n.invitation_id
        WHERE n.id = ngo_users.ngo_id
          AND LOWER(i.ngo_email) = LOWER(COALESCE(auth.jwt()->>'email', ''))
      )
    )
  );

-- 4. REMOVE ANY OVERLY BROAD authenticated POLICIES ON public.document_uploads
--    (Keeps strict company/NGO/admin policies intact; drops fix_all_rls.sql leaks)
DROP POLICY IF EXISTS "Allow authenticated users to read document_uploads" ON public.document_uploads;
DROP POLICY IF EXISTS "Allow authenticated users to insert document_uploads" ON public.document_uploads;
DROP POLICY IF EXISTS "Allow authenticated users to update document_uploads" ON public.document_uploads;

NOTIFY pgrst, 'reload schema';

COMMIT;
