-- ============================================================================
-- DOCUMENT REPOSITORY TABLE
-- ============================================================================
-- This table stores the document flow information for both Company and NGO
-- Allows easy management of document workflows from the backend

CREATE TABLE IF NOT EXISTS document_repository (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    category TEXT NOT NULL CHECK (category IN ('compliance', 'finance', 'impact')),
    role TEXT NOT NULL CHECK (role IN ('company', 'ngo')),
    step_number INTEGER NOT NULL,
    document_name TEXT NOT NULL,
    action_type TEXT NOT NULL,
    description TEXT NOT NULL,
    data_fields JSONB NOT NULL DEFAULT '[]'::jsonb, -- Array of field names
    responsibility TEXT NOT NULL,
    rules JSONB DEFAULT '[]'::jsonb, -- Array of rules/validation (optional)
    system_trigger TEXT, -- System trigger/outcome description (optional)
    display_order INTEGER DEFAULT 0, -- For custom ordering
    is_active BOOLEAN DEFAULT TRUE,
    visible_to_company BOOLEAN DEFAULT TRUE,
    visible_to_ngo BOOLEAN DEFAULT TRUE,
    can_company_upload BOOLEAN DEFAULT FALSE,
    can_ngo_upload BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    -- Ensure unique step numbers per category and role
    UNIQUE(category, role, step_number)
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_document_repository_category_role 
    ON document_repository(category, role, is_active);

-- Enable RLS
ALTER TABLE document_repository ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Anyone authenticated can view active documents
CREATE POLICY "Anyone can view active document repository"
    ON document_repository
    FOR SELECT
    USING (is_active = TRUE);

-- Only service role can insert/update/delete (for admin management)
-- This will be managed through Supabase dashboard or admin functions

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_document_repository_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update updated_at
CREATE TRIGGER update_document_repository_timestamp
    BEFORE UPDATE ON document_repository
    FOR EACH ROW
    EXECUTE FUNCTION update_document_repository_updated_at();

-- ============================================================================
-- INSERT DEFAULT DATA
-- ============================================================================

-- Company Compliance Flow
INSERT INTO document_repository (category, role, step_number, document_name, action_type, description, data_fields, responsibility, display_order) VALUES
('compliance', 'company', 1, 'CSR Policy', 'Upload', 'Signed + stamped PDF uploaded by Company Admin (one-time per Company)', '["CSR Policy PDF"]'::jsonb, 'Company Admin', 1),
('compliance', 'company', 2, 'Annual Action Plan (AAP)', 'Upload', 'Signed + stamped AAP document uploaded by Company Admin', '["AAP PDF"]'::jsonb, 'Company Admin', 2),
('compliance', 'company', 3, 'Board Meeting Approval / Minutes of CSR Committee', 'Upload', 'Optional but recommended for compliance audit; uploaded by Company Admin', '["Board Meeting Minutes PDF"]'::jsonb, 'Company Admin', 3),
('compliance', 'company', 4, 'Company PAN & CIN Records', 'Upload', 'Uploaded once at registration stage by Company', '["PAN Certificate", "CIN Certificate"]'::jsonb, 'Company', 4),
('compliance', 'company', 5, 'CSR Committee Constitution / Declaration', 'Upload', 'Signed doc listing committee members; uploaded by Company', '["Committee Declaration PDF"]'::jsonb, 'Company', 5),
('compliance', 'company', 6, 'MoU with Implementation Agencies (NGOs)', 'View & Download', 'One signed MoU per NGO; uploaded by NGO at project approval', '["MoU PDF"]'::jsonb, 'NGO (Company views)', 6),
('compliance', 'company', 7, 'Fund Request Letters', 'View & Download', 'Raise by NGO for each tranche', '["Fund Request Letter", "Supporting Documents"]'::jsonb, 'NGO (Company reviews)', 7),
('compliance', 'company', 8, 'Utilisation Certificates (UCs)', 'View & Download', 'Uploaded by NGO after each fund tranche', '["UC PDF", "Period Covered"]'::jsonb, 'NGO (Company reviews)', 8),
('compliance', 'company', 9, 'Statement of Expenditure (SoE)', 'View & Download', 'Uploaded by NGO along with UC', '["SoE PDF", "Expenditure Details"]'::jsonb, 'NGO (Company reviews)', 9),
('compliance', 'company', 10, 'Impact Assessment Reports', 'View & Download', 'Uploaded by NGO post project completion (one per project)', '["Impact Report PDF", "KPI Data"]'::jsonb, 'NGO (Company reviews)', 10),
('compliance', 'company', 11, 'Annual CSR Report (FY Disclosure)', 'Upload', 'Uploaded by Company Admin for public reporting / audit', '["Annual CSR Report PDF"]'::jsonb, 'Company Admin', 11),
('compliance', 'company', 12, 'CA / Auditor Certificate (If Applicable)', 'Upload', 'Annual CSR spend certification by CA', '["CA Certificate PDF"]'::jsonb, 'Company Admin', 12),
('compliance', 'company', 13, 'Tax Exemption Proof (80G receipt)', 'View & Download', 'Uploaded by NGO (optional) for Company''s record', '["80G Receipt PDF"]'::jsonb, 'NGO (Company views)', 13),
('compliance', 'company', 14, 'CSR-2 Filing Acknowledgement', 'Upload', 'Proof of CSR-2 submission to MCA; uploaded by Company Admin', '["CSR-2 Filing Acknowledgement PDF"]'::jsonb, 'Company Admin', 14);

-- Company Finance Flow
INSERT INTO document_repository (category, role, step_number, document_name, action_type, description, data_fields, responsibility, display_order) VALUES
('finance', 'company', 1, 'CSR Mandate for current FY', 'Upload / Enter', 'Final Number on display. CSR Calculator', '["CSR Mandate Amount"]'::jsonb, 'Company Admin', 1),
('finance', 'company', 2, 'Budget Approval', 'View / Approve', 'NGO uploads or enters approved project budget (total + line items)', '["Total Budget", "Heads (Training, Infra, etc.)", "Tranche plan (No. of tranches, planned dates)"]'::jsonb, 'Company Finance Team', 2),
('finance', 'company', 3, 'Fund Request Received', 'View / Approve', 'NGO submits request for fund release (with SoE draft / milestone evidence)', '["Tranche No.", "Requested Amount", "Purpose / Note", "Attachments"]'::jsonb, 'Company Finance Team', 3),
('finance', 'company', 4, 'Fund Request Review', 'Approve / Reject / Clarify', 'Finance team verifies documents, SoE draft, and milestone completion', '["Verification checklist", "Comments"]'::jsonb, 'Company Finance Team', 4),
('finance', 'company', 5, 'Fund Release', 'Upload / Enter', 'Company releases approved funds; uploads payment proof or fills transaction details', '["Payment Amount", "Date", "Mode", "UTR No", "Upload signed release letter (PDF)"]'::jsonb, 'Company Finance Team', 5),
('finance', 'company', 6, 'Fund Receipt Acknowledgement', 'View / Verify', 'NGO uploads receipt acknowledgment; Company verifies match', '["Receipt Date", "Bank Ref", "Amount"]'::jsonb, 'Company Finance Team', 6),
('finance', 'company', 7, 'Utilisation Certificate (UC) Review', 'View / Approve', 'NGO uploads UC for tranche utilization; Company reviews', '["UC PDF (signed, stamped)", "Period Covered", "Verified By"]'::jsonb, 'Company Finance Team', 7);

-- Company Impact Flow
INSERT INTO document_repository (category, role, step_number, document_name, action_type, description, data_fields, responsibility, display_order) VALUES
('impact', 'company', 1, 'KPI Framework Definition', 'Create', 'Company defines or approves impact indicators for each project during setup', '["Output Indicators (e.g. students trained)", "Outcome Indicators (e.g. behaviour change)", "Target Values", "Unit", "Frequency (quarterly/annual)"]'::jsonb, 'Company Admin', 1),
('impact', 'company', 2, 'Baseline Data Capture', 'View / Approve', 'Company reviews NGO-submitted baseline information', '["Metric Name", "Value", "Collection Date", "Data Source"]'::jsonb, 'Company Admin', 2),
('impact', 'company', 3, 'Quarterly / Milestone Impact Reports from NGO', 'View / Review', 'Company receives periodic reports with progress on KPIs and evidence', '["Period", "Reported Values", "Narrative Summary", "Photos / Videos", "Beneficiary Stories"]'::jsonb, 'Company Admin', 3),
('impact', 'company', 4, 'Evidence Review & Story Curation', 'View / Download', 'Company reviews photo/story uploads for communication use', '["Photos", "Quotes", "Case Stories", "Location Tags"]'::jsonb, 'Company Admin', 4),
('impact', 'company', 5, 'Impact Scorecard Generation', 'Auto / View', 'System computes weighted progress based on achieved vs target KPIs', '["KPI Weight", "Achieved %", "Timeliness %"]'::jsonb, 'System (Company views)', 5),
('impact', 'company', 6, 'Final Impact Assessment / Evaluation', 'Upload / Approve', 'Company or external agency uploads independent evaluation (if budget > ₹1 Cr or mandated)', '["Evaluator Name", "Methodology", "Findings PDF", "Date"]'::jsonb, 'Company Admin / External Agency', 6),
('impact', 'company', 7, 'Project Impact Closure Summary', 'Generate / View', 'System creates auto-summary combining final KPI status + stories + photos + assessment findings', '["All KPI values", "Narratives", "Financial Utilisation link"]'::jsonb, 'System (Company views)', 7);

-- NGO Compliance Flow
INSERT INTO document_repository (category, role, step_number, document_name, action_type, description, data_fields, responsibility, display_order) VALUES
('compliance', 'ngo', 1, 'Registration Details', 'Upload', 'NGO uploads legal entity docs during first onboarding', '["Registration Certificate", "Legal Entity Documents"]'::jsonb, 'NGO Admin', 1),
('compliance', 'ngo', 2, 'CSR-1 Certificate', 'Upload', 'Mandatory for CSR eligibility; uploaded during onboarding', '["CSR-1 Certificate PDF"]'::jsonb, 'NGO Admin', 2),
('compliance', 'ngo', 3, '12A Registration', 'Upload', 'Uploaded by NGO Admin (once)', '["12A Certificate PDF"]'::jsonb, 'NGO Admin', 3),
('compliance', 'ngo', 4, '80G Certificate', 'Upload', 'Optional; for tax-exemption records', '["80G Certificate PDF"]'::jsonb, 'NGO Admin', 4),
('compliance', 'ngo', 5, 'FCRA Certificate (optional)', 'Upload', 'Mandatory only if foreign funds involved', '["FCRA Certificate PDF"]'::jsonb, 'NGO Admin', 5),
('compliance', 'ngo', 6, 'Audited Financial Statements (3 yrs)', 'Upload', 'NGO uploads for eligibility verification', '["Financial Statements PDF (3 years)"]'::jsonb, 'NGO Admin', 6),
('compliance', 'ngo', 7, 'Project Proposal (Signed)', 'Upload', 'Per project signed proposal PDF', '["Project Proposal PDF"]'::jsonb, 'NGO Admin', 7),
('compliance', 'ngo', 8, 'MoU with Company', 'Upload', 'One per project; signed by both parties', '["MoU PDF"]'::jsonb, 'NGO Admin', 8),
('compliance', 'ngo', 9, 'Tranche Fund Acknowledgement Receipt', 'Upload', 'Upload after each fund receipt', '["Receipt PDF", "Tranche No.", "Date", "Amount"]'::jsonb, 'NGO Finance', 9),
('compliance', 'ngo', 10, 'Utilisation Certificate (UC)', 'Upload', 'Post each tranche utilisation by NGO Finance', '["UC PDF (signed, stamped)", "Period From-To", "Tranche No."]'::jsonb, 'NGO Finance', 10),
('compliance', 'ngo', 11, 'Impact Assessment Report / Closure Report', 'Upload', 'Final project report after completion', '["Impact Report PDF", "KPI Values", "Outcome Narrative"]'::jsonb, 'NGO Admin', 11),
('compliance', 'ngo', 12, 'Audit Report (FY specific)', 'Upload', 'Annual external audit report if project > ₹1 Cr', '["Audit Report PDF"]'::jsonb, 'NGO Admin', 12),
('compliance', 'ngo', 13, 'Photo & Story Repository', 'Upload', 'Optional evidence bank per project', '["Photos", "Videos", "Beneficiary Stories"]'::jsonb, 'NGO Admin', 13);

-- NGO Finance Flow
INSERT INTO document_repository (category, role, step_number, document_name, action_type, description, data_fields, responsibility, rules, system_trigger, display_order) VALUES
('finance', 'ngo', 1, 'Budget Acknowledgement', 'Upload / Submit', 'NGO Uploads budget as specified in MoU', '["Total Budget", "Tranche Schedule", "Milestones"]'::jsonb, 'NGO Finance', '["Must acknowledge before requesting first tranche"]'::jsonb, 'Status → Budget Accepted; unlocks fund request button', 1),
('finance', 'ngo', 2, 'Fund Request Submission', 'Upload / Submit', 'NGO requests fund release as per approved tranche plan', '["Tranche No.", "Requested Amount", "Purpose Note", "Attachments (activity proof / milestone evidence)"]'::jsonb, 'NGO Finance', '["Amount ≤ approved tranche limit", "UC for previous tranche must be verified"]'::jsonb, 'Request status → Submitted; notification to Company', 2),
('finance', 'ngo', 3, 'Company Review Feedback', 'View', 'NGO views Company''s review remarks or clarifications', '["Review Notes", "Approved / Partial / Rejected"]'::jsonb, 'NGO Finance', '["NGO can re-submit corrected request"]'::jsonb, 'Keeps request in Resubmission Pending state', 3),
('finance', 'ngo', 4, 'Fund Receipt Acknowledgement', 'Upload', 'NGO uploads acknowledgment / receipt for released funds', '["Tranche No.", "Date", "Amount", "Receipt PDF"]'::jsonb, 'NGO Finance', '["Amount must match disbursed value"]'::jsonb, 'Tranche → Received; updates dashboard', 4),
('finance', 'ngo', 5, 'Utilisation Certificate (UC) Submission', 'Upload', 'NGO uploads signed UC from auditor/CA post fund utilization', '["Tranche No.", "Period From–To", "Signed PDF"]'::jsonb, 'NGO Finance', '["Variance ±10% acceptable; higher needs justification", "All heads filled; totals = tranche amount", "Mandatory for each tranche", "Required if any head exceeds 10% variance", "Only before SoE submission; cannot exceed 10% per head", "Project marked complete only if both UC + Impact approved"]'::jsonb, 'UC status → Submitted; next tranche locked till verified', 5);

-- NGO Impact Flow
INSERT INTO document_repository (category, role, step_number, document_name, action_type, description, data_fields, responsibility, display_order) VALUES
('impact', 'ngo', 1, 'Baseline Data Submission', 'Upload', 'NGO collects and uploads baseline information for approved KPIs', '["KPI Name", "Baseline Value", "Date", "Source Evidence (PDF/Excel)"]'::jsonb, 'NGO Admin', 1),
('impact', 'ngo', 2, 'Quarterly / Milestone Impact Reporting', 'Submit', 'NGO reports on each KPI and adds supporting evidence and stories', '["Period", "Metric Name", "Target vs Achieved", "Variance", "Narrative", "Photos", "Docs"]'::jsonb, 'NGO Admin', 2),
('impact', 'ngo', 3, 'Variance Explanation', 'Upload / Comment', 'NGO adds reasons for under-achievement or over-achievement', '["KPI", "Variance %", "Explanation Note"]'::jsonb, 'NGO Admin', 3),
('impact', 'ngo', 4, 'Evidence Uploads', 'Upload', 'NGO adds media files and beneficiary stories linked to each report', '["Photo / Video URLs", "Captions", "Consent Confirmation"]'::jsonb, 'NGO Admin', 4),
('impact', 'ngo', 5, 'Impact Dashboard Preview', 'View', 'NGO views auto-calculated KPI progress and flagged areas', '["Progress %", "Variance Status", "Next Due Date"]'::jsonb, 'NGO Admin (System displays)', 5),
('impact', 'ngo', 6, 'Final Impact Report / Closure Document', 'Upload', 'NGO compiles and uploads final impact summary for the project', '["Final KPI Values", "Outcome Narrative", "Beneficiary Reach", "Photos", "UC Link", "PDF"]'::jsonb, 'NGO Admin', 6);

