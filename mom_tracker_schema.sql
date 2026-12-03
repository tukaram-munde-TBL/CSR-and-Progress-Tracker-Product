-- Schema for MOM Tracker Feature

-- 1. Create MOM Settings Table for dynamic dropdowns
CREATE TABLE IF NOT EXISTS mom_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    category TEXT NOT NULL, -- e.g., 'Task Type', 'Status', 'Externalities', 'Projects', 'Subprojects'
    value TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Create MOM Meetings Table
CREATE TABLE IF NOT EXISTS mom_meetings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    meeting_date DATE NOT NULL,
    meeting_title TEXT NOT NULL,
    meeting_code TEXT,
    start_time TEXT,
    end_time TEXT,
    adm_members TEXT,
    tbl_members TEXT,
    partners TEXT,
    minutes_by TEXT,
    projects TEXT,
    presentation_link TEXT,
    next_meeting_date DATE,
    agenda TEXT,
    discussion_points TEXT,
    decisions TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Create MOM Action Items Table (MoM Dump)
CREATE TABLE IF NOT EXISTS mom_action_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mom_meeting_id UUID REFERENCES mom_meetings(id) ON DELETE CASCADE,
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    project_name TEXT,
    subproject TEXT,
    action_point TEXT NOT NULL,
    task_type TEXT,
    internal_owner TEXT,
    externalities TEXT,
    dependency TEXT,
    start_date DATE,
    end_date DATE,
    status TEXT,
    comments TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Turn on Row Level Security
ALTER TABLE mom_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE mom_meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE mom_action_items ENABLE ROW LEVEL SECURITY;

-- Add RLS Policies for mom_settings
DROP POLICY IF EXISTS "Enable read for users based on company_id" ON mom_settings;
CREATE POLICY "Enable read for users based on company_id" 
ON mom_settings FOR SELECT 
USING (
    company_id IN (
        SELECT cu.company_id 
        FROM company_users cu 
        WHERE cu.user_id = auth.uid()
    )
);

CREATE POLICY "Enable insert for users based on company_id" 
ON mom_settings FOR INSERT 
WITH CHECK (
    company_id IN (
        SELECT cu.company_id 
        FROM company_users cu 
        WHERE cu.user_id = auth.uid()
    )
);

CREATE POLICY "Enable update for users based on company_id" 
ON mom_settings FOR UPDATE 
USING (
    company_id IN (
        SELECT cu.company_id 
        FROM company_users cu 
        WHERE cu.user_id = auth.uid()
    )
);

CREATE POLICY "Enable delete for users based on company_id" 
ON mom_settings FOR DELETE 
USING (
    company_id IN (
        SELECT cu.company_id 
        FROM company_users cu 
        WHERE cu.user_id = auth.uid()
    )
);

-- Add RLS Policies for mom_meetings
DROP POLICY IF EXISTS "Enable read for users based on company_id" ON mom_settings;
CREATE POLICY "Enable read for users based on company_id" 
ON mom_meetings FOR SELECT 
USING (
    company_id IN (
        SELECT cu.company_id 
        FROM company_users cu 
        WHERE cu.user_id = auth.uid()
    )
);

CREATE POLICY "Enable insert for users based on company_id" 
ON mom_meetings FOR INSERT 
WITH CHECK (
    company_id IN (
        SELECT cu.company_id 
        FROM company_users cu 
        WHERE cu.user_id = auth.uid()
    )
);

CREATE POLICY "Enable update for users based on company_id" 
ON mom_meetings FOR UPDATE 
USING (
    company_id IN (
        SELECT cu.company_id 
        FROM company_users cu 
        WHERE cu.user_id = auth.uid()
    )
);

CREATE POLICY "Enable delete for users based on company_id" 
ON mom_meetings FOR DELETE 
USING (
    company_id IN (
        SELECT cu.company_id 
        FROM company_users cu 
        WHERE cu.user_id = auth.uid()
    )
);

-- Add RLS Policies for mom_action_items
DROP POLICY IF EXISTS "Enable read for users based on company_id" ON mom_settings;
CREATE POLICY "Enable read for users based on company_id" 
ON mom_action_items FOR SELECT 
USING (
    company_id IN (
        SELECT cu.company_id 
        FROM company_users cu 
        WHERE cu.user_id = auth.uid()
    )
);

CREATE POLICY "Enable insert for users based on company_id" 
ON mom_action_items FOR INSERT 
WITH CHECK (
    company_id IN (
        SELECT cu.company_id 
        FROM company_users cu 
        WHERE cu.user_id = auth.uid()
    )
);

CREATE POLICY "Enable update for users based on company_id" 
ON mom_action_items FOR UPDATE 
USING (
    company_id IN (
        SELECT cu.company_id 
        FROM company_users cu 
        WHERE cu.user_id = auth.uid()
    )
);

CREATE POLICY "Enable delete for users based on company_id" 
ON mom_action_items FOR DELETE 
USING (
    company_id IN (
        SELECT cu.company_id 
        FROM company_users cu 
        WHERE cu.user_id = auth.uid()
    )
);

-- Insert Default Settings (Optional, they will be protected by RLS if inserted via UI, but if you want global defaults, you might handle it differently. We will rely on UI adding them for each company to keep them separated).

-- Admin Policies for mom_settings
CREATE POLICY "Admin users can do all on mom_settings" 
ON mom_settings FOR ALL 
USING (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND LOWER(profiles.role) LIKE '%admin%'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND LOWER(profiles.role) LIKE '%admin%'
    )
);

-- Admin Policies for mom_meetings
CREATE POLICY "Admin users can do all on mom_meetings" 
ON mom_meetings FOR ALL 
USING (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND LOWER(profiles.role) LIKE '%admin%'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND LOWER(profiles.role) LIKE '%admin%'
    )
);

-- Admin Policies for mom_action_items
CREATE POLICY "Admin users can do all on mom_action_items" 
ON mom_action_items FOR ALL 
USING (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND LOWER(profiles.role) LIKE '%admin%'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM profiles
        WHERE profiles.id = auth.uid()
        AND LOWER(profiles.role) LIKE '%admin%'
    )
);

-- Refresh schema cache so REST API picks up the new tables immediately
NOTIFY pgrst, 'reload schema';
