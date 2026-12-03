-- Migration script to add financial details columns to company_entities table
-- Run this in your Supabase SQL Editor: https://supabase.com/dashboard/project/_/sql

ALTER TABLE company_entities
ADD COLUMN IF NOT EXISTS financial_year TEXT,
ADD COLUMN IF NOT EXISTS net_worth_crore NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS turnover_crore NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS net_profit_crore NUMERIC DEFAULT 0;

-- Force PostgREST to reload the schema cache so the UI immediately sees the new columns
NOTIFY pgrst, 'reload schema';
