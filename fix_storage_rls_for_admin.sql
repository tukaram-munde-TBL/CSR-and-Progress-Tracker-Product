-- ============================================================================
-- FIX STORAGE RLS POLICIES FOR ADMIN ACCESS & COMPANY UPLOADS
-- ============================================================================
-- Issue: Admin users (or company users) updating company settings/background images
-- get a 400 Bad Request: "StorageApiError: new row violates row-level security policy"
-- Cause: RLS policies on storage.objects only checked company_users for user_id = auth.uid(),
-- which evaluated to null for Admin users.
-- Solution: Add Admin profile check (LOWER(profiles.role) LIKE '%admin%') to storage.objects
-- RLS policies across storage buckets.
-- ============================================================================

BEGIN;

-- 1. Ensure storage buckets exist
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES 
  ('company-documents', 'company-documents', false, 52428800, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  ('ngo-documents', 'ngo-documents', false, 52428800, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  ('general-documents', 'general-documents', false, 52428800, ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
ON CONFLICT (id) DO UPDATE SET public = false;

-- ----------------------------------------------------------------------------
-- 2. COMPANY-DOCUMENTS BUCKET RLS POLICIES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Companies can upload their own documents" ON storage.objects;
DROP POLICY IF EXISTS "Companies can view their own documents" ON storage.objects;
DROP POLICY IF EXISTS "Companies can update their own documents" ON storage.objects;
DROP POLICY IF EXISTS "Companies can delete their own documents" ON storage.objects;
DROP POLICY IF EXISTS "Companies and admins can upload company documents" ON storage.objects;
DROP POLICY IF EXISTS "Companies and admins can view company documents" ON storage.objects;
DROP POLICY IF EXISTS "Companies and admins can update company documents" ON storage.objects;
DROP POLICY IF EXISTS "Companies and admins can delete company documents" ON storage.objects;

-- INSERT Policy
CREATE POLICY "Companies and admins can upload company documents"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'company-documents' AND (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND LOWER(profiles.role) LIKE '%admin%'
    )
    OR
    (storage.foldername(name))[1] = (SELECT company_id::text FROM public.company_users WHERE user_id = auth.uid() LIMIT 1)
  )
);

-- SELECT Policy
CREATE POLICY "Companies and admins can view company documents"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'company-documents' AND (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND LOWER(profiles.role) LIKE '%admin%'
    )
    OR
    (storage.foldername(name))[1] = (SELECT company_id::text FROM public.company_users WHERE user_id = auth.uid() LIMIT 1)
    OR
    EXISTS (
      SELECT 1 FROM public.ngo_users nu
      JOIN public.ngos n ON nu.ngo_id = n.id
      WHERE nu.user_id = auth.uid()
      AND storage.objects.name LIKE (n.company_id::text || '/%')
    )
    OR
    EXISTS (
      SELECT 1 FROM public.ngo_users nu
      JOIN public.project_ngos pn ON nu.ngo_id = pn.ngo_id
      JOIN public.projects p ON pn.project_id = p.id
      WHERE nu.user_id = auth.uid()
      AND storage.objects.name LIKE (p.company_id::text || '/%')
    )
  )
);

-- UPDATE Policy
CREATE POLICY "Companies and admins can update company documents"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'company-documents' AND (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND LOWER(profiles.role) LIKE '%admin%'
    )
    OR
    (storage.foldername(name))[1] = (SELECT company_id::text FROM public.company_users WHERE user_id = auth.uid() LIMIT 1)
  )
);

-- DELETE Policy
CREATE POLICY "Companies and admins can delete company documents"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'company-documents' AND (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND LOWER(profiles.role) LIKE '%admin%'
    )
    OR
    (storage.foldername(name))[1] = (SELECT company_id::text FROM public.company_users WHERE user_id = auth.uid() LIMIT 1)
  )
);

-- ----------------------------------------------------------------------------
-- 3. NGO-DOCUMENTS BUCKET RLS POLICIES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "NGOs can upload their own documents" ON storage.objects;
DROP POLICY IF EXISTS "NGOs can view their own documents" ON storage.objects;
DROP POLICY IF EXISTS "NGOs can update their own documents" ON storage.objects;
DROP POLICY IF EXISTS "NGOs can delete their own documents" ON storage.objects;
DROP POLICY IF EXISTS "NGOs and admins can upload ngo documents" ON storage.objects;
DROP POLICY IF EXISTS "NGOs, companies and admins can view ngo documents" ON storage.objects;
DROP POLICY IF EXISTS "NGOs and admins can update ngo documents" ON storage.objects;
DROP POLICY IF EXISTS "NGOs and admins can delete ngo documents" ON storage.objects;

CREATE POLICY "NGOs and admins can upload ngo documents"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'ngo-documents' AND (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND LOWER(profiles.role) LIKE '%admin%'
    )
    OR
    (storage.foldername(name))[1] = (SELECT ngo_id::text FROM public.ngo_users WHERE user_id = auth.uid() LIMIT 1)
  )
);

CREATE POLICY "NGOs, companies and admins can view ngo documents"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'ngo-documents' AND (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND LOWER(profiles.role) LIKE '%admin%'
    )
    OR
    (storage.foldername(name))[1] = (SELECT ngo_id::text FROM public.ngo_users WHERE user_id = auth.uid() LIMIT 1)
    OR
    EXISTS (
      SELECT 1 FROM public.company_users cu
      JOIN public.ngos n ON n.company_id = cu.company_id
      WHERE cu.user_id = auth.uid()
        AND (storage.foldername(name))[1] = n.id::text
    )
  )
);

CREATE POLICY "NGOs and admins can update ngo documents"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'ngo-documents' AND (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND LOWER(profiles.role) LIKE '%admin%'
    )
    OR
    (storage.foldername(name))[1] = (SELECT ngo_id::text FROM public.ngo_users WHERE user_id = auth.uid() LIMIT 1)
  )
);

CREATE POLICY "NGOs and admins can delete ngo documents"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'ngo-documents' AND (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND LOWER(profiles.role) LIKE '%admin%'
    )
    OR
    (storage.foldername(name))[1] = (SELECT ngo_id::text FROM public.ngo_users WHERE user_id = auth.uid() LIMIT 1)
  )
);

COMMIT;
