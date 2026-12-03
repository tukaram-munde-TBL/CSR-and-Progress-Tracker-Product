-- ============================================================================
-- FIX SUPABASE AUTH 500 ("Database error querying schema") FOR IMPORTED USERS
-- ============================================================================
-- Cause:
--   import_users.sql inserted NULL into GoTrue string columns that Supabase
--   Auth scans as non-null Go strings (confirmation_token, recovery_token,
--   email_change, etc.), and omitted auth.identities rows.
--
-- Run this once in Supabase Dashboard -> SQL Editor. Safe & idempotent.
-- ============================================================================

BEGIN;

-- 1. Replace NULLs with empty strings on GoTrue token/change columns in auth.users
UPDATE auth.users
SET
  confirmation_token         = COALESCE(confirmation_token, ''),
  recovery_token             = COALESCE(recovery_token, ''),
  email_change_token_new     = COALESCE(email_change_token_new, ''),
  email_change               = COALESCE(email_change, ''),
  email_change_token_current = COALESCE(email_change_token_current, ''),
  phone_change               = COALESCE(phone_change, ''),
  phone_change_token         = COALESCE(phone_change_token, ''),
  reauthentication_token     = COALESCE(reauthentication_token, ''),
  aud                        = COALESCE(NULLIF(aud, ''), 'authenticated'),
  role                       = COALESCE(NULLIF(role, ''), 'authenticated'),
  is_sso_user                = COALESCE(is_sso_user, false),
  is_anonymous               = COALESCE(is_anonymous, false),
  raw_app_meta_data          = COALESCE(raw_app_meta_data, '{"provider":"email","providers":["email"]}'::jsonb)
WHERE
  confirmation_token IS NULL
  OR recovery_token IS NULL
  OR email_change_token_new IS NULL
  OR email_change IS NULL
  OR email_change_token_current IS NULL
  OR phone_change IS NULL
  OR phone_change_token IS NULL
  OR reauthentication_token IS NULL
  OR is_sso_user IS NULL
  OR is_anonymous IS NULL;

-- 2. Backfill missing email rows in auth.identities for imported users
INSERT INTO auth.identities (
  id,
  user_id,
  provider_id,
  identity_data,
  provider,
  last_sign_in_at,
  created_at,
  updated_at
)
SELECT
  gen_random_uuid(),
  u.id,
  u.id::text,
  jsonb_build_object(
    'sub', u.id::text,
    'email', u.email,
    'email_verified', COALESCE((u.raw_user_meta_data->>'email_verified')::boolean, true),
    'phone_verified', false
  ),
  'email',
  u.last_sign_in_at,
  COALESCE(u.created_at, NOW()),
  COALESCE(u.updated_at, NOW())
FROM auth.users u
WHERE u.email IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM auth.identities i
    WHERE i.user_id = u.id
      AND i.provider = 'email'
  );

COMMIT;
