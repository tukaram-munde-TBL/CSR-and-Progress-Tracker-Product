-- ============================================================================
-- Subscription & Payment Tables
-- ============================================================================
-- Companies need to subscribe ($49/month) to use the platform
-- ============================================================================

-- Subscription Plans Table
CREATE TABLE IF NOT EXISTS subscription_plans (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    price_monthly NUMERIC(10, 2) NOT NULL,
    price_yearly NUMERIC(10, 2),
    features JSONB NOT NULL, -- Array of feature strings
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Company Subscriptions Table
CREATE TABLE IF NOT EXISTS company_subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    plan_id UUID REFERENCES subscription_plans(id),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled', 'expired', 'trial')),
    billing_cycle TEXT NOT NULL CHECK (billing_cycle IN ('monthly', 'yearly')),
    current_period_start TIMESTAMPTZ NOT NULL,
    current_period_end TIMESTAMPTZ NOT NULL,
    cancel_at_period_end BOOLEAN DEFAULT FALSE,
    payment_method TEXT, -- 'stripe', 'razorpay', etc.
    payment_customer_id TEXT, -- External payment provider customer ID
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(company_id)
);

-- Payment Transactions Table
CREATE TABLE IF NOT EXISTS payment_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    subscription_id UUID REFERENCES company_subscriptions(id) ON DELETE SET NULL,
    amount NUMERIC(10, 2) NOT NULL,
    currency TEXT DEFAULT 'USD',
    payment_method TEXT NOT NULL,
    payment_provider TEXT NOT NULL, -- 'stripe', 'razorpay', etc.
    transaction_id TEXT, -- External payment provider transaction ID
    status TEXT NOT NULL CHECK (status IN ('pending', 'completed', 'failed', 'refunded')),
    invoice_url TEXT,
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Insert default plan
INSERT INTO subscription_plans (id, name, price_monthly, price_yearly, features, is_active)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    'Standard Plan',
    49.00,
    490.00, -- $49/month * 10 months (2 months free)
    '["Unlimited Projects", "Unlimited NGOs", "Full CSR Workflow", "Impact Reporting", "Finance Management", "Compliance Tracking", "Calendar Integration", "Report Generation"]'::jsonb,
    TRUE
)
ON CONFLICT (id) DO NOTHING;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_company_subscriptions_company_id ON company_subscriptions(company_id);
CREATE INDEX IF NOT EXISTS idx_company_subscriptions_status ON company_subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_company_id ON payment_transactions(company_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_status ON payment_transactions(status);

-- Enable RLS
ALTER TABLE subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_transactions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for subscription_plans (public read)
DROP POLICY IF EXISTS "Anyone can view active plans" ON subscription_plans;
CREATE POLICY "Anyone can view active plans"
    ON subscription_plans FOR SELECT
    USING (is_active = TRUE);

-- RLS Policies for company_subscriptions
DROP POLICY IF EXISTS "Companies can view their subscription" ON company_subscriptions;
DROP POLICY IF EXISTS "Companies can create subscription" ON company_subscriptions;
DROP POLICY IF EXISTS "Companies can update their subscription" ON company_subscriptions;

CREATE POLICY "Companies can view their subscription"
    ON company_subscriptions FOR SELECT
    USING (company_id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid()));

CREATE POLICY "Companies can create subscription"
    ON company_subscriptions FOR INSERT
    WITH CHECK (company_id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid()));

CREATE POLICY "Companies can update their subscription"
    ON company_subscriptions FOR UPDATE
    USING (company_id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid()));

-- RLS Policies for payment_transactions
DROP POLICY IF EXISTS "Companies can view their transactions" ON payment_transactions;
DROP POLICY IF EXISTS "Companies can create transactions" ON payment_transactions;

CREATE POLICY "Companies can view their transactions"
    ON payment_transactions FOR SELECT
    USING (company_id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid()));

CREATE POLICY "Companies can create transactions"
    ON payment_transactions FOR INSERT
    WITH CHECK (company_id IN (SELECT company_id FROM company_users WHERE user_id = auth.uid()));

-- Add subscription_status to companies table
ALTER TABLE companies ADD COLUMN IF NOT EXISTS subscription_status TEXT DEFAULT 'trial' CHECK (subscription_status IN ('trial', 'active', 'expired', 'cancelled'));

-- Trigger to update subscription status
CREATE OR REPLACE FUNCTION update_company_subscription_status()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE companies
    SET subscription_status = NEW.status
    WHERE id = NEW.company_id;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_company_subscription_status_trigger ON company_subscriptions;
CREATE TRIGGER update_company_subscription_status_trigger
    AFTER INSERT OR UPDATE OF status ON company_subscriptions
    FOR EACH ROW
    EXECUTE FUNCTION update_company_subscription_status();

