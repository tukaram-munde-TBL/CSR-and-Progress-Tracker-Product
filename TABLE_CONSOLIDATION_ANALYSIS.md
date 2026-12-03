# Table Consolidation Analysis & Recommendations

## Executive Summary
**Current State**: 37+ tables in backend  
**Recommended**: Reduce to ~25-28 tables by consolidating redundant/unused tables  
**Savings**: ~9-12 tables can be removed or merged

---

## 🔴 REMOVE - Unused/Legacy Tables (9 tables)

### 1. **compliance_documents** ❌ DELETE
- **Status**: Legacy table from old compliance system
- **Current Usage**: Only in `ComplianceTracker.tsx` (old component, likely unused)
- **Replacement**: `document_uploads` + `document_repository` (new system)
- **Action**: 
  - Migrate any remaining data to `document_uploads`
  - Update `ComplianceTracker.tsx` to use new system OR remove component
  - Drop table

### 2. **compliance_submissions** ❌ DELETE
- **Status**: Legacy table from old compliance system
- **Current Usage**: Only in `ComplianceTracker.tsx` and `ComplianceGate.tsx` (old components)
- **Replacement**: `document_uploads` (new system)
- **Action**: Same as above

### 3. **compliance_templates** ❌ DELETE
- **Status**: Not found in codebase - completely unused
- **Replacement**: `document_repository` (defines document templates)
- **Action**: Drop table immediately

### 4. **compliance_document_comments** ❌ DELETE
- **Status**: Not found in codebase - completely unused
- **Replacement**: Can add `notes` field to `document_uploads` if needed
- **Action**: Drop table immediately

### 5. **compliance_master** ❌ DELETE
- **Status**: Legacy table from old compliance system
- **Current Usage**: Only in `ComplianceTracker.tsx` and `ComplianceGate.tsx`
- **Replacement**: `document_repository` (defines compliance requirements)
- **Action**: Migrate to `document_repository` if needed, then drop

### 6. **project_metrics** ❌ DELETE
- **Status**: Redundant with `project_metrics_progress`
- **Current Usage**: Used in several files but can be replaced
- **Replacement**: `project_metrics_progress` (more comprehensive)
- **Action**: 
  - Update all queries to use `project_metrics_progress`
  - Drop `project_metrics` table

### 7. **quarterly_progress** ❌ DELETE (or merge)
- **Status**: Potentially redundant with `project_metrics_progress`
- **Current Usage**: Used in Impact pages
- **Replacement**: `project_metrics_progress` with `reporting_period` field
- **Action**: 
  - Add `reporting_period` (quarterly/monthly) to `project_metrics_progress`
  - Migrate data
  - Update queries
  - Drop `quarterly_progress`

### 8. **project_expenditures** ❓ REVIEW & MERGE
- **Status**: Might be redundant
- **Current Usage**: Used in dashboards
- **Replacement**: `fund_disbursements` + `fund_requests` already track expenditures
- **Action**: 
  - Review if this tracks different data than fund tables
  - If redundant, merge into `fund_disbursements` or remove
  - If needed, add fields to existing fund tables

### 9. **budget_allocations** ❓ REVIEW & MERGE
- **Status**: Might be redundant with `projects.budget`
- **Current Usage**: Has RLS policies but not found in active code
- **Replacement**: `projects.budget` field or extend `fund_requests`
- **Action**: 
  - Check if needed for detailed budget breakdown
  - If yes, merge into `projects` table as JSONB field
  - If no, remove

---

## 🟡 CONSOLIDATE - Merge into Existing Tables (3 opportunities)

### 1. **document_requests** → Use `document_repository` + `document_uploads`
**Current**: New table we just created  
**Better Approach**: 
- Add `is_custom_request BOOLEAN DEFAULT FALSE` to `document_repository`
- Add `requested_by_id UUID, requested_by_type TEXT` to `document_repository`
- Use existing `document_uploads` for the actual uploads
- **Benefit**: No new table needed, reuses existing infrastructure

### 2. **ngo_documents** → Merge into `document_uploads`
**Current**: Separate table for NGO onboarding docs (CSR-1, 12A, 80G, FCRA)  
**Better Approach**:
- These are just compliance documents uploaded during NGO onboarding
- Can be stored in `document_uploads` with `document_repository_id` pointing to appropriate template
- Add `expiry_date` field to `document_uploads` if needed
- **Benefit**: Single source of truth for all documents

### 3. **reports** → Merge into `final_impact_reports` or `kpi_reports`
**Current**: Generic reports table  
**Action**: 
- Check what `reports` table contains
- If it's just impact/KPI reports, merge into specialized tables
- If it's different, keep but rename to be more specific

---

## ✅ KEEP - Essential Tables (25 tables)

### Core System (7 tables)
1. ✅ **profiles** - User profiles
2. ✅ **companies** - Company information
3. ✅ **ngos** - NGO information
4. ✅ **company_users** - User-company relationships
5. ✅ **ngo_users** - User-NGO relationships
6. ✅ **ngo_invitations** - NGO invitation workflow
7. ✅ **subscription_plans** - Subscription management

### Projects & Metrics (6 tables)
8. ✅ **projects** - Project master data
9. ✅ **project_ngos** - Project-NGO relationships
10. ✅ **project_checklists** - Pre-start checklists
11. ✅ **project_metrics_progress** - Metrics tracking (consolidated)
12. ✅ **project_milestones** - Project milestones
13. ✅ **project_closure** - Closure data

### Documents (3 tables - after consolidation)
14. ✅ **document_repository** - Document templates/requirements
15. ✅ **document_uploads** - All uploaded documents (consolidated)
16. ✅ **final_impact_reports** - Final impact reports

### Finance (4 tables)
17. ✅ **fund_requests** - Fund request workflow
18. ✅ **fund_disbursements** - Actual disbursements
19. ✅ **fund_receipts** - Receipt acknowledgements
20. ✅ **utilization_certificates** - UC documents

### Evidence & Impact (3 tables)
21. ✅ **project_evidence** - Photos, videos, stories
22. ✅ **kpi_reports** - KPI reporting
23. ✅ **metric_variances** - Variance tracking

### Other (2 tables)
24. ✅ **calendar_events** - Calendar/events
25. ✅ **payment_transactions** - Payment tracking

---

## 📋 Implementation Plan

### Phase 1: Remove Unused Tables (Low Risk)
1. Drop `compliance_templates` (unused)
2. Drop `compliance_document_comments` (unused)
3. Review and drop `compliance_master` if not needed

### Phase 2: Consolidate Document Tables (Medium Risk)
1. **Merge `ngo_documents` into `document_uploads`**:
   - Add `expiry_date DATE` to `document_uploads`
   - Migrate data from `ngo_documents` to `document_uploads`
   - Update all queries in NGOFirstRun, NGOSettings, NGOReview, NGOInvite
   - Drop `ngo_documents`

2. **Refactor `document_requests` to use existing tables**:
   - Add fields to `document_repository` for custom requests
   - Remove `document_requests` table
   - Update CompanyCompliance and NGOComplianceTracker

### Phase 3: Consolidate Metrics Tables (Medium Risk)
1. **Merge `project_metrics` into `project_metrics_progress`**:
   - Migrate any remaining data
   - Update all queries
   - Drop `project_metrics`

2. **Merge `quarterly_progress` into `project_metrics_progress`**:
   - Add `reporting_period TEXT` field (quarterly/monthly)
   - Migrate data
   - Update queries
   - Drop `quarterly_progress`

### Phase 4: Review & Remove Legacy Compliance (High Risk - Test First)
1. **Remove old compliance system**:
   - Update or remove `ComplianceTracker.tsx`
   - Update or remove `ComplianceGate.tsx`
   - Migrate any critical data
   - Drop `compliance_documents`
   - Drop `compliance_submissions`

### Phase 5: Review Finance Tables (Low Priority)
1. Review `budget_allocations` - merge or remove
2. Review `project_expenditures` - merge or remove

---

## 🎯 Expected Results

**Before**: 37+ tables  
**After**: ~25-28 tables  
**Reduction**: 9-12 tables removed/consolidated

**Benefits**:
- ✅ Simpler database schema
- ✅ Easier maintenance
- ✅ Better data consistency
- ✅ Reduced complexity
- ✅ Single source of truth for documents

---

## ⚠️ Important Notes

1. **Backup First**: Always backup before dropping tables
2. **Test Migration**: Test data migration scripts on staging
3. **Update RLS**: Update RLS policies after consolidation
4. **Update Code**: Update all queries before dropping tables
5. **Gradual Rollout**: Do this in phases, not all at once

---

## 🔄 Alternative: Keep `document_requests` Separate

If you prefer to keep `document_requests` as a separate table (which is actually cleaner for the use case), that's fine. The main savings come from:
- Removing unused compliance tables (5 tables)
- Merging `ngo_documents` into `document_uploads` (1 table)
- Merging metrics tables (2 tables)
- Reviewing finance tables (2 tables)

**Total potential reduction: 10 tables** even with `document_requests` kept separate.

