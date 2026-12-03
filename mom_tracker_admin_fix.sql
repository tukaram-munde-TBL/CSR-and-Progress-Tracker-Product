-- Fix for Admin RLS and Schema Cache
-- Run this in your Supabase SQL Editor

-- 1. Admin Policies for mom_settings
DROP POLICY IF EXISTS "Admin users can do all on mom_settings" ON mom_settings;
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

-- 2. Admin Policies for mom_meetings
DROP POLICY IF EXISTS "Admin users can do all on mom_meetings" ON mom_meetings;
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

-- 3. Admin Policies for mom_action_items
DROP POLICY IF EXISTS "Admin users can do all on mom_action_items" ON mom_action_items;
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

-- 4. Refresh schema cache so REST API picks up the new tables immediately (Fixes 404/400 errors)
NOTIFY pgrst, 'reload schema';
