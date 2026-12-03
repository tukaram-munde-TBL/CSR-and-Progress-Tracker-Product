-- FIX INFINITE RECURSION ERROR
-- (We removed the query termination block to avoid the permission error)

-- FIX INFINITE RECURSION ERROR

-- First, we remove ALL existing policies on the projects table that might be causing the loop
DO $$ 
DECLARE 
    r RECORD;
BEGIN 
    FOR r IN (SELECT policyname FROM pg_policies WHERE tablename = 'projects' AND schemaname = 'public') 
    LOOP 
        EXECUTE 'DROP POLICY IF EXISTS ' || quote_ident(r.policyname) || ' ON public.projects'; 
    END LOOP; 
END $$;

-- Second, we remove ALL existing policies on the profiles table (often the root cause of recursion when combined with projects)
DO $$ 
DECLARE 
    r RECORD;
BEGIN 
    FOR r IN (SELECT policyname FROM pg_policies WHERE tablename = 'profiles' AND schemaname = 'public') 
    LOOP 
        EXECUTE 'DROP POLICY IF EXISTS ' || quote_ident(r.policyname) || ' ON public.profiles'; 
    END LOOP; 
END $$;

-- Enable RLS just in case it was disabled
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- 1. Create SAFE policies for Profiles (No subqueries to prevent recursion)
CREATE POLICY "Enable read access for all authenticated users"
    ON public.profiles FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Enable update for users based on id"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- 2. Create SAFE policies for Projects
CREATE POLICY "Companies can view their own projects"
    ON public.projects FOR SELECT
    USING (company_id IN (SELECT client_id FROM public.profiles WHERE id = auth.uid()) OR company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()));

CREATE POLICY "Companies can insert their own projects"
    ON public.projects FOR INSERT
    WITH CHECK (company_id IN (SELECT client_id FROM public.profiles WHERE id = auth.uid()) OR company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()));

CREATE POLICY "Companies can update their own projects"
    ON public.projects FOR UPDATE
    USING (company_id IN (SELECT client_id FROM public.profiles WHERE id = auth.uid()) OR company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()))
    WITH CHECK (company_id IN (SELECT client_id FROM public.profiles WHERE id = auth.uid()) OR company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()));

CREATE POLICY "Companies can delete their own projects"
    ON public.projects FOR DELETE
    USING (company_id IN (SELECT client_id FROM public.profiles WHERE id = auth.uid()) OR company_id IN (SELECT company_id FROM public.profiles WHERE id = auth.uid()));

-- Force reload of schema
NOTIFY pgrst, 'reload schema';
