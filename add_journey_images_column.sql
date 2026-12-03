-- Run this SQL in your Supabase SQL Editor to add the journey_images column
ALTER TABLE public.companies 
ADD COLUMN IF NOT EXISTS journey_images text[] DEFAULT '{}'::text[];
