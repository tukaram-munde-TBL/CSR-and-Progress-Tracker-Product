-- ============================================================================
-- Fix NGO Signup Token Validation
-- ============================================================================
-- This script creates a secure RPC function that allows anonymous users
-- to validate their NGO invitation token during signup without exposing
-- the entire ngo_invitations table to public reads.
--
-- INSTRUCTIONS: Run this snippet in your Supabase SQL Editor.
-- ============================================================================

CREATE OR REPLACE FUNCTION verify_ngo_invitation
(token TEXT)
RETURNS JSONB AS $$
DECLARE
  inv RECORD;
BEGIN
  SELECT
    ni.id,
    ni.company_id,
    ni.ngo_name,
    ni.ngo_email,
    ni.status,
    ni.expires_at,
    ni.invited_by,
    ni.supabase_user_id,
    c.name as company_name
  INTO inv
  FROM ngo_invitations ni
    JOIN companies c ON ni.company_id = c.id
  WHERE ni.invitation_token = token
  LIMIT 1;

  IF inv IS NULL THEN
  RETURN jsonb_build_object('valid', false, 'error', 'Invalid or expired invitation');
END
IF;

  RETURN jsonb_build_object(
    'valid', true,
    'id', inv.id,
    'company_id', inv.company_id,
    'ngo_name', inv.ngo_name,
    'ngo_email', inv.ngo_email,
    'status', inv.status,
    'expires_at', inv.expires_at,
    'invited_by', inv.invited_by,
    'supabase_user_id', inv.supabase_user_id,
    'companies', jsonb_build_object('name', inv.company_name)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execution to anonymous and authenticated users
GRANT EXECUTE ON FUNCTION verify_ngo_invitation
(TEXT) TO anon, authenticated;
