-- ============================================================
-- VERIFY RLS SECURITY (Read-Only Diagnostic Script)
-- Run in Supabase SQL Editor to audit all public tables & policies.
-- ============================================================

-- 1. Tables in `public` schema WITHOUT Row-Level Security enabled (should return 0 rows)
SELECT
  n.nspname AS schema_name,
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled,
  c.relforcerowsecurity AS rls_forced
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
  AND NOT c.relrowsecurity
ORDER BY c.relname;

-- 2. Policies that use overly broad `true` conditions (review carefully)
SELECT
  schemaname,
  tablename,
  policyname,
  cmd,
  roles,
  qual AS using_expression,
  with_check AS with_check_expression
FROM pg_policies
WHERE schemaname = 'public'
  AND (
    trim(coalesce(qual, '')) = 'true'
    OR trim(coalesce(with_check, '')) = 'true'
  )
ORDER BY tablename, policyname;

-- 3. Summary of all active RLS policies per table
SELECT
  tablename,
  count(*) AS policy_count
FROM pg_policies
WHERE schemaname = 'public'
GROUP BY tablename
ORDER BY tablename;
