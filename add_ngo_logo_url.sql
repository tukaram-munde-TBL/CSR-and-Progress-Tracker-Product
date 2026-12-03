-- Add missing logo_url column to ngos table
ALTER TABLE public.ngos ADD COLUMN IF NOT EXISTS logo_url text;
ALTER TABLE public.ngos ADD COLUMN IF NOT EXISTS profile_complete boolean DEFAULT false;

-- Force reload of schema so the frontend immediately sees the new column
NOTIFY pgrst, 'reload schema';