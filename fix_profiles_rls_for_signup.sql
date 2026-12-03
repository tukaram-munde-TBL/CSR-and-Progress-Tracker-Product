-- ============================================================================
-- Fix RLS Policies for Profiles to Allow Signup
-- ============================================================================
-- This script ensures that users can create their own profile during signup.
-- The handle_new_user trigger should create profiles automatically, but if it
-- doesn't work, users should be able to create their own profile.
-- Run this in your Supabase SQL Editor.
-- ============================================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view their own profile" ON profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON profiles;
DROP POLICY IF EXISTS "Allow profile creation during signup" ON profiles;

-- Recreate policies with better conditions
CREATE POLICY "Users can view their own profile"
    ON profiles FOR SELECT
    USING (auth.uid() = id);

-- Allow users to insert their own profile
-- This is needed if the trigger doesn't work or if there's a delay
CREATE POLICY "Users can insert their own profile"
    ON profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

-- Additional policy: Allow profile creation if user ID matches authenticated user
-- This is a fallback for when the trigger doesn't work
-- The trigger uses SECURITY DEFINER so it bypasses RLS, but manual creation needs this
CREATE POLICY "Allow profile creation during signup"
    ON profiles FOR INSERT
    WITH CHECK (
        -- Allow if authenticated user ID matches the profile ID being inserted
        auth.uid() = id
    );

-- Allow users to update their own profile
CREATE POLICY "Users can update their own profile"
    ON profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- ============================================================================
-- Verification
-- ============================================================================
SELECT
  policyname,
  permissive,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'profiles'
ORDER BY policyname;

