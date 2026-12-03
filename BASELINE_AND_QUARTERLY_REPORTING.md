# Baseline Data Submission & Quarterly Reporting Guide

## What is Baseline Data Submission?

**Baseline Data Submission** is the initial data collection for each KPI/metric before the project starts. It establishes the starting point (baseline) against which progress is measured.

### Purpose:
- **Establish Starting Point**: Records the initial value of each metric before project implementation
- **Measure Progress**: Allows calculation of actual impact by comparing baseline vs. current values
- **Evidence Collection**: Stores supporting documents (PDFs, Excel files) that prove the baseline values
- **Compliance**: Required for accurate impact reporting and CSR compliance

### How It Works:
1. NGO navigates to **Impact → Baseline Data** tab
2. Selects a project from the list
3. For each KPI/metric, enters:
   - **Baseline Value**: The starting measurement
   - **Collection Date**: When the baseline data was collected
   - **Source Evidence**: Supporting documents (optional)
4. Submits the baseline data
5. Data is stored in `project_metrics_progress.baseline_value`

### Example:
- **Metric**: "Number of students enrolled"
- **Baseline Value**: 100 (before project starts)
- **Target**: 500 (project goal)
- **Current Value**: 250 (after 6 months)
- **Progress**: (250 - 100) / (500 - 100) = 37.5% progress from baseline

---

## Quarterly / Milestone Impact Reporting

**Quarterly Impact Reporting** allows NGOs to submit comprehensive progress reports every quarter, including:
- Narrative summary of achievements
- Photos and videos as evidence
- Beneficiary stories
- Metric progress updates

### Current Issue & Fix:

**Problem**: The `quarterly_progress` table schema doesn't include columns for:
- `narrative_summary`
- `photos`
- `videos`
- `beneficiary_stories`
- `ngo_id`
- `status`

**Solution**: 
1. **SQL Script**: Run `fix_quarterly_progress_table.sql` to add missing columns
2. **Code Fix**: Updated code to store report data in `notes` field as JSON if columns don't exist (fallback)

### How It Works:
1. NGO navigates to **Impact → Quarterly Reports** tab
2. Clicks "+ Submit Quarterly Report"
3. Selects project and quarter
4. Fills in:
   - Narrative summary
   - Achieved values for each metric
   - Uploads photos/videos
   - Adds beneficiary stories
5. Submits the report
6. Company can review in **Impact → Quarterly Reports** tab

---

## Database Tables

### `project_metrics_progress`
- Stores baseline values: `baseline_value`
- Tracks current progress: `current_value`
- Note: `baseline_collection_date` and `baseline_evidence_url` columns don't exist - removed from code

### `quarterly_progress`
- Current schema: `id, project_id, metric_id, quarter, year, achieved_value, notes, submitted_by, submitted_at`
- After running SQL script: Adds `ngo_id, narrative_summary, photos, videos, beneficiary_stories, status`

---

## Fixes Applied

1. ✅ **Baseline Data Submission**: Made project cards clickable with hover effects
2. ✅ **Baseline Data Submission**: Fixed button to show "Back to Projects" when form is open
3. ✅ **Quarterly Reporting**: Fixed to use `notes` field as JSON fallback if columns don't exist
4. ✅ **Quarterly Reporting**: Created SQL script to add missing columns
5. ✅ **Company Impact View**: Updated to parse JSON from `notes` field for reports

---

## Next Steps

1. **Run SQL Script**: Execute `fix_quarterly_progress_table.sql` in Supabase SQL editor
2. **Test Baseline Submission**: Click on a project card in Baseline Data tab
3. **Test Quarterly Reporting**: Submit a quarterly report and verify it saves correctly

