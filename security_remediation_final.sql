-- ============================================================================
-- SECURITY REMEDIATION & HARDENING SCRIPT (SAFE / IDEMPOTENT)
-- Run in Supabase Dashboard -> SQL Editor for project: cjtiikzjqxvsokysqcmd
-- Designed to harden security WITHOUT breaking any existing CSR/Gantt flows.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Lock down document_repository template reads to authenticated users only
--    (Prevents anonymous enumeration; all app pages read this after login)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Anyone can view active document repository" ON public.document_repository;
DROP POLICY IF EXISTS "Authenticated users can view active document repository" ON public.document_repository;
CREATE POLICY "Authenticated users can view active document repository"
  ON public.document_repository
  FOR SELECT
  TO authenticated
  USING (is_active = TRUE);

-- ----------------------------------------------------------------------------
-- 2. Drop overly permissive legacy policies & enforce strict tenant + admin RLS
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can read invitation by token" ON public.ngo_invitations;
DROP POLICY IF EXISTS "Allow authenticated users to read document_uploads" ON public.document_uploads;
DROP POLICY IF EXISTS "Allow authenticated users to insert document_uploads" ON public.document_uploads;
DROP POLICY IF EXISTS "Allow authenticated users to update document_uploads" ON public.document_uploads;
DROP POLICY IF EXISTS "Authenticated users can view document_uploads" ON public.document_uploads;
DROP POLICY IF EXISTS "Authenticated users can insert document_uploads" ON public.document_uploads;
DROP POLICY IF EXISTS "Authenticated users can update document_uploads" ON public.document_uploads;
DROP POLICY IF EXISTS "Allow authenticated users to select uploads" ON public.document_uploads;
DROP POLICY IF EXISTS "Allow authenticated users to delete uploads" ON public.document_uploads;

DROP POLICY IF EXISTS "Enable read access for authenticated users" ON public.company_admin_expenses;
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON public.fund_disbursements;
DROP POLICY IF EXISTS "Enable read access for authenticated users" ON public.project_metrics_progress;

-- Strict tenant/admin read & delete replacements on the 4 hardened tables
DROP POLICY IF EXISTS "Strict tenant read company_admin_expenses" ON public.company_admin_expenses;
CREATE POLICY "Strict tenant read company_admin_expenses"
  ON public.company_admin_expenses FOR SELECT TO authenticated
  USING (
    public.is_platform_admin()
    OR company_admin_expenses.company_id = public.get_user_company_id()
    OR (company_admin_expenses.company_id IS NOT NULL AND public.user_belongs_to_client(company_admin_expenses.company_id))
  );

DROP POLICY IF EXISTS "Strict tenant read document_uploads" ON public.document_uploads;
CREATE POLICY "Strict tenant read document_uploads"
  ON public.document_uploads FOR SELECT TO authenticated
  USING (
    public.is_platform_admin()
    OR document_uploads.company_id = public.get_user_company_id()
    OR (document_uploads.company_id IS NOT NULL AND public.user_belongs_to_client(document_uploads.company_id))
    OR document_uploads.ngo_id = public.get_user_ngo_id()
    OR (document_uploads.ngo_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.ngos n
      WHERE n.id = document_uploads.ngo_id
        AND (n.company_id = public.get_user_company_id() OR public.user_belongs_to_client(n.company_id))
    ))
    OR (document_uploads.project_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = document_uploads.project_id
        AND (p.company_id = public.get_user_company_id() OR public.user_belongs_to_client(p.company_id))
    ))
    OR (document_uploads.project_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.project_ngos pn
      WHERE pn.project_id = document_uploads.project_id AND pn.ngo_id = public.get_user_ngo_id()
    ))
  );

DROP POLICY IF EXISTS "Strict tenant delete document_uploads" ON public.document_uploads;
CREATE POLICY "Strict tenant delete document_uploads"
  ON public.document_uploads FOR DELETE TO authenticated
  USING (
    public.is_platform_admin()
    OR document_uploads.company_id = public.get_user_company_id()
    OR (document_uploads.company_id IS NOT NULL AND public.user_belongs_to_client(document_uploads.company_id))
    OR document_uploads.ngo_id = public.get_user_ngo_id()
  );

DROP POLICY IF EXISTS "Strict tenant read fund_disbursements" ON public.fund_disbursements;
CREATE POLICY "Strict tenant read fund_disbursements"
  ON public.fund_disbursements FOR SELECT TO authenticated
  USING (
    public.is_platform_admin()
    OR fund_disbursements.ngo_id = public.get_user_ngo_id()
    OR (fund_disbursements.project_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = fund_disbursements.project_id
        AND (p.company_id = public.get_user_company_id() OR public.user_belongs_to_client(p.company_id))
    ))
  );

DROP POLICY IF EXISTS "Strict tenant read project_metrics_progress" ON public.project_metrics_progress;
CREATE POLICY "Strict tenant read project_metrics_progress"
  ON public.project_metrics_progress FOR SELECT TO authenticated
  USING (
    public.is_platform_admin()
    OR (project_metrics_progress.project_id IS NOT NULL AND (
      EXISTS (
        SELECT 1 FROM public.projects p
        WHERE p.id = project_metrics_progress.project_id
          AND (p.company_id = public.get_user_company_id() OR public.user_belongs_to_client(p.company_id))
      )
      OR EXISTS (
        SELECT 1 FROM public.project_ngos pn
        WHERE pn.project_id = project_metrics_progress.project_id AND pn.ngo_id = public.get_user_ngo_id()
      )
    ))
  );

DO $$
BEGIN
  IF to_regclass('public.mom_action_items') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS "Allow all operations for mom_action_items" ON public.mom_action_items';
  END IF;
  IF to_regclass('public.mom_dropdown_options') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS "Allow all operations for mom_dropdown_options" ON public.mom_dropdown_options';
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 3. Secure NGO Invitation Verification RPC (without exposing ngo_invitations)
--    Matches NGOSignup.tsx expected payload while keeping table RLS strict.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.verify_ngo_invitation(token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  inv RECORD;
  comp_name TEXT;
BEGIN
  IF token IS NULL OR length(trim(token)) < 16 THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Invalid invitation token');
  END IF;

  SELECT i.* INTO inv
  FROM public.ngo_invitations i
  WHERE i.invitation_token = token
  LIMIT 1;

  IF inv.id IS NULL THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Invalid or expired invitation');
  END IF;

  SELECT c.name INTO comp_name
  FROM public.companies c
  WHERE c.id = inv.company_id
  LIMIT 1;

  RETURN jsonb_build_object(
    'valid', true,
    'id', inv.id,
    'company_id', inv.company_id,
    'company_name', COALESCE(comp_name, ''),
    'companies', jsonb_build_object('name', COALESCE(comp_name, '')),
    'ngo_name', inv.ngo_name,
    'ngo_email', inv.ngo_email,
    'status', inv.status,
    'expires_at', inv.expires_at,
    'invited_by', inv.invited_by,
    'invitation_token', inv.invitation_token
  );
END;
$$;

REVOKE ALL ON FUNCTION public.verify_ngo_invitation(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.verify_ngo_invitation(TEXT) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 4. Storage Bucket Hardening: enforce private flags, 50MB limit, and safe
--    MIME allowlists (blocks HTML/SVG/JS uploads that could cause stored XSS)
-- ----------------------------------------------------------------------------
UPDATE storage.buckets
SET
  public = false,
  file_size_limit = 52428800,
  allowed_mime_types = ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/csv',
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif'
  ]
WHERE id IN ('company-documents', 'ngo-documents', 'fund-request-attachments', 'kpi-evidence');

UPDATE storage.buckets
SET
  public = true,
  file_size_limit = 52428800,
  allowed_mime_types = ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/csv',
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif'
  ]
WHERE id = 'general-documents';

UPDATE storage.buckets
SET
  public = true,
  file_size_limit = 20971520, -- 20MB for image assets
  allowed_mime_types = ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif'
  ]
WHERE id IN ('branding', 'project-photos', 'public-assets');

COMMIT;

-- ============================================================================
-- 5. POST-RUN VERIFICATION AUDIT (Should return 0 rows!)
-- ============================================================================
SELECT
  'RLS_DISABLED' AS check_type,
  'public'::text AS schemaname,
  tablename::text AS tablename,
  ''::text AS policyname,
  ''::text AS cmd,
  ''::text AS detail
FROM pg_tables
WHERE schemaname = 'public' AND rowsecurity = false

UNION ALL

SELECT
  'PERMISSIVE_POLICY' AS check_type,
  schemaname::text,
  tablename::text,
  policyname::text,
  cmd::text,
  COALESCE(qual, '') || ' | CHECK: ' || COALESCE(with_check, '') AS detail
FROM pg_policies
WHERE schemaname IN ('public', 'storage')
  AND (
    qual IN ('true', '(true)', '(auth.role() = ''authenticated''::text)', '(auth.uid() IS NOT NULL)')
    OR with_check IN ('true', '(true)', '(auth.role() = ''authenticated''::text)', '(auth.uid() IS NOT NULL)')
  )
ORDER BY check_type, schemaname, tablename, policyname;
