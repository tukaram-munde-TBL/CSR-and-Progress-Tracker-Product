# Table Consolidation Implementation Plan

## ✅ What We're Doing

1. **Remove 5 unused tables** (immediate)
2. **Consolidate 5 tables** (requires code updates)
3. **Keep `document_requests` separate** (already created)

---

## 📋 Step-by-Step Execution

### Phase 1: Remove Unused Tables (Low Risk - Do First)

**SQL Script**: `REMOVE_UNUSED_TABLES.sql`

**Tables to Remove**:
1. `compliance_templates` - Not used anywhere
2. `compliance_document_comments` - Not used anywhere  
3. `compliance_master` - Legacy, replaced by `document_repository`
4. `compliance_documents` - Legacy, replaced by `document_uploads`
5. `compliance_submissions` - Legacy, replaced by `document_uploads`

**⚠️ Note**: Before removing `compliance_*` tables, check if `ComplianceTracker.tsx` and `ComplianceGate.tsx` are still in use. If they are, either:
- Update them to use new system, OR
- Remove those components if they're not needed

**Action**: Run `REMOVE_UNUSED_TABLES.sql`

---

### Phase 2: Consolidate NGO Documents (Medium Risk)

**SQL Script**: `CONSOLIDATE_NGO_DOCUMENTS.sql`

**What it does**:
- Adds `expiry_date` field to `document_uploads`
- Migrates data from `ngo_documents` to `document_uploads`
- Links to appropriate `document_repository` entries

**Files to Update** (4 files):
1. `src/pages/ngo/NGOFirstRun.tsx` - Line 193
2. `src/pages/ngo/NGOSettings.tsx` - Line 184
3. `src/pages/company/NGOReview.tsx` - Lines 39, 81
4. `src/pages/company/NGOInvite.tsx` - Lines 263, 296

**Action**: 
1. Run `CONSOLIDATE_NGO_DOCUMENTS.sql` (migration part)
2. Update the 4 files to use `document_uploads` instead of `ngo_documents`
3. Verify migration worked
4. Run the DROP statement in the SQL file

---

### Phase 3: Consolidate Metrics Tables (Medium Risk)

**SQL Script**: `CONSOLIDATE_METRICS_TABLES.sql`

**Important**: We CANNOT fully merge `project_metrics` because `quarterly_progress` has a foreign key to it.

**What we're doing**:
- Keep `project_metrics` (needed for foreign key)
- Add `reporting_period` to `project_metrics_progress` for quarterly tracking
- Migrate `quarterly_progress` data into `project_metrics_progress` with `reporting_period = 'quarterly'`
- **Keep `quarterly_progress` for now** (it has foreign key to `project_metrics.id`)

**Files to Review** (but may not need changes):
- `src/pages/company/CompanyImpact.tsx` - Uses both tables
- `src/pages/ngo/NGOImpact.tsx` - Uses both tables
- `src/pages/ngo/NGOProgress.tsx` - Uses both tables

**Action**:
1. Run `CONSOLIDATE_METRICS_TABLES.sql` (adds fields, migrates data)
2. Review if we can simplify queries to use `project_metrics_progress` more
3. **Keep `quarterly_progress`** for now (foreign key dependency)

**Note**: We're not fully removing `project_metrics` or `quarterly_progress` because of the foreign key relationship. But we're consolidating the data usage.

---

### Phase 4: Review Finance Tables (Low Priority)

**Tables to Review**:
- `budget_allocations` - Check if needed
- `project_expenditures` - Check if redundant with `fund_disbursements`

**Action**: Review these separately, not part of immediate consolidation.

---

## 📊 Expected Results

**Before**: 37+ tables  
**After Phase 1**: 32 tables (remove 5)  
**After Phase 2**: 31 tables (consolidate ngo_documents)  
**After Phase 3**: 31 tables (metrics tables kept but data consolidated)  
**Final**: ~31 tables (down from 37+)

**Note**: We're keeping `project_metrics` and `quarterly_progress` because of foreign key constraints, but consolidating their usage.

---

## ⚠️ Important Notes

1. **Backup First**: Always backup before running these scripts
2. **Test Migration**: Test on staging first
3. **Update Code**: Update code BEFORE dropping tables
4. **Verify Data**: Verify data migration worked before dropping old tables
5. **Gradual Rollout**: Do phases one at a time

---

## 🔄 Rollback Plan

If something goes wrong:
1. Restore from backup
2. Revert code changes
3. Review what went wrong
4. Fix and retry

---

## ✅ Checklist

- [ ] Backup database
- [ ] Phase 1: Remove unused tables
- [ ] Phase 2: Consolidate ngo_documents (SQL + code updates)
- [ ] Phase 3: Consolidate metrics (SQL only, keep tables)
- [ ] Verify all functionality works
- [ ] Update documentation

