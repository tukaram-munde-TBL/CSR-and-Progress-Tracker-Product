-- ============================================================================
-- CREATE STORAGE BUCKETS FOR CSR SAAS PLATFORM
-- ============================================================================
-- This script creates all necessary storage buckets with proper RLS policies
-- Run this in your Supabase SQL Editor
-- ============================================================================

-- ============================================================================
-- 1. COMPANY DOCUMENTS BUCKET
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'company-documents',
  'company-documents',
  false, -- Private bucket
  52428800, -- 50MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 52428800,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

-- RLS Policies for company-documents
DROP POLICY IF EXISTS "Companies can upload their own documents" ON storage.objects;
CREATE POLICY "Companies can upload their own documents"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'company-documents' AND
  (storage.foldername(name))[1] = (SELECT company_id::text FROM company_users WHERE user_id = auth.uid() LIMIT 1)
);

DROP POLICY IF EXISTS "Companies can view their own documents" ON storage.objects;
CREATE POLICY "Companies can view their own documents"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'company-documents' AND
  (storage.foldername(name))[1] = (SELECT company_id::text FROM company_users WHERE user_id = auth.uid() LIMIT 1)
);

DROP POLICY IF EXISTS "Companies can update their own documents" ON storage.objects;
CREATE POLICY "Companies can update their own documents"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'company-documents' AND
  (storage.foldername(name))[1] = (SELECT company_id::text FROM company_users WHERE user_id = auth.uid() LIMIT 1)
);

DROP POLICY IF EXISTS "Companies can delete their own documents" ON storage.objects;
CREATE POLICY "Companies can delete their own documents"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'company-documents' AND
  (storage.foldername(name))[1] = (SELECT company_id::text FROM company_users WHERE user_id = auth.uid() LIMIT 1)
);

-- ============================================================================
-- 2. NGO DOCUMENTS BUCKET
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'ngo-documents',
  'ngo-documents',
  false, -- Private bucket
  52428800, -- 50MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 52428800,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

-- RLS Policies for ngo-documents
DROP POLICY IF EXISTS "NGOs can upload their own documents" ON storage.objects;
CREATE POLICY "NGOs can upload their own documents"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'ngo-documents' AND
  (storage.foldername(name))[1] = (SELECT ngo_id::text FROM ngo_users WHERE user_id = auth.uid() LIMIT 1)
);

DROP POLICY IF EXISTS "NGOs can view their own documents" ON storage.objects;
CREATE POLICY "NGOs can view their own documents"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'ngo-documents' AND (
    -- NGO can view their own documents
    (storage.foldername(name))[1] = (SELECT ngo_id::text FROM ngo_users WHERE user_id = auth.uid() LIMIT 1)
    OR
    -- Company can view documents from NGOs they invited
    EXISTS (
      SELECT 1 FROM company_users cu
      JOIN ngos n ON n.company_id = cu.company_id
      WHERE cu.user_id = auth.uid()
        AND (storage.foldername(name))[1] = n.id::text
    )
  )
);

DROP POLICY IF EXISTS "NGOs can update their own documents" ON storage.objects;
CREATE POLICY "NGOs can update their own documents"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'ngo-documents' AND
  (storage.foldername(name))[1] = (SELECT ngo_id::text FROM ngo_users WHERE user_id = auth.uid() LIMIT 1)
);

DROP POLICY IF EXISTS "NGOs can delete their own documents" ON storage.objects;
CREATE POLICY "NGOs can delete their own documents"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'ngo-documents' AND
  (storage.foldername(name))[1] = (SELECT ngo_id::text FROM ngo_users WHERE user_id = auth.uid() LIMIT 1)
);

-- ============================================================================
-- 3. FUND REQUEST ATTACHMENTS BUCKET
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'fund-request-attachments',
  'fund-request-attachments',
  false, -- Private bucket
  10485760, -- 10MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

-- RLS Policies for fund-request-attachments
DROP POLICY IF EXISTS "NGOs can upload fund request attachments" ON storage.objects;
CREATE POLICY "NGOs can upload fund request attachments"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'fund-request-attachments' AND
  EXISTS (SELECT 1 FROM ngo_users WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Users can view fund request attachments" ON storage.objects;
CREATE POLICY "Users can view fund request attachments"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'fund-request-attachments' AND (
    -- NGO can view their own attachments
    EXISTS (
      SELECT 1 FROM ngo_users nu
      WHERE nu.user_id = auth.uid()
        AND (storage.foldername(name))[2] = nu.ngo_id::text
    )
    OR
    -- Company can view attachments for their projects
    EXISTS (
      SELECT 1 FROM company_users cu
      JOIN projects p ON p.company_id = cu.company_id
      WHERE cu.user_id = auth.uid()
        AND (storage.foldername(name))[1] = p.id::text
    )
  )
);

DROP POLICY IF EXISTS "NGOs can delete their fund request attachments" ON storage.objects;
CREATE POLICY "NGOs can delete their fund request attachments"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'fund-request-attachments' AND
  EXISTS (
    SELECT 1 FROM ngo_users nu
    WHERE nu.user_id = auth.uid()
      AND (storage.foldername(name))[2] = nu.ngo_id::text
  )
);

-- ============================================================================
-- 4. KPI EVIDENCE BUCKET
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'kpi-evidence',
  'kpi-evidence',
  false, -- Private bucket
  52428800, -- 50MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'video/mp4', 'video/quicktime']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 52428800,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'video/mp4', 'video/quicktime'];

-- RLS Policies for kpi-evidence
DROP POLICY IF EXISTS "NGOs can upload KPI evidence" ON storage.objects;
CREATE POLICY "NGOs can upload KPI evidence"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'kpi-evidence' AND
  EXISTS (SELECT 1 FROM ngo_users WHERE user_id = auth.uid())
);

DROP POLICY IF EXISTS "Users can view KPI evidence" ON storage.objects;
CREATE POLICY "Users can view KPI evidence"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'kpi-evidence' AND (
    -- NGO can view their own evidence
    EXISTS (
      SELECT 1 FROM ngo_users nu
      JOIN project_ngos pn ON pn.ngo_id = nu.ngo_id
      WHERE nu.user_id = auth.uid()
        AND (storage.foldername(name))[1] = pn.project_id::text
    )
    OR
    -- Company can view evidence for their projects
    EXISTS (
      SELECT 1 FROM company_users cu
      JOIN projects p ON p.company_id = cu.company_id
      WHERE cu.user_id = auth.uid()
        AND (storage.foldername(name))[1] = p.id::text
    )
  )
);

DROP POLICY IF EXISTS "NGOs can delete their KPI evidence" ON storage.objects;
CREATE POLICY "NGOs can delete their KPI evidence"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'kpi-evidence' AND
  EXISTS (SELECT 1 FROM ngo_users WHERE user_id = auth.uid())
);

-- ============================================================================
-- 5. PROJECT PHOTOS BUCKET
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'project-photos',
  'project-photos',
  false, -- Private bucket
  10485760, -- 10MB limit per photo
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

-- RLS Policies for project-photos
DROP POLICY IF EXISTS "NGOs can upload project photos" ON storage.objects;
CREATE POLICY "NGOs can upload project photos"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'project-photos' AND
  EXISTS (
    SELECT 1 FROM ngo_users nu
    JOIN project_ngos pn ON pn.ngo_id = nu.ngo_id
    WHERE nu.user_id = auth.uid()
      AND (storage.foldername(name))[1] = pn.project_id::text
  )
);

DROP POLICY IF EXISTS "Users can view project photos" ON storage.objects;
CREATE POLICY "Users can view project photos"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'project-photos' AND (
    -- NGO can view photos for their projects
    EXISTS (
      SELECT 1 FROM ngo_users nu
      JOIN project_ngos pn ON pn.ngo_id = nu.ngo_id
      WHERE nu.user_id = auth.uid()
        AND (storage.foldername(name))[1] = pn.project_id::text
    )
    OR
    -- Company can view photos for their projects
    EXISTS (
      SELECT 1 FROM company_users cu
      JOIN projects p ON p.company_id = cu.company_id
      WHERE cu.user_id = auth.uid()
        AND (storage.foldername(name))[1] = p.id::text
    )
  )
);

DROP POLICY IF EXISTS "NGOs can delete their project photos" ON storage.objects;
CREATE POLICY "NGOs can delete their project photos"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'project-photos' AND
  EXISTS (
    SELECT 1 FROM ngo_users nu
    JOIN project_ngos pn ON pn.ngo_id = nu.ngo_id
    WHERE nu.user_id = auth.uid()
      AND (storage.foldername(name))[1] = pn.project_id::text
  )
);

-- ============================================================================
-- 6. GENERAL DOCUMENTS BUCKET (for miscellaneous uploads)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'general-documents',
  'general-documents',
  false, -- Private bucket
  52428800, -- 50MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 52428800,
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];

-- RLS Policies for general-documents
DROP POLICY IF EXISTS "Authenticated users can upload general documents" ON storage.objects;
CREATE POLICY "Authenticated users can upload general documents"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'general-documents');

DROP POLICY IF EXISTS "Users can view general documents" ON storage.objects;
CREATE POLICY "Users can view general documents"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'general-documents' AND (
    -- Users can view documents in folders they created
    (storage.foldername(name))[1] = auth.uid()::text
    OR
    -- Company users can view documents in their company folder
    EXISTS (
      SELECT 1 FROM company_users cu
      WHERE cu.user_id = auth.uid()
        AND (storage.foldername(name))[1] = cu.company_id::text
    )
    OR
    -- NGO users can view documents in their NGO folder
    EXISTS (
      SELECT 1 FROM ngo_users nu
      WHERE nu.user_id = auth.uid()
        AND (storage.foldername(name))[1] = nu.ngo_id::text
    )
  )
);

DROP POLICY IF EXISTS "Users can delete their general documents" ON storage.objects;
CREATE POLICY "Users can delete their general documents"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'general-documents' AND (
    (storage.foldername(name))[1] = auth.uid()::text
    OR
    EXISTS (
      SELECT 1 FROM company_users cu
      WHERE cu.user_id = auth.uid()
        AND (storage.foldername(name))[1] = cu.company_id::text
    )
    OR
    EXISTS (
      SELECT 1 FROM ngo_users nu
      WHERE nu.user_id = auth.uid()
        AND (storage.foldername(name))[1] = nu.ngo_id::text
    )
  )
);

-- ============================================================================
-- VERIFICATION
-- ============================================================================
SELECT 
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types,
  created_at
FROM storage.buckets
WHERE id IN (
  'company-documents',
  'ngo-documents',
  'fund-request-attachments',
  'kpi-evidence',
  'project-photos',
  'general-documents'
)
ORDER BY id;

SELECT 'All storage buckets created successfully! ✅' as status;

