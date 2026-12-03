-- ============================================================================
-- FEATURE: Completely erase User and NGO data when an invitation is cancelled
-- (V2: Database Conflict Fix using AFTER trigger)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.cascade_delete_auth_user_and_ngo
()
RETURNS TRIGGER AS $$
BEGIN
  -- 1. Delete associated NGO completely
  -- We match by email and company_id since invitation_id might be null during deletion cascade
  DELETE FROM public.ngos 
  WHERE company_id = OLD.company_id
    AND contact->>'email' = OLD.ngo_email;

  -- 2. Delete the Supabase Authentication User
  -- This safely fires AFTER the row is already deleted so it doesn't collide
  -- with Supabase's automatic cascade protections.
  IF OLD.supabase_user_id IS NOT NULL THEN
  DELETE FROM auth.users WHERE id = OLD.supabase_user_id;
END
IF;
  
  RETURN OLD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Drop the broken BEFORE trigger
DROP TRIGGER IF EXISTS trigger_delete_auth_user
ON public.ngo_invitations;

-- Create as an AFTER trigger to satisfy PostgreSQL constraints!
CREATE TRIGGER trigger_delete_auth_user
AFTER
DELETE ON public.ngo_invitations
FOR EACH
ROW
EXECUTE
FUNCTION public.cascade_delete_auth_user_and_ngo
();

SELECT 'Auto-cleanup trigger applied ✅' AS status;
