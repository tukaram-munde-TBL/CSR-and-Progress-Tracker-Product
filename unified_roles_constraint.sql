-- Drop the old constraints (could be named differently depending on which script you ran last)
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;

-- Add a new unified constraint that perfectly supports BOTH Gantt and CSR roles
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check CHECK (
  role = ANY (
    ARRAY[
      'admin'::text,
      'global_admin'::text,
      'project_admin'::text,
      'Company User'::text,
      'NGO User'::text,
      'Viewer'::text
    ]
  )
);

-- Ensure the default role doesn't violate the constraint
ALTER TABLE public.profiles ALTER COLUMN role SET DEFAULT 'Company User'::text;
