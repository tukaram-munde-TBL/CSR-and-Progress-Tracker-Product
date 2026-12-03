-- ============================================================================
-- RLS Policies for Admin Access
-- ============================================================================
-- This script sets up Row Level Security policies to allow admin users
-- to view and manage all companies, subscriptions, and documents.
-- ============================================================================

-- Note: Admin users should have a role of 'admin' in the auth.users metadata
-- or be in a separate admin_users table. Adjust the policies accordingly.

-- ============================================================================
-- Admin Access to Companies
-- ============================================================================
DROP POLICY IF EXISTS "Admin users can view all companies" ON companies;
CREATE POLICY "Admin users can view all companies"
    ON companies FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM profiles
            WHERE profiles.id = auth.uid()
            AND LOWER(profiles.role) IN ('admin', 'global_admin')
        )
    );

-- ============================================================================
-- Admin Access to Company Subscriptions
-- ============================================================================
-- DROP POLICY IF EXISTS "Admin users can view all subscriptions" ON company_subscriptions;
-- CREATE POLICY "Admin users can view all subscriptions"
--     ON company_subscriptions FOR SELECT
--     USING (
--         EXISTS (
--             SELECT 1 FROM profiles
--             WHERE profiles.id = auth.uid()
--             AND LOWER(profiles.role) IN ('admin', 'global_admin')
--         )
--     );

-- ============================================================================
-- Admin Access to Subscription Plans
-- ============================================================================
-- DROP POLICY IF EXISTS "Admin users can view all plans" ON subscription_plans;
-- CREATE POLICY "Admin users can view all plans"
--     ON subscription_plans FOR SELECT
--     USING (
--         EXISTS (
--             SELECT 1 FROM profiles
--             WHERE profiles.id = auth.uid()
--             AND LOWER(profiles.role) IN ('admin', 'global_admin')
--         )
--     );

-- ============================================================================
-- Admin Access to Document Repository (Full CRUD)
-- ============================================================================
-- DROP POLICY IF EXISTS "Admin users can manage document repository" ON document_repository;
-- CREATE POLICY "Admin users can manage document repository"
--     ON document_repository FOR ALL
--     USING (
--         EXISTS (
--             SELECT 1 FROM profiles
--             WHERE profiles.id = auth.uid()
--             AND LOWER(profiles.role) IN ('admin', 'global_admin')
--         )
--     )
--     WITH CHECK (
--         EXISTS (
--             SELECT 1 FROM profiles
--             WHERE profiles.id = auth.uid()
--             AND LOWER(profiles.role) IN ('admin', 'global_admin')
--         )
--     );

-- ============================================================================
-- Admin Access to Payment Transactions
-- ============================================================================
-- DROP POLICY IF EXISTS "Admin users can view all transactions" ON payment_transactions;
-- CREATE POLICY "Admin users can view all transactions"
--     ON payment_transactions FOR SELECT
--     USING (
--         EXISTS (
--             SELECT 1 FROM profiles
--             WHERE profiles.id = auth.uid()
--             AND LOWER(profiles.role) IN ('admin', 'global_admin')
--         )
--     );



