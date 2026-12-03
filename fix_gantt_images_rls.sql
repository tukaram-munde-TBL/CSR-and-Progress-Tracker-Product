-- ============================================================================
-- FIX GANTT IMAGES AND LOGOS RLS
-- ============================================================================
-- Allows Gantt 'viewer', 'super_admin', and 'project_admin' roles to read
-- from the 'company-documents' bucket so logos and background images can load.
-- Also ensures 'gantt_client_bg_images' is readable by viewers.

BEGIN;

-- 1. Fix Storage Objects for company-documents
DROP POLICY IF EXISTS "Companies and admins can view company documents" ON storage.objects;

CREATE POLICY "Companies and admins can view company documents"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'company-documents' AND (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND (
          LOWER(profiles.role) LIKE '%admin%' 
          OR LOWER(profiles.role) = 'viewer'
          OR LOWER(profiles.role) = 'company user'
      )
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

-- 2. Fix gantt_client_bg_images if RLS is blocking viewers
ALTER TABLE IF EXISTS public.gantt_client_bg_images ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "BgImages: admins see all, clients see own" ON public.gantt_client_bg_images;

CREATE POLICY "BgImages: admins see all, clients see own" ON public.gantt_client_bg_images
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND (
          LOWER(profiles.role) LIKE '%admin%' 
          OR LOWER(profiles.role) = 'viewer'
          OR LOWER(profiles.role) = 'company user'
      )
    )
    OR
    client_id = (SELECT client_id FROM public.profiles WHERE id = auth.uid())
  );

COMMIT;
