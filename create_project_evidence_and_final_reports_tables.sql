-- ============================================================================
-- Create project_evidence and final_impact_reports tables
-- ============================================================================
-- This script creates the necessary tables for storing project evidence
-- (photos, videos, beneficiary stories) and final impact reports.
-- It checks if tables already exist to avoid errors on re-run.
-- ============================================================================

-- Drop existing tables if they exist (uncomment if you need to recreate)
-- DROP TABLE IF EXISTS public.project_evidence CASCADE;
-- DROP TABLE IF EXISTS public.final_impact_reports CASCADE;
-- DROP TABLE IF EXISTS public.metric_variances CASCADE;

-- ============================================================================
-- Table: project_evidence
-- Purpose: Store evidence uploads (photos, videos, beneficiary stories) 
--          linked to projects
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.project_evidence (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  project_id uuid NOT NULL,
  ngo_id uuid,
  company_id uuid,
  evidence_data jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT project_evidence_pkey PRIMARY KEY (id),
  CONSTRAINT project_evidence_project_id_fkey FOREIGN KEY (project_id) 
    REFERENCES public.projects(id) ON DELETE CASCADE,
  CONSTRAINT project_evidence_ngo_id_fkey FOREIGN KEY (ngo_id) 
    REFERENCES public.ngos(id) ON DELETE SET NULL,
  CONSTRAINT project_evidence_company_id_fkey FOREIGN KEY (company_id) 
    REFERENCES public.companies(id) ON DELETE SET NULL
);

-- Create indexes for project_evidence
CREATE INDEX IF NOT EXISTS idx_project_evidence_project_id 
  ON public.project_evidence(project_id);
CREATE INDEX IF NOT EXISTS idx_project_evidence_ngo_id 
  ON public.project_evidence(ngo_id);
CREATE INDEX IF NOT EXISTS idx_project_evidence_company_id 
  ON public.project_evidence(company_id);
CREATE INDEX IF NOT EXISTS idx_project_evidence_created_at 
  ON public.project_evidence(created_at DESC);

-- ============================================================================
-- Table: final_impact_reports
-- Purpose: Store final impact reports with KPI values, narratives, 
--          beneficiary reach, and supporting documents
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.final_impact_reports (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  project_id uuid NOT NULL,
  ngo_id uuid,
  company_id uuid,
  final_kpi_values jsonb NOT NULL DEFAULT '{}'::jsonb,
  outcome_narrative text,
  beneficiary_reach numeric DEFAULT 0,
  photos jsonb DEFAULT '[]'::jsonb,
  uc_link text,
  report_pdf_url text,
  status text NOT NULL DEFAULT 'submitted'::text 
    CHECK (status = ANY (ARRAY['submitted'::text, 'approved'::text, 'rejected'::text, 'changes_requested'::text])),
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT final_impact_reports_pkey PRIMARY KEY (id),
  CONSTRAINT final_impact_reports_project_id_fkey FOREIGN KEY (project_id) 
    REFERENCES public.projects(id) ON DELETE CASCADE,
  CONSTRAINT final_impact_reports_ngo_id_fkey FOREIGN KEY (ngo_id) 
    REFERENCES public.ngos(id) ON DELETE SET NULL,
  CONSTRAINT final_impact_reports_company_id_fkey FOREIGN KEY (company_id) 
    REFERENCES public.companies(id) ON DELETE SET NULL
);

-- Create indexes for final_impact_reports
CREATE INDEX IF NOT EXISTS idx_final_impact_reports_project_id 
  ON public.final_impact_reports(project_id);
CREATE INDEX IF NOT EXISTS idx_final_impact_reports_ngo_id 
  ON public.final_impact_reports(ngo_id);
CREATE INDEX IF NOT EXISTS idx_final_impact_reports_company_id 
  ON public.final_impact_reports(company_id);
CREATE INDEX IF NOT EXISTS idx_final_impact_reports_status 
  ON public.final_impact_reports(status);
CREATE INDEX IF NOT EXISTS idx_final_impact_reports_created_at 
  ON public.final_impact_reports(created_at DESC);

-- ============================================================================
-- Table: metric_variances (Optional)
-- Purpose: Store variance explanations for metrics that deviate from targets
-- Note: Currently, variances are stored in quarterly_progress.notes as JSON.
--       This table is optional and can be used if you prefer a dedicated table.
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.metric_variances (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  project_id uuid NOT NULL,
  metric_id uuid NOT NULL,
  ngo_id uuid,
  variance_percentage numeric NOT NULL,
  explanation_note text NOT NULL,
  quarter text CHECK (quarter = ANY (ARRAY['Q1'::text, 'Q2'::text, 'Q3'::text, 'Q4'::text])),
  year integer,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT metric_variances_pkey PRIMARY KEY (id),
  CONSTRAINT metric_variances_project_id_fkey FOREIGN KEY (project_id) 
    REFERENCES public.projects(id) ON DELETE CASCADE,
  CONSTRAINT metric_variances_metric_id_fkey FOREIGN KEY (metric_id) 
    REFERENCES public.project_metrics(id) ON DELETE CASCADE,
  CONSTRAINT metric_variances_ngo_id_fkey FOREIGN KEY (ngo_id) 
    REFERENCES public.ngos(id) ON DELETE SET NULL,
  CONSTRAINT metric_variances_unique UNIQUE (project_id, metric_id, quarter, year)
);

-- Create indexes for metric_variances
CREATE INDEX IF NOT EXISTS idx_metric_variances_project_id 
  ON public.metric_variances(project_id);
CREATE INDEX IF NOT EXISTS idx_metric_variances_metric_id 
  ON public.metric_variances(metric_id);
CREATE INDEX IF NOT EXISTS idx_metric_variances_ngo_id 
  ON public.metric_variances(ngo_id);

-- ============================================================================
-- Add comments to tables for documentation
-- ============================================================================
COMMENT ON TABLE public.project_evidence IS 
  'Stores evidence uploads (photos, videos, beneficiary stories) linked to projects. Evidence data is stored as JSONB array.';
COMMENT ON TABLE public.final_impact_reports IS 
  'Stores final impact reports with KPI values, outcome narratives, beneficiary reach, and supporting documents.';
COMMENT ON TABLE public.metric_variances IS 
  'Stores variance explanations for metrics that deviate from targets. Optional table - variances can also be stored in quarterly_progress.notes.';

-- ============================================================================
-- Row Level Security (RLS) Policies
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE public.project_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.final_impact_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.metric_variances ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- RLS Policies for project_evidence
-- ============================================================================

-- Policy: NGOs can insert their own evidence
DROP POLICY IF EXISTS "NGOs can insert their own evidence" ON public.project_evidence;
CREATE POLICY "NGOs can insert their own evidence"
  ON public.project_evidence
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.ngo_users
      WHERE ngo_users.user_id = auth.uid()
      AND ngo_users.ngo_id = project_evidence.ngo_id
      AND EXISTS (
        SELECT 1 FROM public.project_ngos
        WHERE project_ngos.project_id = project_evidence.project_id
        AND project_ngos.ngo_id = project_evidence.ngo_id
        AND project_ngos.status IN ('accepted', 'pending')
      )
    )
  );

-- Policy: NGOs can select their own evidence
DROP POLICY IF EXISTS "NGOs can select their own evidence" ON public.project_evidence;
CREATE POLICY "NGOs can select their own evidence"
  ON public.project_evidence
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.ngo_users
      WHERE ngo_users.user_id = auth.uid()
      AND ngo_users.ngo_id = project_evidence.ngo_id
    )
  );

-- Policy: Companies can select evidence for their projects
DROP POLICY IF EXISTS "Companies can select evidence for their projects" ON public.project_evidence;
CREATE POLICY "Companies can select evidence for their projects"
  ON public.project_evidence
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.company_users
      JOIN public.projects ON projects.company_id = company_users.company_id
      WHERE company_users.user_id = auth.uid()
      AND projects.id = project_evidence.project_id
    )
  );

-- Policy: NGOs can update their own evidence
DROP POLICY IF EXISTS "NGOs can update their own evidence" ON public.project_evidence;
CREATE POLICY "NGOs can update their own evidence"
  ON public.project_evidence
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.ngo_users
      WHERE ngo_users.user_id = auth.uid()
      AND ngo_users.ngo_id = project_evidence.ngo_id
    )
  );

-- ============================================================================
-- RLS Policies for final_impact_reports
-- ============================================================================

-- Policy: NGOs can insert their own final reports
DROP POLICY IF EXISTS "NGOs can insert their own final reports" ON public.final_impact_reports;
CREATE POLICY "NGOs can insert their own final reports"
  ON public.final_impact_reports
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.ngo_users
      WHERE ngo_users.user_id = auth.uid()
      AND ngo_users.ngo_id = final_impact_reports.ngo_id
      AND EXISTS (
        SELECT 1 FROM public.project_ngos
        WHERE project_ngos.project_id = final_impact_reports.project_id
        AND project_ngos.ngo_id = final_impact_reports.ngo_id
        AND project_ngos.status IN ('accepted', 'pending')
      )
    )
  );

-- Policy: NGOs can select their own final reports
DROP POLICY IF EXISTS "NGOs can select their own final reports" ON public.final_impact_reports;
CREATE POLICY "NGOs can select their own final reports"
  ON public.final_impact_reports
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.ngo_users
      WHERE ngo_users.user_id = auth.uid()
      AND ngo_users.ngo_id = final_impact_reports.ngo_id
    )
  );

-- Policy: Companies can select final reports for their projects
DROP POLICY IF EXISTS "Companies can select final reports for their projects" ON public.final_impact_reports;
CREATE POLICY "Companies can select final reports for their projects"
  ON public.final_impact_reports
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.company_users
      JOIN public.projects ON projects.company_id = company_users.company_id
      WHERE company_users.user_id = auth.uid()
      AND projects.id = final_impact_reports.project_id
    )
  );

-- Policy: NGOs can update their own final reports
DROP POLICY IF EXISTS "NGOs can update their own final reports" ON public.final_impact_reports;
CREATE POLICY "NGOs can update their own final reports"
  ON public.final_impact_reports
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.ngo_users
      WHERE ngo_users.user_id = auth.uid()
      AND ngo_users.ngo_id = final_impact_reports.ngo_id
    )
  );

-- Policy: Companies can update final reports for their projects (for approval/rejection)
DROP POLICY IF EXISTS "Companies can update final reports for their projects" ON public.final_impact_reports;
CREATE POLICY "Companies can update final reports for their projects"
  ON public.final_impact_reports
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.company_users
      JOIN public.projects ON projects.company_id = company_users.company_id
      WHERE company_users.user_id = auth.uid()
      AND projects.id = final_impact_reports.project_id
    )
  );

-- ============================================================================
-- RLS Policies for metric_variances
-- ============================================================================

-- Policy: NGOs can insert their own variance explanations
DROP POLICY IF EXISTS "NGOs can insert their own variance explanations" ON public.metric_variances;
CREATE POLICY "NGOs can insert their own variance explanations"
  ON public.metric_variances
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.ngo_users
      WHERE ngo_users.user_id = auth.uid()
      AND ngo_users.ngo_id = metric_variances.ngo_id
      AND EXISTS (
        SELECT 1 FROM public.project_ngos
        WHERE project_ngos.project_id = metric_variances.project_id
        AND project_ngos.ngo_id = metric_variances.ngo_id
        AND project_ngos.status IN ('accepted', 'pending')
      )
    )
  );

-- Policy: NGOs can select their own variance explanations
DROP POLICY IF EXISTS "NGOs can select their own variance explanations" ON public.metric_variances;
CREATE POLICY "NGOs can select their own variance explanations"
  ON public.metric_variances
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.ngo_users
      WHERE ngo_users.user_id = auth.uid()
      AND ngo_users.ngo_id = metric_variances.ngo_id
    )
  );

-- Policy: Companies can select variance explanations for their projects
DROP POLICY IF EXISTS "Companies can select variance explanations for their projects" ON public.metric_variances;
CREATE POLICY "Companies can select variance explanations for their projects"
  ON public.metric_variances
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.company_users
      JOIN public.projects ON projects.company_id = company_users.company_id
      WHERE company_users.user_id = auth.uid()
      AND projects.id = metric_variances.project_id
    )
  );

-- Policy: NGOs can update their own variance explanations
DROP POLICY IF EXISTS "NGOs can update their own variance explanations" ON public.metric_variances;
CREATE POLICY "NGOs can update their own variance explanations"
  ON public.metric_variances
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.ngo_users
      WHERE ngo_users.user_id = auth.uid()
      AND ngo_users.ngo_id = metric_variances.ngo_id
    )
  );

-- ============================================================================
-- Verification: Check if tables and RLS were created successfully
-- ============================================================================
DO $$
BEGIN
  IF EXISTS (SELECT FROM information_schema.tables 
             WHERE table_schema = 'public' 
             AND table_name = 'project_evidence') THEN
    RAISE NOTICE '✓ Table project_evidence created/verified successfully';
    
    IF EXISTS (SELECT FROM pg_policies WHERE tablename = 'project_evidence') THEN
      RAISE NOTICE '✓ RLS policies for project_evidence created/verified successfully';
    END IF;
  END IF;
  
  IF EXISTS (SELECT FROM information_schema.tables 
             WHERE table_schema = 'public' 
             AND table_name = 'final_impact_reports') THEN
    RAISE NOTICE '✓ Table final_impact_reports created/verified successfully';
    
    IF EXISTS (SELECT FROM pg_policies WHERE tablename = 'final_impact_reports') THEN
      RAISE NOTICE '✓ RLS policies for final_impact_reports created/verified successfully';
    END IF;
  END IF;
  
  IF EXISTS (SELECT FROM information_schema.tables 
             WHERE table_schema = 'public' 
             AND table_name = 'metric_variances') THEN
    RAISE NOTICE '✓ Table metric_variances created/verified successfully';
    
    IF EXISTS (SELECT FROM pg_policies WHERE tablename = 'metric_variances') THEN
      RAISE NOTICE '✓ RLS policies for metric_variances created/verified successfully';
    END IF;
  END IF;
END $$;

