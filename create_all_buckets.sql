-- CRITICAL FIX: Create all missing Storage Buckets from old instances
INSERT INTO storage.buckets (id, name, public) 
VALUES 
  ('company-documents', 'company-documents', false),
  ('ngo-documents', 'ngo-documents', false),
  ('general-documents', 'general-documents', true),
  ('branding', 'branding', true),
  ('fund-request-attachments', 'fund-request-attachments', false),
  ('project-photos', 'project-photos', true),
  ('kpi-evidence', 'kpi-evidence', false),
  ('public-assets', 'public-assets', true)
ON CONFLICT (id) DO NOTHING;

-- NOTE: Do not grant blanket authenticated SELECT on private buckets.
-- Run security_hardening_rls.sql to apply folder-level tenant isolation on
-- company-documents and ngo-documents.
DROP POLICY IF EXISTS "Allow authenticated users to read company documents" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to read ngo documents" ON storage.objects;

-- Fix Storage Bucket Policies for general-documents, branding, project-photos, public-assets (public buckets)
DROP POLICY IF EXISTS "Allow public read general documents" ON storage.objects;
CREATE POLICY "Allow public read general documents"
  ON storage.objects
  FOR SELECT
  USING ( bucket_id IN ('general-documents', 'branding', 'project-photos', 'public-assets') );
