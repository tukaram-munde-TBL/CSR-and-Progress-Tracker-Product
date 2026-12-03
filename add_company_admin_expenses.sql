-- Create the company_admin_expenses table
CREATE TABLE IF NOT EXISTS public.company_admin_expenses (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    entity_id UUID REFERENCES public.company_entities(id) ON DELETE SET NULL,
    expense_date DATE NOT NULL,
    amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    category TEXT NOT NULL CHECK (category IN ('Travel', 'Salaries', 'Office/Rent', 'Software/IT', 'Other')),
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Turn on Row Level Security
ALTER TABLE public.company_admin_expenses ENABLE ROW LEVEL SECURITY;

-- Policy: Allow companies to select their own expenses
CREATE POLICY "Companies can view their own admin expenses"
    ON public.company_admin_expenses
    FOR SELECT
    USING (company_id IN (
        SELECT company_id FROM public.profiles WHERE id = auth.uid()
    ));

-- Policy: Allow companies to insert their own expenses
CREATE POLICY "Companies can insert their own admin expenses"
    ON public.company_admin_expenses
    FOR INSERT
    WITH CHECK (company_id IN (
        SELECT company_id FROM public.profiles WHERE id = auth.uid()
    ));

-- Policy: Allow companies to update their own expenses
CREATE POLICY "Companies can update their own admin expenses"
    ON public.company_admin_expenses
    FOR UPDATE
    USING (company_id IN (
        SELECT company_id FROM public.profiles WHERE id = auth.uid()
    ))
    WITH CHECK (company_id IN (
        SELECT company_id FROM public.profiles WHERE id = auth.uid()
    ));

-- Policy: Allow companies to delete their own expenses
CREATE POLICY "Companies can delete their own admin expenses"
    ON public.company_admin_expenses
    FOR DELETE
    USING (company_id IN (
        SELECT company_id FROM public.profiles WHERE id = auth.uid()
    ));

-- Grant access to authenticated users
GRANT ALL ON public.company_admin_expenses TO authenticated;
GRANT ALL ON public.company_admin_expenses TO service_role;
