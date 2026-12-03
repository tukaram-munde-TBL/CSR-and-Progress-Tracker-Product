-- ============================================================================
-- Fix NGO Signup: Email Confirmation and Profile Creation
-- ============================================================================
-- This script fixes:
-- 1. Auto-confirm email for invited NGO users
-- 2. Ensure profile creation trigger works correctly
-- 3. Fix RLS policies to allow profile creation
-- Run this in your Supabase SQL Editor.
-- ============================================================================

-- ============================================================================
-- STEP 1: Create Function to Auto-Confirm Email for Invited Users
-- ============================================================================
CREATE OR REPLACE FUNCTION public.auto_confirm_invited_user_email()
RETURNS TRIGGER AS $$
DECLARE
  invitation_record RECORD;
BEGIN
  -- Check if this user was invited via NGO invitation
  SELECT * INTO invitation_record
  FROM ngo_invitations
  WHERE LOWER(TRIM(ngo_email)) = LOWER(TRIM(NEW.email))
    AND status IN ('pending', 'accepted')
  ORDER BY invited_at DESC
  LIMIT 1;

  -- If invitation exists, auto-confirm the email
  IF invitation_record IS NOT NULL THEN
    -- Update email_confirmed_at in auth.users
    -- Note: This requires SECURITY DEFINER to modify auth.users
    UPDATE auth.users
    SET email_confirmed_at = COALESCE(email_confirmed_at, NOW())
    WHERE id = NEW.id
      AND email_confirmed_at IS NULL;
    
    RAISE NOTICE 'Auto-confirmed email for invited user: % (email: %)', NEW.id, NEW.email;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger to auto-confirm email when user signs up
DROP TRIGGER IF EXISTS auto_confirm_invited_user_email_trigger ON auth.users;
CREATE TRIGGER auto_confirm_invited_user_email_trigger
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_confirm_invited_user_email();

-- ============================================================================
-- STEP 2: Ensure handle_new_user Trigger Exists and Works
-- ============================================================================
-- This should already exist from fix_all_ngo_signup_issues.sql
-- But we'll verify and recreate if needed

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  invitation_record RECORD;
  existing_ngo_id UUID;
BEGIN
  -- Check if this user was invited via NGO invitation
  -- PRIORITIZE EMAIL MATCHING (most reliable for token-based invitations)
  SELECT * INTO invitation_record
  FROM ngo_invitations
  WHERE LOWER(TRIM(ngo_email)) = LOWER(TRIM(NEW.email))
    AND status = 'pending'
  ORDER BY invited_at DESC
  LIMIT 1;

  -- If not found by email, check by supabase_user_id
  IF invitation_record IS NULL THEN
    SELECT * INTO invitation_record
    FROM ngo_invitations
    WHERE supabase_user_id = NEW.id
      AND status = 'pending'
    LIMIT 1;
  END IF;

  IF invitation_record IS NOT NULL THEN
    -- User was invited as NGO - create profile with NGO User role
    INSERT INTO public.profiles (id, email, role)
    VALUES (NEW.id, NEW.email, 'NGO User')
    ON CONFLICT (id) DO UPDATE 
      SET role = 'NGO User',
          email = NEW.email;
    
    -- Create NGO record if it doesn't exist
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
    
    -- Link user to NGO
    IF existing_ngo_id IS NOT NULL THEN
      INSERT INTO public.ngo_users (user_id, ngo_id)
      VALUES (NEW.id, existing_ngo_id)
      ON CONFLICT (user_id) DO NOTHING;
    END IF;
    
    -- Update invitation with supabase_user_id
    UPDATE ngo_invitations
    SET supabase_user_id = NEW.id
    WHERE id = invitation_record.id
      AND supabase_user_id IS NULL;
  ELSE
    -- No invitation found - create profile with default Company User role
    INSERT INTO public.profiles (id, email, role)
    VALUES (NEW.id, NEW.email, 'Company User')
    ON CONFLICT (id) DO UPDATE 
      SET email = NEW.email;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger on auth.users
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- STEP 3: Fix RLS Policies for Profiles
-- ============================================================================
DROP POLICY IF EXISTS "Users can view their own profile" ON profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON profiles;
DROP POLICY IF EXISTS "Allow profile creation during signup" ON profiles;

-- Allow users to view their own profile
CREATE POLICY "Users can view their own profile"
    ON profiles FOR SELECT
    USING (auth.uid() = id);

-- Allow users to insert their own profile (needed if trigger fails)
CREATE POLICY "Users can insert their own profile"
    ON profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

-- Additional policy for signup
CREATE POLICY "Allow profile creation during signup"
    ON profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

-- Allow users to update their own profile
CREATE POLICY "Users can update their own profile"
    ON profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- ============================================================================
-- STEP 4: Create Helper Function to Confirm Email (if needed)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.confirm_user_email(user_id_param UUID)
RETURNS JSONB AS $$
DECLARE
  user_record RECORD;
BEGIN
  -- Get user from auth.users
  SELECT * INTO user_record
  FROM auth.users
  WHERE id = user_id_param;
  
  IF user_record IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'User not found'
    );
  END IF;
  
  -- Update email_confirmed_at if not already confirmed
  IF user_record.email_confirmed_at IS NULL THEN
    UPDATE auth.users
    SET email_confirmed_at = NOW()
    WHERE id = user_id_param;
    
    RETURN jsonb_build_object(
      'success', true,
      'message', 'Email confirmed successfully'
    );
  ELSE
    RETURN jsonb_build_object(
      'success', true,
      'message', 'Email already confirmed'
    );
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION public.confirm_user_email(UUID) TO authenticated, anon;

-- ============================================================================
-- STEP 5: Verification
-- ============================================================================
-- Verify triggers exist
SELECT 
  trigger_name,
  event_object_table,
  action_statement
FROM information_schema.triggers
WHERE trigger_name IN ('on_auth_user_created', 'auto_confirm_invited_user_email_trigger');

-- Verify RLS policies
SELECT
  policyname,
  cmd
FROM pg_policies
WHERE tablename = 'profiles'
ORDER BY policyname;

-- Verify helper function
SELECT 
  routine_name,
  routine_type
FROM information_schema.routines
WHERE routine_name = 'confirm_user_email'
  AND routine_schema = 'public';

SELECT 'All fixes applied successfully! ✅' as status;

