-- Run this in your Supabase SQL Editor: https://supabase.com/dashboard/project/_/sql

-- 1. Ensure the buckets exist (if they don't, this will create them as Private buckets)
INSERT INTO storage.buckets (id, name, public)
VALUES 
  ('company-documents', 'company-documents', false),
  ('ngo-documents', 'ngo-documents', false)
ON CONFLICT (id) DO NOTHING;

-- 2. Create Storage RLS Policies for company-documents
CREATE POLICY "Allow authenticated users to read company-documents" 
ON storage.objects FOR SELECT 
TO authenticated 
USING ( bucket_id = 'company-documents' );

CREATE POLICY "Allow authenticated users to upload company-documents" 
ON storage.objects FOR INSERT 
TO authenticated 
WITH CHECK ( bucket_id = 'company-documents' );

CREATE POLICY "Allow authenticated users to update company-documents" 
ON storage.objects FOR UPDATE 
TO authenticated 
USING ( bucket_id = 'company-documents' );

-- 3. Create Storage RLS Policies for ngo-documents
CREATE POLICY "Allow authenticated users to read ngo-documents" 
ON storage.objects FOR SELECT 
TO authenticated 
USING ( bucket_id = 'ngo-documents' );

CREATE POLICY "Allow authenticated users to upload ngo-documents" 
ON storage.objects FOR INSERT 
TO authenticated 
WITH CHECK ( bucket_id = 'ngo-documents' );

CREATE POLICY "Allow authenticated users to update ngo-documents" 
ON storage.objects FOR UPDATE 
TO authenticated 
USING ( bucket_id = 'ngo-documents' );
