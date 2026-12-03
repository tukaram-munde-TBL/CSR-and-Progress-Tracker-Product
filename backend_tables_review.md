# Backend Tables Review & Simplification Plan

## Current Tables Analysis

### ✅ **KEEP - Core Tables (Essential)**
1. **profiles** - User profiles
2. **companies** - Company information
3. **ngos** - NGO information
4. **company_users** - Links users to companies
5. **ngo_users** - Links users to NGOs
6. **ngo_invitations** - NGO invitation system
7. **projects** - Project master data
8. **project_ngos** - Many-to-many relationship (projects ↔ NGOs)
9. **project_checklists** - Pre-start checklist items
10. **project_metrics_progress** - ✅ **KEEP THIS** - Actual metrics data with progress tracking
11. **fund_requests** - Fund disbursement requests
12. **fund_disbursements** - Actual fund disbursements
13. **kpi_reports** - KPI reporting
14. **utilization_certificates** - UC documents
15. **compliance_documents** - Compliance document repository
16. **compliance_document_comments** - Comments on compliance docs
17. **calendar_events** - Calendar/events
18. **project_milestones** - Project milestones
19. **project_closure** - Project closure data
20. **reports** - Reports table

### ❌ **REMOVE - Redundant Tables**

#### 1. **project_metrics** ❌ DELETE
- **Reason**: Redundant with `project_metrics_progress`
- **Current Usage**: Only used in `src/pages/ngo/NGOProgress.tsx` (line 127)
- **Action**: 
  - Update `NGOProgress.tsx` to use `project_metrics_progress` instead
  - Drop `project_metrics` table
  - Remove all RLS policies for `project_metrics`

#### 2. **budget_allocations** ❓ REVIEW
- **Check**: Is this different from budget in `projects` table?
- **If redundant**: Merge into `projects.budget` or remove

#### 3. **project_expenditures** ❓ REVIEW
- **Check**: Is this tracked elsewhere?
- **If redundant**: Consider merging with fund_requests/fund_disbursements

#### 4. **quarterly_progress** ❓ REVIEW
- **Check**: Is this different from `project_metrics_progress`?
- **If redundant**: Use `project_metrics_progress` for quarterly tracking

### 📋 **Action Items**

1. **Immediate Fix**:
   - ✅ Fix metric deletion RLS (see `fix_metric_deletion_rls.sql`)
   - ✅ Update `NGOProgress.tsx` to use `project_metrics_progress`

2. **Cleanup**:
   - Drop `project_metrics` table after updating code
   - Review and consolidate budget/expenditure tables
   - Review quarterly_progress vs project_metrics_progress

3. **Verification**:
   - Test metric deletion works
   - Verify all queries use correct tables
   - Check RLS policies are correct

## Recommended Table Structure

### Metrics Tracking (Simplified)
- **Single Table**: `project_metrics_progress`
  - Stores: metric_name, target_value, current_value, unit
  - Tracks progress over time via `updated_at`
  - No need for separate `project_metrics` table

### Budget Tracking (To Review)
- **Option 1**: Keep `projects.budget` + `fund_requests` + `fund_disbursements`
- **Option 2**: Add `budget_allocations` if needed for detailed breakdown
- **Decision needed**: What's the difference between these?

### Progress Tracking (To Review)
- **Option 1**: Use `project_metrics_progress` for all progress (quarterly/monthly)
- **Option 2**: Keep `quarterly_progress` if it tracks different data
- **Decision needed**: What does `quarterly_progress` track that `project_metrics_progress` doesn't?

