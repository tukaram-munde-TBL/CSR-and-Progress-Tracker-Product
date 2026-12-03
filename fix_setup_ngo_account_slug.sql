-- ============================================================================
-- FIX: setup_ngo_account - Add slug generation on NGO insert
-- The ngos table has a NOT NULL constraint on slug (added by add_slugs_to_orgs.sql)
-- but the RPC was not setting it. This fix generates a slug from ngo_name.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.setup_ngo_account(
  user_id_param UUID,
  invitation_token_param TEXT
)
RETURNS JSONB AS $$
DECLARE
  inv_rec RECORD;
  ngo_rec_id UUID;
  base_slug TEXT;
  final_slug TEXT;
  slug_suffix INT := 0;
BEGIN
  -- A. Find the Invitation
  SELECT *
  INTO inv_rec
  FROM ngo_invitations
  WHERE invitation_token = invitation_token_param
  LIMIT 1;

  IF inv_rec.id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invitation not found');
  END IF;

  -- B. Ensure Profile exists (Backup if trigger was slow)
  INSERT INTO public.profiles (id, email, role)
  VALUES (user_id_param, inv_rec.ngo_email, 'NGO User')
  ON CONFLICT (id) DO UPDATE SET role = 'NGO User';

  -- C. Ensure NGO record exists
  SELECT id
  INTO ngo_rec_id
  FROM public.ngos
  WHERE invitation_id = inv_rec.id
  LIMIT 1;

  IF ngo_rec_id IS NULL THEN
    -- Generate a unique slug from the NGO name
    base_slug := LOWER(
      REGEXP_REPLACE(
        REGEXP_REPLACE(TRIM(inv_rec.ngo_name), '[^a-zA-Z0-9\s]+', '', 'g'),
        '\s+', '-', 'g'
      )
    );

    -- Ensure slug is not empty (fallback to random hex)
    IF base_slug IS NULL OR base_slug = '' THEN
      base_slug := 'ngo-' || substring(gen_random_uuid()::text, 1, 8);
    END IF;

    final_slug := base_slug;

    -- Handle slug collisions by appending a counter
    WHILE EXISTS (SELECT 1 FROM public.ngos WHERE slug = final_slug) LOOP
      slug_suffix := slug_suffix + 1;
      final_slug := base_slug || '-' || slug_suffix::text;
    END LOOP;

    INSERT INTO public.ngos (
      company_id, invitation_id, legal_name, slug, registration_type,
      contact, address, status
    )
    VALUES (
      inv_rec.company_id, inv_rec.id, inv_rec.ngo_name, final_slug, 'pending',
      jsonb_build_object('email', inv_rec.ngo_email), '{}'::jsonb, 'invited'
    )
    RETURNING id INTO ngo_rec_id;
  END IF;

  -- D. Link User to NGO
  INSERT INTO public.ngo_users (user_id, ngo_id)
  VALUES (user_id_param, ngo_rec_id)
  ON CONFLICT (user_id) DO UPDATE SET ngo_id = ngo_rec_id;

  -- E. Finalize Invitation
  UPDATE ngo_invitations
  SET status = 'accepted',
      supabase_user_id = user_id_param,
      accepted_at = NOW()
  WHERE id = inv_rec.id;

  RETURN jsonb_build_object(
    'success', true,
    'ngo_id', ngo_rec_id,
    'message', 'NGO account linked successfully'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Re-grant permissions
GRANT EXECUTE ON FUNCTION public.setup_ngo_account(UUID, TEXT) TO authenticated, anon;

SELECT 'setup_ngo_account slug fix applied ✅' AS status;
