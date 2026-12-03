-- ============================================================================
-- Fix Profiles Table: Add 'Company User' role and auto-create profiles
-- ============================================================================
-- This script:
-- 1. Updates the CHECK constraint to allow 'Company User' role
-- 2. Adds a default value for role
-- 3. Creates a trigger to auto-create profile when user signs up
-- ============================================================================

-- 1. Drop the old CHECK constraint
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_role_check;

-- 2. Add new CHECK constraint that includes 'Company User'
ALTER TABLE profiles ADD CONSTRAINT profiles_role_check 
    CHECK (role IN ('Company User', 'NGO User'));

-- 3. Set default role to 'Company User' for new profiles
ALTER TABLE profiles ALTER COLUMN role SET DEFAULT 'Company User';

-- 4. Create a function to automatically create profile when user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, email, role)
    VALUES (
        NEW.id,
        NEW.email,
        'Company User'  -- Default role for new signups
    )
    ON CONFLICT (id) DO NOTHING;  -- Don't error if profile already exists
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 5. Create trigger to call the function when a new user is created
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- Verification: Check the profiles table structure
-- ============================================================================
SELECT 
    column_name,
    data_type,
    column_default,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'profiles'
ORDER BY ordinal_position;

