# Direct CSR Grants Feature Implementation

## Overview
This feature allows clients to track CSR spending that doesn't go through NGOs (direct grants/direct CSR spending).

## Architecture: Option A - Reuse Existing Tables

### Database Changes
- Add `project_type` column to `projects` table with values:
  - `'ngo_mediated'` - Traditional CSR through NGOs (existing flow)
  - `'direct_grant'` - Direct CSR spending by client
- Make `ngo_id` nullable (NULL for direct grants)
- Reuse existing tables:
  - `project_expenditures` - for tracking spending
  - `project_metrics` - for tracking beneficiaries/achievements
  - `quarterly_progress` - for quarterly updates

### Frontend Components

#### 1. Admin Side
**AdminProjects** - Updated to support creating both types:
- Add "Project Type" dropdown in form
- For direct grants: NGO field is disabled/hidden
- Can assign direct grants to clients

#### 2. Client Side
**ClientDirectGrants** (renamed from ClientScorecard):
- Route: `/client/:clientId/direct-grants`
- Shows only `project_type = 'direct_grant'` projects
- Client can:
  - View assigned direct grants
  - Update spent amount (per quarter)
  - Update progress/metrics achieved
  - Add notes

**ClientDashboard** - Updated with:
- **Unspent Balance Card**:
  ```
  Total CSR Budget: ₹50,00,000
  Total Allocated:  ₹45,00,000 (NGO projects + Direct grants)
  Total Spent:      ₹30,00,000
  Unspent Balance:  ₹20,00,000 ← Highlighted
  ```
- Calculations include both NGO projects AND direct grants

#### 3. Navigation
**App.tsx** - Updated sidebar for Client User:
- Dashboard
- Impact (existing projects view)
- **Direct Grants** ← NEW
- Finance
- Compliance

## Data Flow

### Creating a Direct Grant (Admin)
1. Admin goes to "Projects"
2. Clicks "Add New Project"
3. Selects "Project Type: Direct Grant"
4. NGO field becomes disabled
5. Selects Client, adds title, description, budget
6. Can add metrics (students, beneficiaries, etc.)
7. Saves → Creates project with `project_type='direct_grant'`, `ngo_id=NULL`

### Client Updates Progress
1. Client logs in → Goes to "Direct Grants" tab
2. Sees list of direct grants assigned to them
3. Clicks "Update Progress" on a grant
4. Modal opens:
   - Select Quarter (Q1, Q2, Q3, Q4)
   - Enter Amount Spent this quarter
   - For each metric: Enter achieved value
   - Add notes (optional)
5. Saves → Updates `project_expenditures` and `quarterly_progress`

### Dashboard Calculations
- **Total CSR Budget**: From `clients.annual_csr_budget`
- **Allocated**: Sum of budgets from ALL projects (NGO + Direct)
- **Spent**: Sum of expenditures from ALL projects (NGO + Direct)
- **Unspent Balance**: `Total Budget - Total Spent`

## Files to Modify

### SQL Migration
- [x] `add_direct_grants_support.sql`

### Frontend Files
- [ ] `src/pages/admin/AdminProjects.tsx` - Add project_type support
- [ ] `src/pages/client/ClientScorecard.tsx` → Rename to `ClientDirectGrants.tsx`
- [ ] `src/pages/ClientDashboard.tsx` - Add Unspent Balance card
- [ ] `src/App.tsx` - Update routes and sidebar

## Benefits
- ✅ No new tables needed
- ✅ Consistent data model
- ✅ Reuse existing metrics tracking system
- ✅ Same expenditure tracking mechanism
- ✅ Easy to query and report on total CSR spending

