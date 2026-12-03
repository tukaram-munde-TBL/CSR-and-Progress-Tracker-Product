-- Separate Gantt and CSR Clients (Safe Version)
-- Adds an app_access column to companies to distinguish which dashboard they belong to.

ALTER TABLE companies ADD COLUMN IF NOT EXISTS app_access TEXT DEFAULT 'csr';

-- Mark companies with Gantt Projects as 'gantt'
UPDATE companies 
SET app_access = 'gantt'
WHERE id IN (SELECT client_id FROM gantt_projects);
