# NGO Invitation Setup Guide

This guide explains how to set up the NGO invitation system using Supabase Authentication.

## Overview

The NGO invitation flow now uses Supabase Authentication's built-in invitation system. When a company invites an NGO:

1. An invitation email is sent via Supabase Auth
2. The NGO receives an email with a link to set up their account
3. When they accept and set their password, their profile is automatically created with role "NGO User"
4. The NGO is linked to the company that invited them

## Setup Steps

### 1. Run the SQL Migration

Run the `update_ngo_invitation_flow.sql` script in your Supabase SQL Editor:

```sql
-- This script:
-- 1. Adds supabase_user_id column to ngo_invitations table
-- 2. Updates the profile trigger to set role to "NGO User" for invited users
-- 3. Creates indexes for better performance
```

### 2. Deploy the Edge Function

The Edge Function (`supabase/functions/invite-ngo/index.ts`) handles sending invitations via Supabase Auth Admin API.

**Option A: Using Supabase CLI (Recommended)**

```bash
# Install Supabase CLI if you haven't
npm install -g supabase

# Login to Supabase
supabase login

# Link your project
supabase link --project-ref your-project-ref

# Deploy the function
supabase functions deploy invite-ngo
```

**Option B: Manual Deployment**

1. Go to your Supabase Dashboard
2. Navigate to Edge Functions
3. Create a new function called `invite-ngo`
4. Copy the contents of `supabase/functions/invite-ngo/index.ts`
5. Set environment variables:
   - `SUPABASE_URL`: Your Supabase project URL
   - `SUPABASE_SERVICE_ROLE_KEY`: Your service role key (from Settings > API)
   - `SITE_URL`: Your frontend URL (e.g., `http://localhost:3000` or your production URL)

### 3. Configure Email Templates (Optional)

In Supabase Dashboard > Authentication > Email Templates, you can customize the invitation email template. The default redirect URL should point to:

```
{{ .SiteURL }}/ngo/accept-invite?token={{ .Token }}
```

### 4. Test the Flow

1. As a company user, go to "Add NGO" page
2. Enter NGO name and email
3. Click "Send Invitation"
4. Check the NGO's email inbox for the invitation
5. Click the link in the email
6. Set password and complete setup
7. Verify that the profile role is set to "NGO User"

## Fallback Method

If the Edge Function is not available or fails, the system falls back to the old token-based method. The invitation link will be displayed on screen and can be shared manually.

## Database Schema Changes

The `ngo_invitations` table now includes:
- `supabase_user_id`: UUID reference to `auth.users.id` (the user created by Supabase Auth invite)

## Profile Trigger

The `handle_new_user()` trigger automatically:
- Sets role to "NGO User" if the user was invited via NGO invitation
- Sets role to "Company User" for regular signups

## Troubleshooting

### Invitation email not sent
- Check Edge Function logs in Supabase Dashboard
- Verify service role key is set correctly
- Check email settings in Supabase Dashboard > Authentication > Settings

### Role not set to "NGO User"
- Verify the SQL migration script was run
- Check that `supabase_user_id` is set in `ngo_invitations` table
- Check trigger logs in Supabase Dashboard

### Edge Function errors
- Check function logs in Supabase Dashboard > Edge Functions
- Verify all environment variables are set
- Check that the function has proper CORS headers

