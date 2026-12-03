-- ============================================================================
-- UPDATED: Tenant-Isolated Gantt RLS Policies
-- (For complete security hardening including profiles & storage, also run
--  security_hardening_rls.sql in your Supabase SQL Editor.)
-- ============================================================================

-- 1. Enable RLS on the Gantt tables
ALTER TABLE gantt_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE gantt_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE gantt_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE gantt_time_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE gantt_client_bg_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE gantt_map_markers ENABLE ROW LEVEL SECURITY;
ALTER TABLE gantt_client_evolutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE gantt_mom_meetings ENABLE ROW LEVEL SECURITY;

-- 2. Drop legacy blanket policies
DROP POLICY IF EXISTS "Allow all access to gantt_projects" ON gantt_projects;
DROP POLICY IF EXISTS "Allow all access to gantt_tasks" ON gantt_tasks;
DROP POLICY IF EXISTS "Allow all access to gantt_expenses" ON gantt_expenses;
DROP POLICY IF EXISTS "Allow all access to gantt_time_logs" ON gantt_time_logs;
DROP POLICY IF EXISTS "Allow all access to gantt_client_bg_images" ON gantt_client_bg_images;
DROP POLICY IF EXISTS "Allow all access to gantt_map_markers" ON gantt_map_markers;
DROP POLICY IF EXISTS "Allow all access to gantt_client_evolutions" ON gantt_client_evolutions;
DROP POLICY IF EXISTS "Allow all access to gantt_mom_meetings" ON gantt_mom_meetings;

-- NOTE: Execute security_hardening_rls.sql to create helper functions and
-- strict tenant-isolated policies for all gantt_* tables.
