-- ============================================================================
-- Support Direct Project Implementation
-- ============================================================================
-- Add implementation_type column to projects table
-- ============================================================================
-- Add implementation_type to projects table
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='projects' AND column_name='implementation_type') THEN
        ALTER TABLE projects ADD COLUMN implementation_type TEXT DEFAULT 'ngo_led' CHECK (implementation_type IN ('ngo_led', 'direct'));
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='projects' AND column_name='thematic_area') THEN
        ALTER TABLE projects ADD COLUMN thematic_area TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='projects' AND column_name='budget') THEN
        ALTER TABLE projects ADD COLUMN budget NUMERIC(15, 2);
    END IF;
END $$;

SELECT 'Implementation type support added to projects! ✅' AS status;
