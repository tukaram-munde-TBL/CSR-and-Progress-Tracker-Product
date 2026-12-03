# Fund Request Flow Documentation

## Complete Flow of Fund Requests

### Step 1: NGO Submits Fund Request
**Location:** `src/pages/ngo/NGOBudget.tsx` or `src/pages/ngo/FundRequest.tsx`

1. NGO fills out fund request form:
   - Selects project
   - Enters tranche number
   - Enters amount
   - Enters purpose
   - Uploads attachments (optional)

2. On submit:
   ```javascript
   supabase.from('fund_requests').insert({
     project_id: projectId,
     ngo_id: ngoId,
     amount: parseFloat(formData.amount),
     purpose: formData.purpose,
     attachments: attachmentUrls,
     status: 'pending',
     tranche_number: formData.tranche_number ? parseInt(formData.tranche_number) : null
   })
   ```

3. **Result:** Record created in `fund_requests` table with `status='pending'`

---

### Step 2: Company Reviews Fund Request
**Location:** `src/pages/company/FundRequestReview.tsx`

1. Company navigates to: `/client/:clientId/fund-requests/:requestId/review`
2. Company can:
   - **Approve** → Sets status to 'approved'
   - **Reject** → Sets status to 'rejected' with reason
   - **Request Clarification** → Sets status to 'clarification_requested'

3. **When Approved:**
   ```javascript
   // Update fund_requests status
   supabase.from('fund_requests').update({
     status: 'approved',
     approved_by: user.id,
     approved_at: new Date().toISOString()
   })
   
   // Create fund_disbursements record
   supabase.from('fund_disbursements').insert({
     project_id: request.project_id,
     ngo_id: request.ngo_id,
     amount: request.amount,
     fund_request_id: requestId,
     released_by: user.id,
     released_at: new Date().toISOString(),
     tranche_number: request.tranche_number || null,
     notes: `Fund release approved for tranche ${request.tranche_number || 'N/A'}`
   })
   ```

4. **Result:** 
   - `fund_requests.status` = 'approved'
   - New record in `fund_disbursements` table

---

### Step 3: Company Views Fund Releases
**Location:** `src/pages/company/CompanyFinance.tsx`

1. Company navigates to Finance → Fund Releases tab
2. System fetches:
   ```javascript
   // Get all company projects
   const projects = await supabase
     .from('projects')
     .select('id')
     .eq('company_id', companyId)
   
   const projectIds = projects.map(p => p.id)
   
   // Get disbursements for those projects
   const disbursements = await supabase
     .from('fund_disbursements')
     .select(`
       id, project_id, ngo_id, amount, notes,
       fund_request_id, tranche_number, released_at,
       projects:project_id (name),
       ngos:ngo_id (legal_name)
     `)
     .in('project_id', projectIds)
     .order('released_at', { ascending: false })
   ```

3. **Result:** Displays all fund releases in a table

---

## Potential Issues & Debugging

### Issue 1: RLS Policies Blocking Insert
**Check:** Run `fix_fund_disbursements_rls.sql` to ensure companies can create disbursements

### Issue 2: RLS Policies Blocking Select
**Check:** Ensure the SELECT policy allows companies to view disbursements for their projects

### Issue 3: Empty projectIds Array
**Check:** Console log `projectIds` - if empty, no disbursements will be fetched

### Issue 4: Disbursement Created But Not Visible
**Check:** 
- Browser console for errors
- Network tab for failed queries
- Verify RLS policies allow SELECT

### Issue 5: Wrong Column Names
**Fixed:** Code now uses `released_at` and `released_by` (not `disbursed_at`/`disbursed_by`)

---

## Database Tables Involved

### `fund_requests`
- Stores NGO's fund requests
- Status: 'pending', 'approved', 'rejected', 'clarification_requested'

### `fund_disbursements`
- Stores actual fund releases (created when request is approved)
- Columns: id, fund_request_id, project_id, ngo_id, amount, tranche_number, released_at, released_by, notes

### `projects`
- Links disbursements to company via `company_id`

---

## Testing Checklist

1. ✅ NGO submits fund request → Check `fund_requests` table
2. ✅ Company approves request → Check `fund_requests.status` = 'approved'
3. ✅ Disbursement created → Check `fund_disbursements` table has new record
4. ✅ Company views Fund Releases → Should see the disbursement
5. ✅ RLS policies allow SELECT → Check policies are active

