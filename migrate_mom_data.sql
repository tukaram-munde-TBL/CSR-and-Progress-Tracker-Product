-- 1. Create the missing gantt_mom_meetings table
CREATE TABLE IF NOT EXISTS public.gantt_mom_meetings (
  id uuid not null default gen_random_uuid (),
  client_id uuid null,
  title text not null,
  meeting_date date not null,
  attendees text null,
  link_to_presentation text null,
  created_at timestamp with time zone null default now(),
  updated_at timestamp with time zone null default now(),
  constraint gantt_mom_meetings_pkey primary key (id),
  constraint gantt_mom_meetings_client_id_fkey foreign KEY (client_id) references companies (id) ON DELETE CASCADE
) TABLESPACE pg_default;

-- Enable RLS
ALTER TABLE public.gantt_mom_meetings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all operations for gantt_mom_meetings" ON public.gantt_mom_meetings FOR ALL USING (true) WITH CHECK (true);

-- 2. Migrate unique meetings from gantt_mom_action_items into gantt_mom_meetings
INSERT INTO public.gantt_mom_meetings (client_id, title, meeting_date, created_at)
SELECT DISTINCT 
    client_id, 
    COALESCE(project_name, 'Meeting ' || meeting_date::text) as title, 
    meeting_date,
    MIN(created_at) as created_at
FROM public.gantt_mom_action_items
WHERE meeting_date IS NOT NULL
GROUP BY client_id, project_name, meeting_date
ON CONFLICT DO NOTHING;

-- 3. Link the action items to their new meeting_id
-- Simplified match to only use client_id and meeting_date to ensure it links properly
UPDATE public.gantt_mom_action_items AS old
SET meeting_id = m.id
FROM public.gantt_mom_meetings m 
WHERE m.client_id = old.client_id 
  AND m.meeting_date::text = old.meeting_date::text;

-- 4. If there's an old mom_dropdown_options table, copy it over (skip if it errors)
DO $$
BEGIN
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'mom_dropdown_options') THEN
        INSERT INTO public.gantt_mom_dropdown_options (id, client_id, category, option_value, option_type, created_at)
        SELECT id, client_id, category, option_value, option_type, created_at
        FROM public.mom_dropdown_options
        ON CONFLICT (id) DO NOTHING;
    END IF;
END $$;