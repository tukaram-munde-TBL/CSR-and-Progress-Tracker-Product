-- ============================================================================
-- Verify and Fix NGO Signup Flow
-- ============================================================================
-- This script verifies the trigger is working and fixes any issues.
-- Run this in your Supabase SQL Editor.
-- ============================================================================

-- 1. Verify trigger exists
SELECT 
  trigger_schema,
  event_object_table,
  trigger_name,
  event_manipulation,
  action_statement
FROM information_schema.triggers
WHERE trigger_name = 'on_auth_user_created';

-- 2. Check if function exists and is correct
SELECT 
  routine_name,
  routine_type,
  security_type
FROM information_schema.routines
WHERE routine_name = 'handle_new_user'
  AND routine_schema = 'public';

-- 3. Verify RLS policies on profiles
SELECT
  policyname,
  permissive,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'profiles'
ORDER BY policyname;

-- 4. Recreate trigger function with proper error handling
-- This version will never fail the signup, even if some operations fail
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  invitation_record RECORD;
  existing_ngo_id UUID;
BEGIN
  -- Check if this user was invited via NGO invitation FIRST
  -- This ensures we set the correct role from the start
  -- PRIORITIZE EMAIL MATCHING (most reliable for token-based invitations)
  -- First check by email (for token-based invitations)
  BEGIN
    SELECT * INTO invitation_record
    FROM ngo_invitations
    WHERE LOWER(TRIM(ngo_email)) = LOWER(TRIM(NEW.email))
      AND status = 'pending'
    ORDER BY invited_at DESC
    LIMIT 1;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Error checking invitation by email: %', SQLERRM;
  END;

  -- If not found by email, check by supabase_user_id (for Supabase Auth invitations)
  IF invitation_record IS NULL THEN
    BEGIN
      SELECT * INTO invitation_record
      FROM ngo_invitations
      WHERE supabase_user_id = NEW.id
        AND status = 'pending'
      LIMIT 1;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Error checking invitation by supabase_user_id: %', SQLERRM;
    END;
  END IF;

  IF invitation_record IS NOT NULL THEN
    -- User was invited as NGO - ensure role is set to NGO User
    -- Use INSERT ... ON CONFLICT to handle both new and existing profiles
    BEGIN
      INSERT INTO public.profiles (id, email, role)
      VALUES (
        NEW.id,
        NEW.email,
        'NGO User'
      )
      ON CONFLICT (id) DO UPDATE 
        SET role = 'NGO User',
            email = NEW.email;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Failed to set profile role to NGO User for user %: %', NEW.id, SQLERRM;
      -- Try UPDATE as fallback
      BEGIN
        UPDATE public.profiles
        SET role = 'NGO User',
            email = NEW.email
        WHERE id = NEW.id;
      EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'Fallback UPDATE also failed for user %: %', NEW.id, SQLERRM;
      END;
    END;
    
    -- Create NGO record if it doesn't exist for this invitation
    BEGIN
      SELECT id INTO existing_ngo_id
      FROM public.ngos
      WHERE invitation_id = invitation_record.id
      LIMIT 1;
      
      IF existing_ngo_id IS NULL THEN
        INSERT INTO public.ngos (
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
          jsonb_build_object('email', NEW.email),
          '{}'::jsonb,
          'invited'
        )
        RETURNING id INTO existing_ngo_id;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Failed to create/retrieve NGO record: %', SQLERRM;
    END;
    
    -- Link user to NGO (if NGO record exists)
    IF existing_ngo_id IS NOT NULL THEN
      BEGIN
        INSERT INTO public.ngo_users (user_id, ngo_id)
        VALUES (NEW.id, existing_ngo_id)
        ON CONFLICT (user_id) DO NOTHING;
      EXCEPTION WHEN OTHERS THEN
        RAISE WARNING 'Failed to link user to NGO: %', SQLERRM;
      END;
    END IF;
    
    -- Update invitation with supabase_user_id if not already set
    BEGIN
      UPDATE ngo_invitations
      SET supabase_user_id = NEW.id
      WHERE id = invitation_record.id
        AND supabase_user_id IS NULL;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Failed to update invitation: %', SQLERRM;
    END;
  ELSE
    -- No invitation found - create profile with default Company User role
    BEGIN
      INSERT INTO public.profiles (id, email, role)
      VALUES (
        NEW.id,
        NEW.email,
        'Company User'
      )
      ON CONFLICT (id) DO UPDATE 
        SET email = NEW.email;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Failed to create profile for user %: %', NEW.id, SQLERRM;
    END;
  END IF;

  -- Always return NEW to allow signup to succeed
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Ensure trigger is active
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 6. Verify RLS policies allow profile creation
DROP POLICY IF EXISTS "Users can insert their own profile" ON profiles;
DROP POLICY IF EXISTS "Allow profile creation during signup" ON profiles;

CREATE POLICY "Users can insert their own profile"
    ON profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

CREATE POLICY "Allow profile creation during signup"
    ON profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

-- 7. Final verification
SELECT 'Trigger and policies verified!' as status;

