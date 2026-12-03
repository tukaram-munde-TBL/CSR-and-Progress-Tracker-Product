-- ============================================================================
-- SECURITY HARDENING MIGRATION (Phase 1 & Phase 2)
-- ============================================================================
-- Run this entire script in the Supabase Dashboard -> SQL Editor.
-- It implements:
--   1. Privilege escalation protection trigger on public.profiles
--   2. Tenant-isolated RLS policies across all gantt_* tables (replaces
--      overly permissive auth.role() = 'authenticated' and anon leaks)
--   3. Strict folder-level tenant isolation for Supabase Storage buckets
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. SECURITY HELPER FUNCTIONS (SECURITY DEFINER to prevent RLS recursion)
-- ============================================================================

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
      AND gp.client_id = target_client_id
  );
$$;

CREATE OR REPLACE FUNCTION public.can_access_client_gantt(target_client_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_platform_admin()
      OR public.is_project_admin_for_client(target_client_id)
      OR public.user_belongs_to_client(target_client_id);
$$;

CREATE OR REPLACE FUNCTION public.can_write_client_gantt(target_client_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.is_platform_admin()
      OR public.is_project_admin_for_client(target_client_id);
$$;


-- ============================================================================
-- 2. PREVENT SELF-PRIVILEGE ESCALATION ON public.profiles
-- ============================================================================

CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_uid uuid := auth.uid();
  is_admin boolean := public.is_platform_admin();
  new_role_lower text := LOWER(TRIM(COALESCE(NEW.role, '')));
BEGIN
  -- Allow server-side / service_role / auth triggers (auth.uid() is NULL)
  -- and existing platform admins.
  IF caller_uid IS NULL OR is_admin THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- Block self-registration with privileged roles
    IF new_role_lower IN ('admin', 'global_admin', 'project_admin', 'super_admin') THEN
      RAISE EXCEPTION 'Unauthorized: Cannot self-assign privileged role "%".', NEW.role;
    END IF;
    -- Non-admins cannot self-assign client_id or project admin arrays on insert
    IF NEW.client_id IS NOT NULL OR COALESCE(array_length(NEW.assigned_projects, 1), 0) > 0 THEN
      RAISE EXCEPTION 'Unauthorized: Cannot self-assign client or project access.';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    -- Prevent changing client_id or assigned_projects
    IF NEW.client_id IS DISTINCT FROM OLD.client_id
       OR NEW.assigned_projects IS DISTINCT FROM OLD.assigned_projects THEN
      RAISE EXCEPTION 'Unauthorized: Only administrators may modify client or project assignments.';
    END IF;

    -- Prevent role escalation or changing an already-assigned role
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      IF new_role_lower IN ('admin', 'global_admin', 'project_admin', 'super_admin') THEN
        RAISE EXCEPTION 'Unauthorized: Cannot escalate role to "%".', NEW.role;
      END IF;
      IF OLD.role IS NOT NULL AND TRIM(OLD.role) <> '' THEN
        RAISE EXCEPTION 'Unauthorized: Only administrators may change an existing user role.';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_privilege_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_privilege_escalation
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- Tighten profiles RLS (drop ALL existing policies first to avoid leftover permissive rules)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
DO $$
DECLARE
  pol record;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.profiles', pol.policyname);
  END LOOP;
END $$;

CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id OR public.is_platform_admin());

CREATE POLICY "Users can insert their own profile"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id OR public.is_platform_admin())
  WITH CHECK (auth.uid() = id OR public.is_platform_admin());


-- ============================================================================
-- 3. HARDEN GANTT_* TABLE RLS POLICIES (TENANT ISOLATION + NO ANON LEAKS)
-- ============================================================================

-- Enable RLS and drop ALL existing policies on every gantt_* table
-- (ensures no legacy permissive/anon policies like "Allow all operations for gantt_mom_meetings" remain)
DO $$
DECLARE
  tbl text;
  pol record;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'gantt_projects',
    'gantt_tasks',
    'gantt_expenses',
    'gantt_time_logs',
    'gantt_client_bg_images',
    'gantt_map_markers',
    'gantt_client_evolutions',
    'gantt_mom_meetings',
    'gantt_mom_action_items',
    'gantt_mom_dropdown_options',
    'gantt_client_roadmap'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
    FOR pol IN
      SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = tbl
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, tbl);
    END LOOP;
  END LOOP;
END $$;

-- gantt_projects: Admins, assigned project_admins, or users belonging to client_id
CREATE POLICY "Tenant read gantt_projects"
  ON public.gantt_projects FOR SELECT TO authenticated
  USING (
    public.is_platform_admin()
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND LOWER(COALESCE(p.role, '')) = 'project_admin'
        AND gantt_projects.id = ANY(COALESCE(p.assigned_projects, '{}'::uuid[]))
    )
    OR public.user_belongs_to_client(client_id)
  );

CREATE POLICY "Admin write gantt_projects"
  ON public.gantt_projects FOR ALL TO authenticated
  USING (
    public.is_platform_admin()
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid()
        AND LOWER(COALESCE(p.role, '')) = 'project_admin'
        AND gantt_projects.id = ANY(COALESCE(p.assigned_projects, '{}'::uuid[]))
    )
  )
  WITH CHECK (
    public.is_platform_admin()
    OR public.is_project_admin_for_client(client_id)
  );

-- gantt_tasks
CREATE POLICY "Tenant read gantt_tasks"
  ON public.gantt_tasks FOR SELECT TO authenticated
  USING (public.can_access_client_gantt(client_id));

CREATE POLICY "Admin write gantt_tasks"
  ON public.gantt_tasks FOR ALL TO authenticated
  USING (public.can_write_client_gantt(client_id))
  WITH CHECK (public.can_write_client_gantt(client_id));

-- gantt_expenses
CREATE POLICY "Tenant read gantt_expenses"
  ON public.gantt_expenses FOR SELECT TO authenticated
  USING (public.can_access_client_gantt(client_id));

CREATE POLICY "Admin write gantt_expenses"
  ON public.gantt_expenses FOR ALL TO authenticated
  USING (public.can_write_client_gantt(client_id))
  WITH CHECK (public.can_write_client_gantt(client_id));

-- gantt_time_logs
CREATE POLICY "Tenant read gantt_time_logs"
  ON public.gantt_time_logs FOR SELECT TO authenticated
  USING (public.can_access_client_gantt(client_id));

CREATE POLICY "Admin write gantt_time_logs"
  ON public.gantt_time_logs FOR ALL TO authenticated
  USING (public.can_write_client_gantt(client_id))
  WITH CHECK (public.can_write_client_gantt(client_id));

-- gantt_client_bg_images
CREATE POLICY "Tenant read gantt_client_bg_images"
  ON public.gantt_client_bg_images FOR SELECT TO authenticated
  USING (public.can_access_client_gantt(client_id));

CREATE POLICY "Admin write gantt_client_bg_images"
  ON public.gantt_client_bg_images FOR ALL TO authenticated
  USING (public.can_write_client_gantt(client_id))
  WITH CHECK (public.can_write_client_gantt(client_id));

-- gantt_map_markers
CREATE POLICY "Tenant read gantt_map_markers"
  ON public.gantt_map_markers FOR SELECT TO authenticated
  USING (public.can_access_client_gantt(client_id));

CREATE POLICY "Admin write gantt_map_markers"
  ON public.gantt_map_markers FOR ALL TO authenticated
  USING (public.can_write_client_gantt(client_id))
  WITH CHECK (public.can_write_client_gantt(client_id));

-- gantt_client_evolutions
CREATE POLICY "Tenant read gantt_client_evolutions"
  ON public.gantt_client_evolutions FOR SELECT TO authenticated
  USING (public.can_access_client_gantt(client_id));

CREATE POLICY "Admin write gantt_client_evolutions"
  ON public.gantt_client_evolutions FOR ALL TO authenticated
  USING (public.can_write_client_gantt(client_id))
  WITH CHECK (public.can_write_client_gantt(client_id));

-- gantt_client_roadmap
CREATE POLICY "Tenant read gantt_client_roadmap"
  ON public.gantt_client_roadmap FOR SELECT TO authenticated
  USING (public.can_access_client_gantt(client_id));

CREATE POLICY "Admin write gantt_client_roadmap"
  ON public.gantt_client_roadmap FOR ALL TO authenticated
  USING (public.can_write_client_gantt(client_id))
  WITH CHECK (public.can_write_client_gantt(client_id));

-- gantt_mom_meetings (No anonymous reads; non-viewer tenant members & admins can manage)
CREATE POLICY "Tenant read gantt_mom_meetings"
  ON public.gantt_mom_meetings FOR SELECT TO authenticated
  USING (public.can_access_client_gantt(client_id));

CREATE POLICY "Tenant write gantt_mom_meetings"
  ON public.gantt_mom_meetings FOR ALL TO authenticated
  USING (public.can_access_client_gantt(client_id) AND NOT public.is_viewer_role())
  WITH CHECK (public.can_access_client_gantt(client_id) AND NOT public.is_viewer_role());

-- gantt_mom_action_items
CREATE POLICY "Tenant read gantt_mom_action_items"
  ON public.gantt_mom_action_items FOR SELECT TO authenticated
  USING (public.can_access_client_gantt(client_id));

CREATE POLICY "Tenant write gantt_mom_action_items"
  ON public.gantt_mom_action_items FOR ALL TO authenticated
  USING (public.can_access_client_gantt(client_id) AND NOT public.is_viewer_role())
  WITH CHECK (public.can_access_client_gantt(client_id) AND NOT public.is_viewer_role());

-- gantt_mom_dropdown_options
CREATE POLICY "Tenant read gantt_mom_dropdown_options"
  ON public.gantt_mom_dropdown_options FOR SELECT TO authenticated
  USING (public.can_access_client_gantt(client_id));

CREATE POLICY "Tenant write gantt_mom_dropdown_options"
  ON public.gantt_mom_dropdown_options FOR ALL TO authenticated
  USING (public.can_access_client_gantt(client_id) AND NOT public.is_viewer_role())
  WITH CHECK (public.can_access_client_gantt(client_id) AND NOT public.is_viewer_role());


-- ============================================================================
-- 4. STORAGE BUCKET TENANT ISOLATION (company-documents & ngo-documents)
-- ============================================================================

-- Remove overly-broad authenticated read policies from create_all_buckets.sql
DROP POLICY IF EXISTS "Allow authenticated users to read company documents" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to read ngo documents" ON storage.objects;
DROP POLICY IF EXISTS "Companies and admins can upload company documents" ON storage.objects;
DROP POLICY IF EXISTS "Companies and admins can view company documents" ON storage.objects;
DROP POLICY IF EXISTS "Companies and admins can update company documents" ON storage.objects;
DROP POLICY IF EXISTS "Companies and admins can delete company documents" ON storage.objects;
DROP POLICY IF EXISTS "NGOs and admins can upload ngo documents" ON storage.objects;
DROP POLICY IF EXISTS "NGOs and admins can view ngo documents" ON storage.objects;
DROP POLICY IF EXISTS "NGOs and admins can update ngo documents" ON storage.objects;
DROP POLICY IF EXISTS "NGOs and admins can delete ngo documents" ON storage.objects;

-- Ensure private buckets remain private
UPDATE storage.buckets
SET public = false
WHERE id IN ('company-documents', 'ngo-documents', 'fund-request-attachments', 'kpi-evidence');

-- company-documents: Strict folder-level isolation by company_id
CREATE POLICY "Companies and admins can upload company documents"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'company-documents' AND (
      public.is_platform_admin()
      OR ((storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
          AND public.user_belongs_to_client(((storage.foldername(name))[1])::uuid))
    )
  );

CREATE POLICY "Companies and admins can view company documents"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'company-documents' AND (
      public.is_platform_admin()
      OR ((storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
          AND public.user_belongs_to_client(((storage.foldername(name))[1])::uuid))
      OR EXISTS (
        SELECT 1 FROM public.ngo_users nu
        JOIN public.ngos n ON nu.ngo_id = n.id
        WHERE nu.user_id = auth.uid()
          AND (storage.foldername(name))[1] = n.company_id::text
      )
      OR EXISTS (
        SELECT 1 FROM public.ngo_users nu
        JOIN public.project_ngos pn ON nu.ngo_id = pn.ngo_id
        JOIN public.projects p ON pn.project_id = p.id
        WHERE nu.user_id = auth.uid()
          AND (storage.foldername(name))[1] = p.company_id::text
      )
    )
  );

CREATE POLICY "Companies and admins can update company documents"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'company-documents' AND (
      public.is_platform_admin()
      OR ((storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
          AND public.user_belongs_to_client(((storage.foldername(name))[1])::uuid))
    )
  );

CREATE POLICY "Companies and admins can delete company documents"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'company-documents' AND (
      public.is_platform_admin()
      OR ((storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
          AND public.user_belongs_to_client(((storage.foldername(name))[1])::uuid))
    )
  );

-- ngo-documents: Strict folder-level isolation by ngo_id
CREATE POLICY "NGOs and admins can upload ngo documents"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'ngo-documents' AND (
      public.is_platform_admin()
      OR (storage.foldername(name))[1] IN (
        SELECT ngo_id::text FROM public.ngo_users WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "NGOs and admins can view ngo documents"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'ngo-documents' AND (
      public.is_platform_admin()
      OR (storage.foldername(name))[1] IN (
        SELECT ngo_id::text FROM public.ngo_users WHERE user_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1 FROM public.company_users cu
        JOIN public.ngos n ON n.company_id = cu.company_id
        WHERE cu.user_id = auth.uid()
          AND (storage.foldername(name))[1] = n.id::text
      )
    )
  );

CREATE POLICY "NGOs and admins can update ngo documents"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'ngo-documents' AND (
      public.is_platform_admin()
      OR (storage.foldername(name))[1] IN (
        SELECT ngo_id::text FROM public.ngo_users WHERE user_id = auth.uid()
      )
    )
  );

CREATE POLICY "NGOs and admins can delete ngo documents"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'ngo-documents' AND (
      public.is_platform_admin()
      OR (storage.foldername(name))[1] IN (
        SELECT ngo_id::text FROM public.ngo_users WHERE user_id = auth.uid()
      )
    )
  );

COMMIT;
