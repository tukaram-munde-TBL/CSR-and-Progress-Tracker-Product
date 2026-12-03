# Why `project_metrics` is Empty but `project_metrics_progress` Has Data

## The Issue

You're seeing:
- ✅ `project_metrics_progress` has 3 rows (Students Engaged, Sessions Delivered, Teachers Engaged)
- ❌ `project_metrics` is empty (0 rows)

## Root Cause

**The frontend code is only writing to `project_metrics_progress`, never to `project_metrics`.**

### Current Flow (What's Happening Now):

1. **NGO fills project details** in `ProjectDetails.tsx`
2. **Metrics are saved directly to `project_metrics_progress`** (line 481-486)
3. **`project_metrics` table is never touched**

### Code Evidence:

In `src/pages/ngo/ProjectDetails.tsx`:
```typescript
// Create/update metrics in project_metrics_progress table
for (const metric of validMetrics) {
  const { error: metricError } = await supabase
    .from('project_metrics_progress')  // ← Only writing here
    .upsert({
      project_id: projectId,
      metric_name: metric.name.trim(),
      target_value: parseFloat(metric.target),
      unit: metric.unit?.trim() || '',
      current_value: 0
    }, {
      onConflict: 'project_id,metric_name'
    });
}
```

**No code writes to `project_metrics` table!**

---

## Intended Design vs. Current Implementation

### Intended Design (Two-Table System):
1. **`project_metrics`**: Template/definition table
   - Company defines metrics when creating project
   - Acts as "blueprint"
   - Should be populated first

2. **`project_metrics_progress`**: Progress tracking table
   - NGO tracks progress against metrics
   - Should sync from `project_metrics` when project is assigned

### Current Implementation (Single-Table System):
- Only `project_metrics_progress` is used
- Metrics are created directly in `project_metrics_progress` when NGO fills details
- `project_metrics` is ignored/not used

---

## Why This Happened

The system evolved to use `project_metrics_progress` as the single source of truth because:
1. It's simpler - one table instead of two
2. Metrics are created by NGOs, not companies
3. No sync logic needed between tables

---

## Solutions

### Option 1: Keep Current System (Recommended)
**Use only `project_metrics_progress`**
- ✅ Simpler architecture
- ✅ Already working
- ✅ No sync issues
- ❌ `project_metrics` table becomes unused

**Action**: You can ignore or drop the `project_metrics` table if it's not needed.

---

### Option 2: Sync to Both Tables
**Write to both tables when metrics are created**

Modify `ProjectDetails.tsx` to also insert into `project_metrics`:

```typescript
// Create/update metrics in BOTH tables
for (const metric of validMetrics) {
  // 1. Insert into project_metrics (template/definition)
  await supabase
    .from('project_metrics')
    .upsert({
      project_id: projectId,
      metric_name: metric.name.trim(),
      target_value: parseFloat(metric.target),
      unit: metric.unit?.trim() || '',
      baseline_value: 0,
      description: ''
    }, {
      onConflict: 'project_id,metric_name'
    });

  // 2. Insert into project_metrics_progress (progress tracking)
  await supabase
    .from('project_metrics_progress')
    .upsert({
      project_id: projectId,
      metric_name: metric.name.trim(),
      target_value: parseFloat(metric.target),
      unit: metric.unit?.trim() || '',
      current_value: 0
    }, {
      onConflict: 'project_id,metric_name'
    });
}
```

**Pros**:
- ✅ Follows intended two-table design
- ✅ `project_metrics` serves as definition/template
- ✅ `project_metrics_progress` tracks progress

**Cons**:
- ❌ More complex (two writes per metric)
- ❌ Risk of data getting out of sync
- ❌ Requires foreign key relationship (`quarterly_progress.metric_id` references `project_metrics.id`)

---

### Option 3: Migrate Existing Data
**Copy existing data from `project_metrics_progress` to `project_metrics`**

Run this SQL to populate `project_metrics` from existing data:

```sql
-- Copy metrics from project_metrics_progress to project_metrics
INSERT INTO project_metrics (project_id, metric_name, target_value, unit, baseline_value, description)
SELECT 
  project_id,
  metric_name,
  target_value,
  unit,
  0 as baseline_value,
  '' as description
FROM project_metrics_progress
ON CONFLICT (project_id, metric_name) DO NOTHING;
```

Then update the code to write to both tables going forward.

---

## Recommendation

**Keep using only `project_metrics_progress`** because:
1. It's simpler and already working
2. The two-table design adds complexity without clear benefit
3. `project_metrics` can be dropped if not needed elsewhere

**However**, if `quarterly_progress.metric_id` has a foreign key to `project_metrics.id`, you'll need to either:
- Remove that foreign key constraint, OR
- Populate `project_metrics` and keep it in sync

---

## Check Foreign Key Constraints

Run this SQL to see if `quarterly_progress` references `project_metrics`:

```sql
SELECT 
  tc.table_name, 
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

If it references `project_metrics.id`, you'll need to populate `project_metrics` or change the foreign key to reference `project_metrics_progress.id`.

