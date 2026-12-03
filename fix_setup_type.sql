-- Fix Company Setup Type to enable Foundation Documents

-- Update all companies to have setup_type = 'group' 
-- In the dashboard logic, if setup_type !== 'single', foundation docs are assigned.
-- If the user expects foundation docs, their company should be 'group'.
UPDATE companies
SET setup_type = 'group'
WHERE setup_type IS NULL OR setup_type = 'single';
