-- 1. Drop the existing constraint
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;

-- 2. Add the new constraint including 'Viewer'
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check CHECK (
  role = any (
    array[
      'Company User'::text,
      'NGO User'::text,
      'admin'::text,
      'Admin'::text,
      'ADMIN'::text,
      'Viewer'::text
    ]
  )
);

-- 3. Ensure the default role is explicitly set to 'Company User'
ALTER TABLE public.profiles ALTER COLUMN role SET DEFAULT 'Company User'::text;
