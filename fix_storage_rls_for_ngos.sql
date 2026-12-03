-- Fix: Allow NGO users to generate signed URLs for company dashboard images and shared documents
-- This grants SELECT access on the storage.objects table for the 'company-documents' bucket
-- but only for companies the NGO is directly linked to or assigned projects for.

BEGIN;

-- Drop existing policy if it exists to avoid conflicts
DROP POLICY IF EXISTS "NGOs can view assigned company documents" ON storage.objects;

-- Create the new policy
CREATE POLICY "NGOs can view assigned company documents" 
ON storage.objects FOR SELECT 
USING (
  bucket_id = 'company-documents' 
  AND (
    -- Condition 1: Primary Company Link (from ngos table)
    EXISTS (
      SELECT 1 FROM public.ngo_users nu
      JOIN public.ngos n ON nu.ngo_id = n.id
      WHERE nu.user_id = auth.uid()
      AND storage.objects.name LIKE (n.company_id::text || '/%')
    )
    OR
    -- Condition 2: Project-based Company Link (from project_ngos)
    EXISTS (
      SELECT 1 FROM public.ngo_users nu
      JOIN public.project_ngos pn ON nu.ngo_id = pn.ngo_id
      JOIN public.projects p ON pn.project_id = p.id
      WHERE nu.user_id = auth.uid()
      AND storage.objects.name LIKE (p.company_id::text || '/%')
    )
  )
);

COMMIT;
