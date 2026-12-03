-- ============================================================================
-- BULLETPROOF FIX: Flexible NGO Account Setup (V9)
-- ============================================================================
-- This version allows finding invitations by token, user ID, OR email.
-- This prevents setup loops if the token is missing or mismatched.

CREATE OR REPLACE FUNCTION public.setup_ngo_account(
  user_id_param UUID, 
  invitation_token_param TEXT DEFAULT NULL,
  email_param TEXT DEFAULT NULL
)
RETURNS JSONB AS $$
DECLARE
  inv_rec RECORD;
  ngo_rec_id UUID;
BEGIN
  -- 1. Find the Invitation using all available identifiers
  SELECT *
  INTO inv_rec
  FROM ngo_invitations
  WHERE 
    (invitation_token_param IS NOT NULL AND invitation_token = invitation_token_param)
    OR (user_id_param IS NOT NULL AND supabase_user_id = user_id_param)
    OR (email_param IS NOT NULL AND ngo_email = email_param)
  ORDER BY created_at DESC
  LIMIT 1;

  IF inv_rec.id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'No matching invitation found for this user or token');
  END IF;

  -- 2. Ensure Profile exists
  INSERT INTO public.profiles (id, email, role)
  VALUES (user_id_param, inv_rec.ngo_email, 'NGO User')
  ON CONFLICT (id) DO UPDATE SET role = 'NGO User';

  -- 3. Ensure NGO record exists
  SELECT id INTO ngo_rec_id
  FROM public.ngos
  WHERE invitation_id = inv_rec.id OR (company_id = inv_rec.company_id AND legal_name = inv_rec.ngo_name)
  LIMIT 1;

  IF ngo_rec_id IS NULL THEN
    INSERT INTO public.ngos (
      company_id, invitation_id, legal_name, registration_type,
      contact, address, status
    )
    VALUES (
      inv_rec.company_id, inv_rec.id, inv_rec.ngo_name, 'pending',
      jsonb_build_object('email', inv_rec.ngo_email), '{}'::jsonb, 'invited'
    ) RETURNING id INTO ngo_rec_id;
  END IF;

  -- 4. Link User to NGO
  INSERT INTO public.ngo_users (user_id, ngo_id)
  VALUES (user_id_param, ngo_rec_id)
  ON CONFLICT (user_id) DO UPDATE SET ngo_id = ngo_rec_id;

  -- 5. Finalize Invitation
  UPDATE ngo_invitations 
  SET status = 'accepted', 
      supabase_user_id = user_id_param,
      accepted_at = NOW()
  WHERE id = inv_rec.id;

  RETURN jsonb_build_object(
    'success', true, 
    'ngo_id', ngo_rec_id,
    'message', 'NGO account setup completed successfully'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions
GRANT EXECUTE ON FUNCTION public.setup_ngo_account(UUID, TEXT, TEXT) TO authenticated, anon;
