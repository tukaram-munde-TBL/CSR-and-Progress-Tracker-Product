-- ============================================================================
-- Add Dashboard Images Column to Companies
-- ============================================================================

ALTER TABLE public.companies 
ADD COLUMN IF NOT EXISTS dashboard_images text[] DEFAULT '{}';
