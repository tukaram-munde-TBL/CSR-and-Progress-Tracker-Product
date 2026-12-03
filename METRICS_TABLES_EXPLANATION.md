# Project Metrics Tables Explanation

## Two Tables: `project_metrics` vs `project_metrics_progress`

### `project_metrics` Table
**Purpose**: Template/Definition table - stores the **original metric definitions** when a project is created.

**Use Case**: 
- Company defines metrics when creating a project
- Acts as a "blueprint" or "template" for what metrics should be tracked
- Contains the **intended** metrics for a project

**Columns**:
- `id` - Unique identifier
- `project_id` - Which project this metric belongs to
- `metric_name` - Name of the metric (e.g., "Number of students enrolled")
- `target_value` - Target value to achieve
- `unit` - Unit of measurement (e.g., "students", "kg", "hours")
- `baseline_value` - Starting value (optional)
- `description` - Description of the metric
- `created_at`, `updated_at` - Timestamps

**Example**:
```
When Company creates a project:
- Metric: "Students Enrolled"
- Target: 500
- Unit: "students"
- Baseline: 0
```

---

### `project_metrics_progress` Table
**Purpose**: Progress tracking table - stores the **actual progress** for metrics as the project runs.

**Use Case**:
- NGO tracks actual progress against metrics
- Updated when NGO submits quarterly reports
- Contains the **current state** of metric progress

**Columns**:
- `id` - Unique identifier
- `project_id` - Which project this metric belongs to
- `metric_name` - Name of the metric (must match `project_metrics`)
- `target_value` - Target value (copied from `project_metrics`)
- `current_value` - **Current achieved value** (updated by NGO)
- `unit` - Unit of measurement
- `updated_at` - Last update timestamp

**Example**:
```
After NGO submits Q1 report:
- Metric: "Students Enrolled"
- Target: 500
- Current: 150 (updated from quarterly report)
- Unit: "students"
```

---

## Why Two Tables?

1. **Separation of Concerns**:
   - `project_metrics`: "What should we measure?" (Definition)
   - `project_metrics_progress`: "How are we doing?" (Progress)

2. **Data Integrity**:
   - `project_metrics` remains unchanged (original plan)
   - `project_metrics_progress` can be updated frequently (current status)

3. **Historical Tracking**:
   - `quarterly_progress` table stores historical snapshots
   - Each quarter's progress is stored separately
   - Can track progress over time

---

## Data Flow

1. **Project Creation** (Company):
   ```
   Company creates project → Metrics defined in `project_metrics`
   ```

2. **Project Assignment** (Company → NGO):
   ```
   Company assigns project to NGO → Metrics copied to `project_metrics_progress`
   ```

3. **Quarterly Reporting** (NGO):
   ```
   NGO submits quarterly report → Updates `project_metrics_progress.current_value`
                                 → Creates records in `quarterly_progress` (one per metric)
   ```

4. **Progress Tracking**:
   ```
   `project_metrics_progress` = Current state
   `quarterly_progress` = Historical snapshots (Q1, Q2, Q3, Q4)
   ```

---

## Current Implementation

The system uses **`project_metrics_progress`** as the primary table for:
- Displaying metrics in NGO dashboard
- Tracking current progress
- Submitting quarterly reports

The `project_metrics` table exists but may not be actively used in the current frontend implementation. It serves as the source of truth for metric definitions.

---

## Recommendation

If `project_metrics` is not being used, you could:
1. **Keep both**: Use `project_metrics` for definitions, `project_metrics_progress` for tracking
2. **Simplify**: Use only `project_metrics_progress` if definitions and progress are always together
3. **Sync**: Ensure metrics are synced from `project_metrics` to `project_metrics_progress` when project is assigned

