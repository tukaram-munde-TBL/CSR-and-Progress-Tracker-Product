-- ============================================================================
-- CREATE FUND RECEIPTS TABLE
-- ============================================================================
-- This table stores receipt acknowledgements uploaded by NGOs for fund disbursements
-- Run this in your Supabase SQL Editor
-- ============================================================================

CREATE TABLE IF NOT EXISTS fund_receipts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
    ngo_id UUID REFERENCES ngos(id) ON DELETE CASCADE,
    fund_disbursement_id UUID REFERENCES fund_disbursements(id) ON DELETE SET NULL,
    tranche_number INTEGER,
    receipt_date DATE NOT NULL,
    amount NUMERIC(15, 2) NOT NULL,
    receipt_file_url TEXT NOT NULL,
    notes TEXT,
    uploaded_by UUID REFERENCES profiles(id),
    uploaded_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_fund_receipts_project_id ON fund_receipts(project_id);
CREATE INDEX IF NOT EXISTS idx_fund_receipts_ngo_id ON fund_receipts(ngo_id);
CREATE INDEX IF NOT EXISTS idx_fund_receipts_disbursement_id ON fund_receipts(fund_disbursement_id);

-- Enable RLS
ALTER TABLE fund_receipts ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- NGOs can insert their own receipts
CREATE POLICY "NGOs can insert their own receipts"
ON fund_receipts FOR INSERT
TO authenticated
WITH CHECK (
    ngo_id IN (SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid())
);

-- NGOs can view their own receipts
CREATE POLICY "NGOs can view their own receipts"
ON fund_receipts FOR SELECT
TO authenticated
USING (
    ngo_id IN (SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid())
    OR
    project_id IN (
        SELECT p.id FROM projects p
        JOIN project_ngos pn ON pn.project_id = p.id
        JOIN company_users cu ON cu.company_id = p.company_id
        WHERE cu.user_id = auth.uid()
    )
);

-- Companies can view receipts for their projects
CREATE POLICY "Companies can view receipts for their projects"
ON fund_receipts FOR SELECT
TO authenticated
USING (
    project_id IN (
        SELECT p.id FROM projects p
        JOIN company_users cu ON cu.company_id = p.company_id
        WHERE cu.user_id = auth.uid()
    )
);

-- NGOs can update their own receipts
CREATE POLICY "NGOs can update their own receipts"
ON fund_receipts FOR UPDATE
TO authenticated
USING (
    ngo_id IN (SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid())
)
WITH CHECK (
    ngo_id IN (SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid())
);

-- NGOs can delete their own receipts (if needed)
CREATE POLICY "NGOs can delete their own receipts"
ON fund_receipts FOR DELETE
TO authenticated
USING (
    ngo_id IN (SELECT ngo_id FROM ngo_users WHERE user_id = auth.uid())
);

