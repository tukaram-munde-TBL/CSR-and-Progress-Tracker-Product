-- ============================================================================
-- Create Helper Function to Fix NGO Role
-- ============================================================================
-- This function can be called from the frontend to ensure the role is set correctly
-- It bypasses RLS since it uses SECURITY DEFINER
-- ============================================================================

CREATE OR REPLACE FUNCTION public.fix_ngo_user_role(user_id_param UUID, invitation_token_param TEXT)
RETURNS JSONB AS $$
DECLARE
  invitation_record RECORD;
  profile_record RECORD;
  ngo_record RECORD;
  user_email TEXT;
  ngo_id UUID;
  result JSONB;
BEGIN
  -- Verify the invitation exists and is pending
  SELECT * INTO invitation_record
  FROM ngo_invitations
  WHERE invitation_token = invitation_token_param
    AND status = 'pending'
  LIMIT 1;

  IF invitation_record IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Invitation not found or already used'
    );
  END IF;

  -- Get user email from auth.users (since profile might not exist yet)
  SELECT email INTO user_email
  FROM auth.users
  WHERE id = user_id_param;
  
  IF user_email IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'User not found in auth.users'
    );
  END IF;

  -- Verify the email matches (case-insensitive)
  IF LOWER(TRIM(invitation_record.ngo_email)) != LOWER(TRIM(user_email)) THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Email mismatch between invitation and user'
    );
  END IF;

  -- Check if profile exists, create it if it doesn't
  SELECT * INTO profile_record
  FROM profiles
  WHERE id = user_id_param
  LIMIT 1;

  IF profile_record IS NULL THEN
    -- Profile doesn't exist - create it with NGO User role
    INSERT INTO profiles (id, email, role)
    VALUES (user_id_param, user_email, 'NGO User')
    ON CONFLICT (id) DO UPDATE 
      SET role = 'NGO User',
          email = user_email;
  ELSE
    -- Profile exists - update the role to NGO User
    UPDATE profiles
    SET role = 'NGO User',
        email = user_email
    WHERE id = user_id_param;
  END IF;

  -- Create NGO record if it doesn't exist for this invitation
  SELECT * INTO ngo_record
  FROM ngos
  WHERE invitation_id = invitation_record.id
  LIMIT 1;

  IF ngo_record IS NULL THEN
    -- NGO doesn't exist - create it
    INSERT INTO ngos (
      company_id,
      invitation_id,
      legal_name,
      registration_type,
      contact,
      address,
      status
    )
    VALUES (
      invitation_record.company_id,
      invitation_record.id,
      invitation_record.ngo_name,
      'pending',
      jsonb_build_object('email', user_email),
      '{}'::jsonb,
      'invited'
    )
    RETURNING id INTO ngo_id;
  ELSE
    ngo_id := ngo_record.id;
  END IF;

  -- Link user to NGO if not already linked
  INSERT INTO ngo_users (user_id, ngo_id)
  VALUES (user_id_param, ngo_id)
  ON CONFLICT (user_id) DO NOTHING;

  -- Update the invitation with user ID if not set
  UPDATE ngo_invitations
  SET supabase_user_id = user_id_param,
      status = 'accepted',
      accepted_at = NOW()
  WHERE id = invitation_record.id
    AND supabase_user_id IS NULL;

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Role updated to NGO User and NGO record created',
    'user_id', user_id_param,
    'invitation_id', invitation_record.id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission to authenticated users AND anon (for unconfirmed users)
GRANT EXECUTE ON FUNCTION public.fix_ngo_user_role(UUID, TEXT) TO authenticated, anon;

-- ============================================================================
-- Verification
-- ============================================================================
SELECT 
  routine_name,
  routine_type,
  security_type
FROM information_schema.routines
WHERE routine_name = 'fix_ngo_user_role'
  AND routine_schema = 'public';

