-- ============================================================================
-- COMPLETE FIX: Ensure NGO Users Get Correct Role
-- ============================================================================
-- This script fixes the trigger, RLS policies, and verifies everything
-- is set up correctly so NGO users are assigned "NGO User" role.
-- Run this in your Supabase SQL Editor.
-- ============================================================================

-- ============================================================================
-- STEP 1: Ensure RLS Policies Allow Profile Updates
-- ============================================================================
DROP POLICY IF EXISTS "Users can view their own profile" ON profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON profiles;
DROP POLICY IF EXISTS "Allow profile creation during signup" ON profiles;

CREATE POLICY "Users can view their own profile"
    ON profiles FOR SELECT
    USING (auth.uid() = id);

CREATE POLICY "Users can insert their own profile"
    ON profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

CREATE POLICY "Allow profile creation during signup"
    ON profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

-- CRITICAL: Allow users to update their own profile (including role)
CREATE POLICY "Users can update their own profile"
    ON profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- ============================================================================
-- STEP 2: Recreate Trigger with Improved Logic
-- ============================================================================
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  invitation_record RECORD;
  existing_ngo_id UUID;
  email_match_count INTEGER;
BEGIN
  -- Log the new user creation
  RAISE NOTICE 'handle_new_user triggered for user: % (email: %)', NEW.id, NEW.email;

  -- PRIORITIZE EMAIL MATCHING (most reliable for token-based invitations)
  -- Check by email first (case-insensitive, trimmed)
  BEGIN
    SELECT COUNT(*) INTO email_match_count
    FROM ngo_invitations
    WHERE LOWER(TRIM(ngo_email)) = LOWER(TRIM(NEW.email))
      AND status = 'pending';
    
    RAISE NOTICE 'Found % pending invitation(s) matching email: %', email_match_count, NEW.email;
    
    -- Get the most recent invitation
    SELECT * INTO invitation_record
    FROM ngo_invitations
    WHERE LOWER(TRIM(ngo_email)) = LOWER(TRIM(NEW.email))
      AND status = 'pending'
    ORDER BY invited_at DESC
    LIMIT 1;
    
    IF invitation_record IS NOT NULL THEN
      RAISE NOTICE 'Invitation found by email: invitation_id=%, ngo_email=%, user_email=%', 
        invitation_record.id, invitation_record.ngo_email, NEW.email;
    END IF;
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
      
      IF invitation_record IS NOT NULL THEN
        RAISE NOTICE 'Invitation found by supabase_user_id: invitation_id=%', invitation_record.id;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Error checking invitation by supabase_user_id: %', SQLERRM;
    END;
  END IF;

  IF invitation_record IS NOT NULL THEN
    -- User was invited as NGO - ensure role is set to NGO User
    RAISE NOTICE 'NGO invitation found! Setting role to NGO User for user: %', NEW.id;
    
    -- Use INSERT ... ON CONFLICT DO UPDATE to ensure role is correct
    -- This will INSERT if profile doesn't exist, or UPDATE if it does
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
      
      RAISE NOTICE 'Profile created/updated with NGO User role for user: %', NEW.id;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Failed to set profile role to NGO User for user %: %', NEW.id, SQLERRM;
      -- Try UPDATE as fallback
      BEGIN
        UPDATE public.profiles
        SET role = 'NGO User',
            email = NEW.email
        WHERE id = NEW.id;
        
        IF FOUND THEN
          RAISE NOTICE 'Fallback UPDATE succeeded: role set to NGO User for user: %', NEW.id;
        ELSE
          RAISE WARNING 'Fallback UPDATE found no matching profile for user: %', NEW.id;
        END IF;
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
        
        RAISE NOTICE 'NGO record created: ngo_id=%', existing_ngo_id;
      ELSE
        RAISE NOTICE 'NGO record already exists: ngo_id=%', existing_ngo_id;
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
        
        RAISE NOTICE 'User linked to NGO: user_id=%, ngo_id=%', NEW.id, existing_ngo_id;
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
      
      IF FOUND THEN
        RAISE NOTICE 'Updated invitation with supabase_user_id: invitation_id=%', invitation_record.id;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Failed to update invitation: %', SQLERRM;
    END;
  ELSE
    -- No invitation found - create profile with default Company User role
    RAISE NOTICE 'No NGO invitation found for user: % (email: %). Creating Company User profile.', NEW.id, NEW.email;
    
    BEGIN
      INSERT INTO public.profiles (id, email, role)
      VALUES (
        NEW.id,
        NEW.email,
        'Company User'
      )
      ON CONFLICT (id) DO UPDATE 
        SET email = NEW.email;
      
      RAISE NOTICE 'Profile created with Company User role for user: %', NEW.id;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'Failed to create profile for user %: %', NEW.id, SQLERRM;
    END;
  END IF;

  -- Always return NEW to allow signup to succeed
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger on auth.users
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- STEP 3: Verification
-- ============================================================================

-- Verify trigger exists
SELECT 
  trigger_schema,
  event_object_table,
  trigger_name,
  event_manipulation,
  action_statement
FROM information_schema.triggers
WHERE trigger_name = 'on_auth_user_created';

-- Verify RLS policies
SELECT
  policyname,
  permissive,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'profiles'
ORDER BY policyname;

-- Check for pending invitations (optional - uncomment to see)
-- SELECT id, ngo_email, status, invited_at 
-- FROM ngo_invitations 
-- WHERE status = 'pending'
-- ORDER BY invited_at DESC;

-- ============================================================================
-- STEP 4: Fix Existing NGO Users with Wrong Role (Optional)
-- ============================================================================
-- If you have existing NGO users with "Company User" role, run this to fix them:
-- 
-- UPDATE profiles
-- SET role = 'NGO User'
-- WHERE id IN (
--   SELECT DISTINCT nu.user_id
--   FROM ngo_users nu
--   INNER JOIN profiles p ON p.id = nu.user_id
--   WHERE p.role = 'Company User'
-- );
-- 
-- This will update all profiles that are linked to NGOs but have the wrong role.

SELECT 'Setup complete! The trigger should now correctly assign NGO User role to invited users.' as status;

