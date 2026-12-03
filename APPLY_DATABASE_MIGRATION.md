# Apply Database Migration for Direct Grants

## Steps to Enable Direct Grants Feature

### 1. Apply the SQL Migration
1. Go to your Supabase Dashboard
2. Navigate to the SQL Editor
3. Copy and paste the contents of `add_direct_grants_support.sql`
4. Click "Run" to execute the migration

### 2. What the Migration Does
- Adds `project_type` column to `projects` table
- Makes `ngo_id` nullable (for direct grants)
- Sets default value for existing projects to `'ngo_mediated'`
- Adds performance index

### 3. After Migration
- Direct Grants page should load without errors
- You can create Direct Grant projects from Admin → Projects
- Clients can allocate budgets and track progress for Direct Grants

### 4. Test the Feature
1. Create a Direct Grant project (Admin → Projects → Add New Project → Select "Direct Grant")
2. Assign it to a client
3. Login as that client and go to "Direct Grants"
4. Allocate budget and track progress

## Migration File Location
`add_direct_grants_support.sql` in your project root
