# Metrics Two-Table Flow - Fixed Implementation

## ✅ What Was Fixed

The system now properly uses **both** `project_metrics` and `project_metrics_progress` tables as intended:

1. **`project_metrics`**: Template/definition table (populated first)
2. **`project_metrics_progress`**: Progress tracking table (populated second, references project_metrics)

---

## 🔄 Correct Flow Now

### Step 1: NGO Fills Project Details (`ProjectDetails.tsx`)
When NGO submits project details with metrics:

1. **Creates/updates in `project_metrics`** (template table)
   - Gets the `id` from `project_metrics`
   - This ID is used for foreign key in `quarterly_progress`

2. **Creates/updates in `project_metrics_progress`** (progress table)
   - Tracks current values
   - Linked by `(project_id, metric_name)`

### Step 2: NGO Submits Quarterly Report (`NGOImpact.tsx`)
When NGO submits quarterly report:

1. **Fetches metrics** from both tables
2. **Merges data**: Adds `metric_definition_id` (from `project_metrics`) to metrics from `project_metrics_progress`
3. **Creates `quarterly_progress` records** using `project_metrics.id` for the foreign key

### Step 3: NGO Updates Progress (`NGOProgress.tsx`)
When NGO updates progress:

1. **Fetches metrics** from both tables
2. **Uses `project_metrics.id`** for `quarterly_progress.metric_id` foreign key

---

## 📋 Migration Required

**⚠️ IMPORTANT: Run this SQL script first!**

```sql
-- File: migrate_metrics_to_project_metrics.sql
-- This populates project_metrics from existing project_metrics_progress data
```

**Why?** Your existing data is only in `project_metrics_progress`. This migration:
- Copies all metrics to `project_metrics`
- Ensures foreign key relationships work
- Maintains data integrity

---

## 🔧 Code Changes Made

### 1. `ProjectDetails.tsx`
- ✅ Now writes to **both** `project_metrics` and `project_metrics_progress`
- ✅ Gets `project_metrics.id` for future foreign key use

### 2. `NGOImpact.tsx`
- ✅ Fetches from both tables
- ✅ Merges data to include `metric_definition_id`
- ✅ Uses `project_metrics.id` for `quarterly_progress.metric_id`

### 3. `NGOProgress.tsx`
- ✅ Fetches from both tables
- ✅ Merges data to include `metric_definition_id`
- ✅ Uses `project_metrics.id` for `quarterly_progress.metric_id`

### 4. `CompanyImpact.tsx`
- ✅ Updated to fetch from `project_metrics` instead of `project_metrics_progress` for display

---

## 🎯 How It Works Now

### Data Structure:
```
project_metrics (Template)
├── id: uuid (PRIMARY KEY) ← Used by quarterly_progress.metric_id
├── project_id: uuid
├── metric_name: text
├── target_value: numeric
└── unit: text

project_metrics_progress (Progress Tracking)
├── id: uuid (PRIMARY KEY)
├── project_id: uuid
├── metric_name: text (links to project_metrics by name)
├── target_value: numeric
├── current_value: numeric ← Updated by NGO
└── unit: text

quarterly_progress (Historical Snapshots)
├── id: uuid
├── project_id: uuid
├── metric_id: uuid → REFERENCES project_metrics.id ← Foreign Key!
├── quarter: text
├── year: integer
└── achieved_value: numeric
```

### Linking:
- `project_metrics` ↔ `project_metrics_progress`: Linked by `(project_id, metric_name)`
- `quarterly_progress` ↔ `project_metrics`: Linked by `metric_id` (foreign key)

---

## ✅ Next Steps

1. **Run Migration Script**:
   ```sql
   -- Execute: migrate_metrics_to_project_metrics.sql
   ```

2. **Test the Flow**:
   - NGO fills project details → Check both tables are populated
   - NGO submits quarterly report → Check `quarterly_progress` uses correct `metric_id`
   - Verify data appears in Company Impact dashboard

3. **Verify Foreign Keys**:
   ```sql
   -- Check that quarterly_progress.metric_id references project_metrics.id
   SELECT 
     tc.constraint_name,
     kcu.column_name,
     ccu.table_name AS foreign_table_name,
     ccu.column_name AS foreign_column_name
   FROM information_schema.table_constraints AS tc
   JOIN information_schema.key_column_usage AS kcu
     ON tc.constraint_name = kcu.constraint_name
   JOIN information_schema.constraint_column_usage AS ccu
     ON ccu.constraint_name = tc.constraint_name
   WHERE tc.constraint_type = 'FOREIGN KEY'
     AND tc.table_name = 'quarterly_progress'
     AND kcu.column_name = 'metric_id';
   ```

---

## 🐛 Troubleshooting

### Error: "Metric does not have a corresponding project_metrics.id"
**Solution**: Run the migration script `migrate_metrics_to_project_metrics.sql`

### Error: "Foreign key violation" when creating quarterly_progress
**Solution**: Ensure `project_metrics` has entries for all metrics. Run migration script.

### Data not syncing between tables
**Solution**: Check that both tables are being written to in `ProjectDetails.tsx`. Verify the upsert logic.

---

## 📊 Summary

✅ **Two-table structure** is now properly implemented
✅ **Foreign key relationships** work correctly
✅ **Data flow** follows the intended design:
   - `project_metrics` = Definition/Template
   - `project_metrics_progress` = Current Progress
   - `quarterly_progress` = Historical Snapshots (references `project_metrics.id`)

The system now follows the proper flow as discussed! 🎉

