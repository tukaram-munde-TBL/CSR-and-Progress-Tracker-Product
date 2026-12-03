-- =========================================================================
-- DATABASE MERGE SCRIPT: GANTT INTO CSR
-- This script merges the Gantt backend structure into the main CSR database.
-- =========================================================================

-- 1. UPGRADE THE COMPANIES TABLE (Unified Client Table)
-- We make the strict CSR fields optional to support Gantt-only clients.
ALTER TABLE public.companies ALTER COLUMN cin DROP NOT NULL;
ALTER TABLE public.companies ALTER COLUMN pan DROP NOT NULL;
ALTER TABLE public.companies ALTER COLUMN address DROP NOT NULL;
ALTER TABLE public.companies ALTER COLUMN csr_contact DROP NOT NULL;

-- We add feature flags to control which product the client can access
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS has_csr_access boolean DEFAULT true;
ALTER TABLE public.companies ADD COLUMN IF NOT EXISTS has_gantt_access boolean DEFAULT false;

-- We add all the Gantt-specific client configuration columns
ALTER TABLE public.companies 
  ADD COLUMN IF NOT EXISTS primary_color text DEFAULT '#1E3A8A'::text,
  ADD COLUMN IF NOT EXISTS project_intent text,
  ADD COLUMN IF NOT EXISTS expected_outcomes text,
  ADD COLUMN IF NOT EXISTS show_map boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_evolution boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS gantt_columns jsonb,
  ADD COLUMN IF NOT EXISTS project_start_date date,
  ADD COLUMN IF NOT EXISTS project_end_date date,
  ADD COLUMN IF NOT EXISTS project_intent_title text,
  ADD COLUMN IF NOT EXISTS expected_outcomes_title text,
  ADD COLUMN IF NOT EXISTS show_intent boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_outcomes boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_expense_tracker boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_time_log boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS map_subtitle text,
  ADD COLUMN IF NOT EXISTS show_mom_tracker boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_mom boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_scope_flow boolean DEFAULT true;


-- 2. UPGRADE THE PROFILES TABLE (Unified Login Table)
ALTER TABLE public.profiles 
  ADD COLUMN IF NOT EXISTS full_name text,
  ADD COLUMN IF NOT EXISTS client_id uuid REFERENCES public.companies(id),
  ADD COLUMN IF NOT EXISTS designation text,
  ADD COLUMN IF NOT EXISTS assigned_projects uuid[] DEFAULT '{}'::uuid[];


-- 3. CREATE GANTT-SPECIFIC TABLES (Namespaced to prevent collisions)

CREATE TABLE IF NOT EXISTS public.gantt_projects (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  client_id uuid,
  CONSTRAINT gantt_projects_pkey PRIMARY KEY (id),
  CONSTRAINT gantt_projects_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.companies(id)
);

CREATE TABLE IF NOT EXISTS public.gantt_tasks (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL,
  name text NOT NULL,
  description text,
  start_date date NOT NULL,
  end_date date NOT NULL,
  status text DEFAULT 'Pending'::text,
  main_outputs text,
  sponsor_ask text,
  decision_point text,
  dependencies uuid[] DEFAULT '{}'::uuid[],
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  phase text,
  sub_phase text,
  owner text,
  key_participants text,
  duration_days integer,
  link_comments text,
  client_id uuid,
  custom_fields jsonb,
  phase_order integer,
  original_start_date date,
  original_end_date date,
  CONSTRAINT gantt_tasks_pkey PRIMARY KEY (id),
  CONSTRAINT gantt_tasks_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.gantt_projects(id),
  CONSTRAINT gantt_tasks_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.companies(id)
);

CREATE TABLE IF NOT EXISTS public.gantt_time_logs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  project_name text DEFAULT 'Veerayatan 2.0'::text,
  task_id uuid,
  activity_name text,
  log_date date NOT NULL DEFAULT CURRENT_DATE,
  user_name text NOT NULL,
  hours numeric NOT NULL,
  billing_type text DEFAULT 'Billable'::text,
  notes text,
  created_at timestamp with time zone DEFAULT now(),
  client_id uuid,
  CONSTRAINT gantt_time_logs_pkey PRIMARY KEY (id),
  CONSTRAINT gantt_time_logs_task_id_fkey FOREIGN KEY (task_id) REFERENCES public.gantt_tasks(id),
  CONSTRAINT gantt_time_logs_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.companies(id)
);

CREATE TABLE IF NOT EXISTS public.gantt_expenses (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  created_at timestamp with time zone DEFAULT now(),
  project_name text NOT NULL DEFAULT 'Veerayatan 2.0'::text,
  title text NOT NULL,
  description text,
  amount numeric NOT NULL,
  currency text DEFAULT 'INR'::text,
  expense_date date NOT NULL DEFAULT CURRENT_DATE,
  category text,
  owner text,
  is_reimbursable boolean DEFAULT false,
  status text DEFAULT 'Pending'::text,
  receipt_url text,
  client_id uuid,
  CONSTRAINT gantt_expenses_pkey PRIMARY KEY (id),
  CONSTRAINT gantt_expenses_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.companies(id)
);

CREATE TABLE IF NOT EXISTS public.gantt_client_bg_images (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  client_id uuid,
  image_url text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT gantt_client_bg_images_pkey PRIMARY KEY (id),
  CONSTRAINT gantt_client_bg_images_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.companies(id)
);

CREATE TABLE IF NOT EXISTS public.gantt_map_markers (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  client_id uuid,
  entity_type text NOT NULL CHECK (entity_type = ANY (ARRAY['center'::text, 'member'::text])),
  name text NOT NULL,
  latitude numeric NOT NULL,
  longitude numeric NOT NULL,
  role_or_type text,
  contact_or_address text,
  status text DEFAULT 'Active'::text,
  parent_center_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  program_name text,
  type_category text,
  since text,
  location_name text,
  CONSTRAINT gantt_map_markers_pkey PRIMARY KEY (id),
  CONSTRAINT gantt_map_markers_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.companies(id),
  CONSTRAINT gantt_map_markers_parent_center_id_fkey FOREIGN KEY (parent_center_id) REFERENCES public.gantt_map_markers(id)
);

CREATE TABLE IF NOT EXISTS public.gantt_client_evolutions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  client_id uuid,
  phase_name text NOT NULL,
  movement text,
  relevance text,
  order_index integer DEFAULT 0,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT gantt_client_evolutions_pkey PRIMARY KEY (id),
  CONSTRAINT gantt_client_evolutions_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.companies(id)
);

CREATE TABLE IF NOT EXISTS public.gantt_mom_meetings (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  client_id uuid,
  title text NOT NULL,
  meeting_date date NOT NULL,
  attendees text,
  link_to_presentation text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT gantt_mom_meetings_pkey PRIMARY KEY (id),
  CONSTRAINT gantt_mom_meetings_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.companies(id)
);

CREATE TABLE IF NOT EXISTS public.gantt_mom_action_items (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  client_id uuid,
  meeting_id uuid,
  task_name text NOT NULL,
  owner_name text,
  participants text,
  dependencies text,
  start_date date,
  end_date date,
  status text DEFAULT 'Pending'::text CHECK (status = ANY (ARRAY['Pending'::text, 'In Progress'::text, 'Completed'::text])),
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  project_name text,
  subproject text,
  task_type text,
  externalities text,
  comments text,
  meeting_date date,
  custom_fields jsonb DEFAULT '{}'::jsonb,
  original_start_date timestamp with time zone,
  original_end_date timestamp with time zone,
  original_meeting_date timestamp with time zone,
  original_task_name text,
  CONSTRAINT gantt_mom_action_items_pkey PRIMARY KEY (id),
  CONSTRAINT gantt_mom_action_items_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.companies(id),
  CONSTRAINT gantt_mom_action_items_meeting_id_fkey FOREIGN KEY (meeting_id) REFERENCES public.gantt_mom_meetings(id)
);

CREATE TABLE IF NOT EXISTS public.gantt_mom_dropdown_options (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  client_id uuid NOT NULL,
  category text NOT NULL,
  option_value text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT gantt_mom_dropdown_options_pkey PRIMARY KEY (id),
  CONSTRAINT gantt_mom_dropdown_options_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.companies(id)
);

CREATE TABLE IF NOT EXISTS public.gantt_client_roadmap (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  client_id uuid,
  step_name text NOT NULL,
  description text,
  status text DEFAULT 'Pending'::text,
  order_index integer DEFAULT 0,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT gantt_client_roadmap_pkey PRIMARY KEY (id),
  CONSTRAINT gantt_client_roadmap_client_id_fkey FOREIGN KEY (client_id) REFERENCES public.companies(id)
);

-- =========================================================================
-- MERGE COMPLETE
-- =========================================================================
