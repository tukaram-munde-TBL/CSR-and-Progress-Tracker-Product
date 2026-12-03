-- =========================================================================
-- MASTER STAGING SETUP SCRIPT (CSR + GANTT MERGED)
-- =========================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- CSR SaaS Platform - Multi-Tenant Backend Setup
-- ============================================================================
-- Each Company (Client) has their own isolated workspace
-- Clients can invite NGOs directly from frontend
-- NGOs set password and login after invitation
-- 
-- This script is IDEMPOTENT - safe to run multiple times
-- ============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- 1. COMPANIES TABLE (Each company = isolated workspace)
-- ============================================================================
CREATE TABLE IF NOT EXISTS companies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    cin TEXT UNIQUE NOT NULL,
    pan TEXT UNIQUE NOT NULL,
    address JSONB NOT NULL,
    csr_contact JSONB NOT NULL, -- {name, email, phone}
    profile_complete BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 2. NGO INVITATIONS TABLE (Client invites NGOs)
-- ============================================================================
CREATE TABLE IF NOT EXISTS ngo_invitations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    ngo_name TEXT NOT NULL,
    ngo_email TEXT NOT NULL,
    invitation_token TEXT UNIQUE NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'expired')),
    invited_by UUID NOT NULL, -- company user who sent invitation
    invited_at TIMESTAMPTZ DEFAULT NOW(),
    accepted_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '7 days')
);

-- ============================================================================
-- 3. NGOS TABLE (NGOs invited by companies)
-- ============================================================================
CREATE TABLE IF NOT EXISTS ngos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE, -- Which company invited them
    invitation_id UUID REFERENCES ngo_invitations(id) ON DELETE SET NULL,
    legal_name TEXT NOT NULL,
    registration_type TEXT NOT NULL,
    pan TEXT,
    address JSONB NOT NULL,
    contact JSONB NOT NULL, -- {name, email, phone}
    bank_details JSONB, -- {account_number, ifsc, bank_name, branch}
    status TEXT NOT NULL DEFAULT 'invited' CHECK (status IN ('invited', 'submitted', 'verified', 'rejected')),
    rejection_reason TEXT,
    verified_by UUID, -- company user who verified
    verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 4. NGO DOCUMENTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS ngo_documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    ngo_id UUID REFERENCES ngos(id) ON DELETE CASCADE,
    document_type TEXT NOT NULL CHECK (document_type IN ('csr1', '12a', '80g', 'fcra')),
    file_url TEXT NOT NULL,
    file_name TEXT NOT NULL,
    expiry_date DATE,
    is_verified BOOLEAN DEFAULT FALSE,
    verified_at TIMESTAMPTZ,
    verified_by UUID, -- company user who verified
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 5. PROJECTS TABLE (Created by Company, can be assigned to NGOs)
-- ============================================================================
CREATE TABLE IF NOT EXISTS projects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE, -- Always belongs to company
    name TEXT NOT NULL,
    summary TEXT,
    thematic_area TEXT,
    start_date DATE,
    end_date DATE,
    locations JSONB, -- Array of location objects
    beneficiary_profile JSONB, -- Description of beneficiaries
    metrics JSONB NOT NULL DEFAULT '[]'::jsonb, -- Array of {metric: string, target: number, unit: string}
    budget NUMERIC(15, 2),
    tranche_plan JSONB, -- Array of {tranche_number: int, amount: numeric, conditions: text, planned_date: date}
    reporting_cadence TEXT CHECK (reporting_cadence IN ('monthly', 'quarterly')),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'assigned', 'accepted', 'pre_start', 'active', 'closed')),
    proposal_content TEXT, -- Full proposal content stored in project
    changes_requested JSONB, -- {requested_by: uuid, comment: text, requested_at: timestamptz}
    created_by UUID NOT NULL, -- company user who created
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 6. PROJECT_NGOS JUNCTION TABLE (Company assigns NGOs to projects)
-- ============================================================================
CREATE TABLE IF NOT EXISTS project_ngos (
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    ngo_id UUID REFERENCES ngos(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'changes_requested')),
    requested_changes TEXT,
    accepted_at TIMESTAMPTZ,
    assigned_by UUID, -- company user who assigned
    assigned_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (project_id, ngo_id)
);

-- ============================================================================
-- 7. PRE-START CHECKLIST TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS project_checklists (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    checklist_item TEXT NOT NULL,
    is_checked BOOLEAN DEFAULT FALSE,
    checked_by UUID,
    checked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 8. PROJECT METRICS PROGRESS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS project_metrics_progress (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    metric_name TEXT NOT NULL,
    target_value NUMERIC,
    current_value NUMERIC DEFAULT 0,
    unit TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(project_id, metric_name)
);

-- ============================================================================
-- 9. FUND DISBURSEMENT REQUESTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS fund_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    ngo_id UUID REFERENCES ngos(id) ON DELETE CASCADE,
    amount NUMERIC(15, 2) NOT NULL,
    purpose TEXT NOT NULL,
    attachments JSONB DEFAULT '[]'::jsonb, -- Array of file URLs
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'clarification_requested')),
    clarification_request TEXT,
    approved_by UUID, -- company user
    approved_at TIMESTAMPTZ,
    rejected_reason TEXT,
    tranche_number INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 10. FUND DISBURSEMENTS TABLE (Track actual releases)
-- ============================================================================
CREATE TABLE IF NOT EXISTS fund_disbursements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    fund_request_id UUID REFERENCES fund_requests(id) ON DELETE SET NULL,
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    ngo_id UUID REFERENCES ngos(id) ON DELETE CASCADE,
    amount NUMERIC(15, 2) NOT NULL,
    disbursed_at TIMESTAMPTZ DEFAULT NOW(),
    disbursed_by UUID, -- company user
    notes TEXT
);

-- ============================================================================
-- 11. KPI REPORTS TABLE (NGO submits, Company approves)
-- ============================================================================
CREATE TABLE IF NOT EXISTS kpi_reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    ngo_id UUID REFERENCES ngos(id) ON DELETE CASCADE,
    report_period_start DATE NOT NULL,
    report_period_end DATE NOT NULL,
    metrics_data JSONB NOT NULL, -- {metric_name: string, achieved: number, evidence: [urls]}
    evidence_files JSONB DEFAULT '[]'::jsonb, -- Array of file URLs
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'changes_requested')),
    changes_requested TEXT,
    approved_by UUID, -- company user
    approved_at TIMESTAMPTZ,
    submitted_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 12. UTILIZATION CERTIFICATES & STATEMENT OF EXPENDITURE TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS utilization_certificates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    ngo_id UUID REFERENCES ngos(id) ON DELETE CASCADE,
    document_type TEXT NOT NULL CHECK (document_type IN ('uc', 'soe')),
    file_url TEXT NOT NULL,
    file_name TEXT NOT NULL,
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    amount NUMERIC(15, 2),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    approved_by UUID,
    approved_at TIMESTAMPTZ,
    submitted_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 13. COMPLIANCE DOCUMENTS TABLE (Company & NGO uploads)
-- ============================================================================
CREATE TABLE IF NOT EXISTS compliance_documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    ngo_id UUID REFERENCES ngos(id) ON DELETE SET NULL, -- NULL if company-only document
    document_type TEXT NOT NULL,
    file_url TEXT NOT NULL,
    file_name TEXT NOT NULL,
    visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'visible', 'visible_with_comments')),
    uploaded_by UUID NOT NULL,
    uploaded_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 14. COMPLIANCE DOCUMENT COMMENTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS compliance_document_comments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_id UUID REFERENCES compliance_documents(id) ON DELETE CASCADE,
    commented_by UUID NOT NULL,
    comment_text TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 15. CALENDAR EVENTS TABLE (Google Calendar integration)
-- ============================================================================
CREATE TABLE IF NOT EXISTS calendar_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL CHECK (event_type IN ('kickoff', 'kpi_due', 'milestone_due', 'tranche_date', 'uc_soe_due', 'other')),
    title TEXT NOT NULL,
    description TEXT,
    event_date TIMESTAMPTZ NOT NULL,
    timezone TEXT DEFAULT 'Asia/Kolkata',
    google_calendar_event_id TEXT, -- Store Google Calendar event ID
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 16. PROJECT MILESTONES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS project_milestones (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    milestone_name TEXT NOT NULL,
    description TEXT,
    target_date DATE NOT NULL,
    is_completed BOOLEAN DEFAULT FALSE,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 17. PROJECT CLOSURE TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS project_closure (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    closure_reason TEXT,
    final_impact_summary TEXT,
    closure_documents JSONB DEFAULT '[]'::jsonb,
    closed_by UUID, -- company user
    closed_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 18. REPORTS TABLE (CSR-2, BRSR, Annual Summary)
-- ============================================================================
CREATE TABLE IF NOT EXISTS reports (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    report_type TEXT NOT NULL CHECK (report_type IN ('csr2', 'brsr', 'annual_summary')),
    report_period_start DATE NOT NULL,
    report_period_end DATE NOT NULL,
    generated_data JSONB NOT NULL, -- Store all report data
    pdf_url TEXT,
    generated_by UUID, -- company user
    generated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 19. PROFILES TABLE (User Authentication)
-- ============================================================================
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT,
    role TEXT NOT NULL DEFAULT 'Company User' CHECK (role IN ('Company User', 'NGO User')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 20. COMPANY_USERS TABLE (Link users to companies)
-- ============================================================================
CREATE TABLE IF NOT EXISTS company_users (
    user_id UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, company_id)
);

-- ============================================================================
-- 21. NGO_USERS TABLE (Link users to NGOs)
-- ============================================================================
CREATE TABLE IF NOT EXISTS ngo_users (
    user_id UUID PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
    ngo_id UUID REFERENCES ngos(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, ngo_id)
);

-- ============================================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_ngo_invitations_company_id ON ngo_invitations(company_id);
CREATE INDEX IF NOT EXISTS idx_ngo_invitations_token ON ngo_invitations(invitation_token);
CREATE INDEX IF NOT EXISTS idx_ngo_invitations_status ON ngo_invitations(status);
CREATE INDEX IF NOT EXISTS idx_ngos_company_id ON ngos(company_id);
CREATE INDEX IF NOT EXISTS idx_ngos_status ON ngos(status);
CREATE INDEX IF NOT EXISTS idx_projects_company_id ON projects(company_id);
CREATE INDEX IF NOT EXISTS idx_projects_status ON projects(status);
CREATE INDEX IF NOT EXISTS idx_project_ngos_project_id ON project_ngos(project_id);
CREATE INDEX IF NOT EXISTS idx_project_ngos_ngo_id ON project_ngos(ngo_id);
CREATE INDEX IF NOT EXISTS idx_fund_requests_project_id ON fund_requests(project_id);
CREATE INDEX IF NOT EXISTS idx_fund_requests_ngo_id ON fund_requests(ngo_id);
CREATE INDEX IF NOT EXISTS idx_fund_requests_status ON fund_requests(status);
CREATE INDEX IF NOT EXISTS idx_kpi_reports_project_id ON kpi_reports(project_id);
CREATE INDEX IF NOT EXISTS idx_kpi_reports_ngo_id ON kpi_reports(ngo_id);
CREATE INDEX IF NOT EXISTS idx_compliance_documents_project_id ON compliance_documents(project_id);
CREATE INDEX IF NOT EXISTS idx_compliance_documents_company_id ON compliance_documents(company_id);
CREATE INDEX IF NOT EXISTS idx_calendar_events_project_id ON calendar_events(project_id);
CREATE INDEX IF NOT EXISTS idx_company_users_company_id ON company_users(company_id);
CREATE INDEX IF NOT EXISTS idx_ngo_users_ngo_id ON ngo_users(ngo_id);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES - WORKSPACE ISOLATION
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE ngo_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ngos ENABLE ROW LEVEL SECURITY;
ALTER TABLE ngo_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_ngos ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_checklists ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_metrics_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE fund_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE fund_disbursements ENABLE ROW LEVEL SECURITY;
ALTER TABLE kpi_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE utilization_certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE compliance_document_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_closure ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE ngo_users ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Helper function to get user's company_id
CREATE OR REPLACE FUNCTION get_user_company_id()
RETURNS UUID AS $$
BEGIN
    RETURN (SELECT company_id FROM company_users WHERE user_id = auth.uid() LIMIT 1);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Helper function to get user's ngo_id
CREATE OR REPLACE FUNCTION get_user_ngo_id()
RETURNS UUID AS $$
BEGIN
    RETURN (SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid() LIMIT 1);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Helper function to get ngo's company_id
CREATE OR REPLACE FUNCTION get_ngo_company_id(ngo_uuid UUID)
RETURNS UUID AS $$
BEGIN
    RETURN (SELECT company_id FROM ngos WHERE id = ngo_uuid);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- RLS POLICIES - PROFILES (Users can manage their own profile)
-- ============================================================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own profile" ON profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON profiles;

CREATE POLICY "Users can view their own profile"
    ON profiles FOR SELECT
    USING (auth.uid() = id);

CREATE POLICY "Users can insert their own profile"
    ON profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
    ON profiles FOR UPDATE
    USING (auth.uid() = id);

-- ============================================================================
-- RLS POLICIES - COMPANY_USERS (Link users to companies)
-- ============================================================================

DROP POLICY IF EXISTS "Users can view their own company link" ON company_users;
DROP POLICY IF EXISTS "Users can insert their own company link" ON company_users;

CREATE POLICY "Users can view their own company link"
    ON company_users FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own company link"
    ON company_users FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- RLS POLICIES - NGO_USERS (Link users to NGOs)
-- ============================================================================

DROP POLICY IF EXISTS "Users can view their own NGO link" ON ngo_users;
DROP POLICY IF EXISTS "Users can insert their own NGO link" ON ngo_users;

CREATE POLICY "Users can view their own NGO link"
    ON ngo_users FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own NGO link"
    ON ngo_users FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- RLS POLICIES - COMPANIES (Workspace Isolation)
-- ============================================================================

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own company" ON companies;
DROP POLICY IF EXISTS "Users can update their own company" ON companies;
DROP POLICY IF EXISTS "Users can insert their own company" ON companies;

CREATE POLICY "Users can view their own company"
    ON companies FOR SELECT
    USING (id = get_user_company_id());

CREATE POLICY "Users can update their own company"
    ON companies FOR UPDATE
    USING (id = get_user_company_id());

CREATE POLICY "Users can insert their own company"
    ON companies FOR INSERT
    WITH CHECK (true); -- Will be linked via company_users after creation

-- ============================================================================
-- RLS POLICIES - NGO INVITATIONS (Company creates/manages)
-- ============================================================================

DROP POLICY IF EXISTS "Companies can view their NGO invitations" ON ngo_invitations;
DROP POLICY IF EXISTS "Companies can create NGO invitations" ON ngo_invitations;
DROP POLICY IF EXISTS "Companies can update their NGO invitations" ON ngo_invitations;
DROP POLICY IF EXISTS "Companies can delete their NGO invitations" ON ngo_invitations;

CREATE POLICY "Companies can view their NGO invitations"
    ON ngo_invitations FOR SELECT
    USING (company_id = get_user_company_id());

CREATE POLICY "Companies can create NGO invitations"
    ON ngo_invitations FOR INSERT
    WITH CHECK (company_id = get_user_company_id());

CREATE POLICY "Companies can update their NGO invitations"
    ON ngo_invitations FOR UPDATE
    USING (company_id = get_user_company_id());

CREATE POLICY "Companies can delete their NGO invitations"
    ON ngo_invitations FOR DELETE
    USING (company_id = get_user_company_id());

-- ============================================================================
-- RLS POLICIES - NGOS (Company sees their NGOs, NGO sees themselves)
-- ============================================================================

DROP POLICY IF EXISTS "Companies can view their NGOs" ON ngos;
DROP POLICY IF EXISTS "NGOs can view themselves" ON ngos;
DROP POLICY IF EXISTS "Companies can update their NGOs" ON ngos;

CREATE POLICY "Companies can view their NGOs"
    ON ngos FOR SELECT
    USING (company_id = get_user_company_id());

CREATE POLICY "NGOs can view themselves"
    ON ngos FOR SELECT
    USING (id = get_user_ngo_id());

CREATE POLICY "Companies can update their NGOs"
    ON ngos FOR UPDATE
    USING (company_id = get_user_company_id());

-- ============================================================================
-- RLS POLICIES - PROJECTS (Company owns all projects, NGOs see assigned)
-- ============================================================================

DROP POLICY IF EXISTS "Companies can view their projects" ON projects;
DROP POLICY IF EXISTS "NGOs can view assigned projects" ON projects;
DROP POLICY IF EXISTS "Companies can create projects" ON projects;
DROP POLICY IF EXISTS "Companies can update their projects" ON projects;

CREATE POLICY "Companies can view their projects"
    ON projects FOR SELECT
    USING (company_id = get_user_company_id());

CREATE POLICY "NGOs can view assigned projects"
    ON projects FOR SELECT
    USING (
        id IN (
            SELECT project_id FROM project_ngos 
            WHERE ngo_id = get_user_ngo_id()
        )
    );

CREATE POLICY "Companies can create projects"
    ON projects FOR INSERT
    WITH CHECK (company_id = get_user_company_id());

CREATE POLICY "Companies can update their projects"
    ON projects FOR UPDATE
    USING (company_id = get_user_company_id());

-- ============================================================================
-- RLS POLICIES - PROJECT_NGOS (Company assigns, NGO sees assignments)
-- ============================================================================

DROP POLICY IF EXISTS "Companies can view project-NGO assignments" ON project_ngos;
DROP POLICY IF EXISTS "NGOs can view their project assignments" ON project_ngos;
DROP POLICY IF EXISTS "Companies can create project-NGO assignments" ON project_ngos;
DROP POLICY IF EXISTS "NGOs can update their assignment status" ON project_ngos;

CREATE POLICY "Companies can view project-NGO assignments"
    ON project_ngos FOR SELECT
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

CREATE POLICY "NGOs can view their project assignments"
    ON project_ngos FOR SELECT
    USING (ngo_id = get_user_ngo_id());

CREATE POLICY "Companies can create project-NGO assignments"
    ON project_ngos FOR INSERT
    WITH CHECK (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

CREATE POLICY "NGOs can update their assignment status"
    ON project_ngos FOR UPDATE
    USING (ngo_id = get_user_ngo_id());

-- ============================================================================
-- RLS POLICIES - FUND REQUESTS (NGO creates, Company approves)
-- ============================================================================

DROP POLICY IF EXISTS "Companies can view fund requests" ON fund_requests;
DROP POLICY IF EXISTS "NGOs can view their fund requests" ON fund_requests;
DROP POLICY IF EXISTS "NGOs can create fund requests" ON fund_requests;
DROP POLICY IF EXISTS "Companies can update fund requests" ON fund_requests;

CREATE POLICY "Companies can view fund requests"
    ON fund_requests FOR SELECT
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

CREATE POLICY "NGOs can view their fund requests"
    ON fund_requests FOR SELECT
    USING (ngo_id = get_user_ngo_id());

CREATE POLICY "NGOs can create fund requests"
    ON fund_requests FOR INSERT
    WITH CHECK (
        ngo_id = get_user_ngo_id() AND
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

CREATE POLICY "Companies can update fund requests"
    ON fund_requests FOR UPDATE
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- ============================================================================
-- RLS POLICIES - KPI REPORTS (NGO submits, Company approves)
-- ============================================================================

DROP POLICY IF EXISTS "Companies can view KPI reports" ON kpi_reports;
DROP POLICY IF EXISTS "NGOs can view their KPI reports" ON kpi_reports;
DROP POLICY IF EXISTS "NGOs can create KPI reports" ON kpi_reports;
DROP POLICY IF EXISTS "Companies can update KPI reports" ON kpi_reports;

CREATE POLICY "Companies can view KPI reports"
    ON kpi_reports FOR SELECT
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

CREATE POLICY "NGOs can view their KPI reports"
    ON kpi_reports FOR SELECT
    USING (ngo_id = get_user_ngo_id());

CREATE POLICY "NGOs can create KPI reports"
    ON kpi_reports FOR INSERT
    WITH CHECK (
        ngo_id = get_user_ngo_id() AND
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

CREATE POLICY "Companies can update KPI reports"
    ON kpi_reports FOR UPDATE
    USING (
        project_id IN (
            SELECT id FROM projects WHERE company_id = get_user_company_id()
        )
    );

-- ============================================================================
-- RLS POLICIES - COMPLIANCE DOCUMENTS
-- ============================================================================

DROP POLICY IF EXISTS "Companies can view their compliance docs" ON compliance_documents;
DROP POLICY IF EXISTS "NGOs can view visible compliance docs" ON compliance_documents;
DROP POLICY IF EXISTS "Companies can create compliance docs" ON compliance_documents;
DROP POLICY IF EXISTS "Companies can update their compliance docs" ON compliance_documents;

CREATE POLICY "Companies can view their compliance docs"
    ON compliance_documents FOR SELECT
    USING (company_id = get_user_company_id());

CREATE POLICY "NGOs can view visible compliance docs"
    ON compliance_documents FOR SELECT
    USING (
        (visibility IN ('visible', 'visible_with_comments') AND 
         company_id = get_ngo_company_id(get_user_ngo_id()))
        OR
        (ngo_id = get_user_ngo_id())
    );

CREATE POLICY "Companies can create compliance docs"
    ON compliance_documents FOR INSERT
    WITH CHECK (company_id = get_user_company_id());

CREATE POLICY "Companies can update their compliance docs"
    ON compliance_documents FOR UPDATE
    USING (company_id = get_user_company_id());

-- Add similar policies for other tables following the same pattern:
-- - Companies see their own data
-- - NGOs see data for projects they're assigned to
-- - Workspace isolation is maintained via company_id

-- ============================================================================
-- TRIGGERS FOR UPDATED_AT
-- ============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop existing triggers if they exist
DROP TRIGGER IF EXISTS update_companies_updated_at ON companies;
DROP TRIGGER IF EXISTS update_ngos_updated_at ON ngos;
DROP TRIGGER IF EXISTS update_projects_updated_at ON projects;
DROP TRIGGER IF EXISTS update_fund_requests_updated_at ON fund_requests;
DROP TRIGGER IF EXISTS update_kpi_reports_updated_at ON kpi_reports;

CREATE TRIGGER update_companies_updated_at BEFORE UPDATE ON companies
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_ngos_updated_at BEFORE UPDATE ON ngos
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_projects_updated_at BEFORE UPDATE ON projects
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_fund_requests_updated_at BEFORE UPDATE ON fund_requests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_kpi_reports_updated_at BEFORE UPDATE ON kpi_reports
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- FUNCTION: Auto-create profile when user signs up
-- ============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, email, role)
    VALUES (
        NEW.id,
        NEW.email,
        'Company User'  -- Default role for new signups
    )
    ON CONFLICT (id) DO NOTHING;  -- Don't error if profile already exists
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to auto-create profile when user signs up
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- FUNCTION: Create NGO user after invitation acceptance
-- ============================================================================
CREATE OR REPLACE FUNCTION create_ngo_user_on_invitation_accept()
RETURNS TRIGGER AS $$
DECLARE
    new_user_id UUID;
    ngo_record RECORD;
BEGIN
    -- When NGO status changes to 'submitted' or 'verified', create auth user if not exists
    IF NEW.status IN ('submitted', 'verified') AND OLD.status = 'invited' THEN
        -- Get NGO record
        SELECT * INTO ngo_record FROM ngos WHERE id = NEW.id;
        
        -- Create auth user (this should be done via Supabase Auth API in frontend)
        -- This trigger just ensures the profile exists
        -- The actual user creation happens in the frontend when NGO sets password
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- COMPLETE
-- ============================================================================
-- Database setup complete!
-- 
-- WORKFLOW:
-- 1. Company creates account and completes profile
-- 2. Company invites NGO via frontend (creates ngo_invitations record)
-- 3. NGO receives email with invitation token
-- 4. NGO clicks link, sets password, creates account
-- 5. NGO completes basic info (status: submitted)
-- 6. Company verifies NGO (status: verified)
-- 7. Company creates projects
-- 8. Company assigns NGOs to projects
-- 9. NGO accepts project
-- 10. Project workflow continues...
--
-- Next steps:
-- 1. Set up authentication in Supabase Dashboard
-- 2. Configure email templates for NGO invitations
-- 3. Set up storage buckets for file uploads
-- 4. Configure Google Calendar API credentials
-- ============================================================================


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
