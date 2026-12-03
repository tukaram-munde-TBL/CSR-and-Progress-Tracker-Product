-- ============================================================================
-- Update NGO Invitation Flow to Support Supabase Auth Invitations
-- ============================================================================
-- This script updates the ngo_invitations table to support Supabase Auth invites
-- and updates the profile trigger to set role to "NGO User" for invited users
-- ============================================================================

-- Add column to track Supabase Auth user ID
ALTER TABLE ngo_invitations 
ADD COLUMN IF NOT EXISTS supabase_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_ngo_invitations_supabase_user_id 
ON ngo_invitations(supabase_user_id);

-- ============================================================================
-- Update Profile Trigger to Set Role Based on Invitation
-- ============================================================================

-- Drop existing trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- Create function to handle new user creation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  invitation_record RECORD;
BEGIN
  -- Check if this user was invited via NGO invitation
  SELECT * INTO invitation_record
  FROM ngo_invitations
  WHERE supabase_user_id = NEW.id
  LIMIT 1;

  IF invitation_record IS NOT NULL THEN
    -- User was invited as NGO - set role to NGO User
    INSERT INTO public.profiles (id, email, role)
    VALUES (
      NEW.id,
      NEW.email,
      'NGO User'
    )
    ON CONFLICT (id) DO UPDATE SET role = 'NGO User';
  ELSE
    -- Default to Company User for regular signups
    INSERT INTO public.profiles (id, email, role)
    VALUES (
      NEW.id,
      NEW.email,
      'Company User'
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger on auth.users
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- Verification
-- ============================================================================
SELECT 
  trigger_schema,
  event_object_table,
  trigger_name,
  event_manipulation,
  action_statement
FROM information_schema.triggers
WHERE trigger_name = 'on_auth_user_created';

