-- ============================================================================
-- FIX: Revert setup_ngo_account (Remove slug references)
-- The slug column was removed from ngos, so we must revert the RPC.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.setup_ngo_account
(
  user_id_param UUID,
  invitation_token_param TEXT
)
RETURNS JSONB AS $$
DECLARE
  inv_rec RECORD;
  ngo_rec_id UUID;
BEGIN
    -- A. Find the Invitation
    SELECT *
    INTO inv_rec
    FROM ngo_invitations
    WHERE invitation_token = invitation_token_param
    LIMIT 1;

    IF inv_rec.id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invitation not found');
END
IF;

  -- B. Ensure Profile exists (Backup if trigger was slow)
  INSERT INTO public.profiles
    (id, email, role)
VALUES
    (user_id_param, inv_rec.ngo_email, 'NGO User')
ON CONFLICT
(id) DO
UPDATE SET role = 'NGO User';

-- C. Ensure NGO record exists
SELECT id
INTO ngo_rec_id
FROM public.ngos
WHERE invitation_id = inv_rec.id
LIMIT 1;

IF ngo_rec_id IS NULL THEN
INSERT INTO public.ngos
    (
    company_id, invitation_id, legal_name, registration_type,
    contact, address, status
    )
VALUES
    (
        inv_rec.company_id, inv_rec.id, inv_rec.ngo_name, 'pending',
        jsonb_build_object('email', inv_rec.ngo_email), '{}'
::jsonb, 'invited'
    )
    RETURNING id INTO ngo_rec_id;
END
IF;

  -- D. Link User to NGO
  INSERT INTO public.ngo_users
    (user_id, ngo_id)
VALUES
    (user_id_param, ngo_rec_id)
ON CONFLICT
(user_id) DO
UPDATE SET ngo_id = ngo_rec_id;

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
GRANT EXECUTE ON FUNCTION public.setup_ngo_account
(UUID, TEXT) TO authenticated, anon;

SELECT 'setup_ngo_account slug rollback applied ✅' AS status;
