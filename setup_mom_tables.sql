-- SQL script to create missing MOM Tracker tables in the merged database

CREATE TABLE IF NOT EXISTS public.mom_action_items (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    client_id uuid REFERENCES public.companies(id) ON DELETE CASCADE,
    task_name text NOT NULL,
    meeting_date date,
    project_name text,
    subproject text,
    task_type text,
    owner_name text,
    start_date date,
    end_date date,
    status text DEFAULT 'Pending',
    comments text,
    original_start_date date,
    original_end_date date,
    original_task_name text,
    custom_fields jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.mom_dropdown_options (
    id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
    client_id uuid REFERENCES public.companies(id) ON DELETE CASCADE,
    category text NOT NULL,
    option_value text NOT NULL,
    option_type text,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS and add basic allow policies so the frontend can read/write
ALTER TABLE public.mom_action_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mom_dropdown_options ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all operations for mom_action_items" ON public.mom_action_items FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all operations for mom_dropdown_options" ON public.mom_dropdown_options FOR ALL USING (true) WITH CHECK (true);
