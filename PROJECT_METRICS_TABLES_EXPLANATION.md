# Project Metrics Tables Explanation

## Why Both Tables Are Needed

Yes, **both tables are required** and serve different purposes:

### 1. `project_metrics` (Definition/Template Table)
- **Purpose**: Stores metric **definitions** and **templates**
- **Key Fields**:
  - `id` (Primary Key) - Used as foreign key by `quarterly_progress.metric_id`
  - `metric_name` - Name of the metric
  - `target_value` - Target value for the metric
  - `baseline_value` - Baseline/starting value
  - `unit` - Unit of measurement
  - `description` - Description of the metric
- **Used By**: 
  - `quarterly_progress` table references `project_metrics.id` as a foreign key
  - This ensures historical quarterly reports are linked to the correct metric definition
- **When Updated**: When metric definitions change (target values, names, etc.)

### 2. `project_metrics_progress` (Current Progress Table)
- **Purpose**: Stores **current progress** values for tracking
- **Key Fields**:
  - `metric_name` - Name of the metric (matches project_metrics)
  - `target_value` - Current target (synced from project_metrics)
  - `current_value` - **Current progress value** (this is the key difference)
  - `unit` - Unit of measurement
- **Used By**: 
  - Dashboard displays (showing current progress)
  - Progress tracking in real-time
  - Quick lookups for current state
- **When Updated**: Frequently, as progress is tracked

## How They Work Together

```
┌─────────────────────┐
│  project_metrics    │  ← Definition/Template
│  - id (PK)          │     (What metrics exist, their targets)
│  - metric_name      │
│  - target_value     │
│  - baseline_value   │
└─────────────────────┘
         │
         │ (referenced by)
         │
         ▼
┌─────────────────────┐
│ quarterly_progress  │  ← Historical snapshots
│  - metric_id (FK)   │     (Quarterly reports)
│  - achieved_value   │
└─────────────────────┘

┌─────────────────────┐
│project_metrics_     │  ← Current State
│  progress           │     (What's the current progress)
│  - metric_name      │
│  - current_value    │
│  - target_value     │
└─────────────────────┘
```

## Data Flow

1. **NGO creates/updates metrics**:
   - Data is saved to **both** tables simultaneously
   - `project_metrics`: Creates/updates the definition
   - `project_metrics_progress`: Creates/updates current progress (starts at 0)

2. **NGO submits quarterly report**:
   - Creates records in `quarterly_progress`
   - References `project_metrics.id` (not project_metrics_progress)
   - Updates `project_metrics_progress.current_value` with new progress

3. **Company views metrics**:
   - Reads from `project_metrics` for definitions
   - Reads from `project_metrics_progress` for current progress
   - Reads from `quarterly_progress` for historical data

## Why Not Just One Table?

- **Separation of Concerns**: Definitions vs. Current State vs. Historical Data
- **Data Integrity**: `quarterly_progress` needs a stable foreign key (`project_metrics.id`) even if metric names change
- **Performance**: Quick lookups for current progress without joining historical data
- **Flexibility**: Can update current progress without affecting historical records

## Summary

- **`project_metrics`**: "What metrics exist and what are their targets?" (Definition)
- **`project_metrics_progress`**: "What's the current progress?" (Current State)
- **`quarterly_progress`**: "What was the progress in Q1, Q2, etc.?" (Historical)

All three tables work together to provide a complete picture of project metrics.

