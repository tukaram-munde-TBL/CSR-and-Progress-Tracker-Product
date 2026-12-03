# Edge Function Deployment Guide

## Why Emails Aren't Being Sent

If NGO invitation emails are not being received, it's likely because:

1. **Edge Function is not deployed** - The `invite-ngo` Edge Function needs to be deployed to Supabase
2. **Environment variables are missing** - The Edge Function needs `SITE_URL` and `SUPABASE_SERVICE_ROLE_KEY`
3. **Email settings not configured** - Supabase email settings need to be configured

## Step 1: Deploy the Edge Function

### Option A: Using Supabase CLI (Recommended)

```bash
# Install Supabase CLI if you haven't
npm install -g supabase

# Login to Supabase
supabase login

# Link your project (get project ref from Supabase Dashboard > Settings > General)
supabase link --project-ref your-project-ref

# Deploy the function
supabase functions deploy invite-ngo
```

### Option B: Manual Deployment via Supabase Dashboard

1. Go to your Supabase Dashboard
2. Navigate to **Edge Functions** (left sidebar)
3. Click **Create a new function**
4. Name it: `invite-ngo`
5. Copy the contents of `supabase/functions/invite-ngo/index.ts`
6. Click **Deploy**

## Step 2: Set Environment Variables

After deploying, you need to set environment variables:

1. Go to **Edge Functions** > `invite-ngo` > **Settings**
2. Add these environment variables:

   - **`SITE_URL`**: Your frontend URL
     - Development: `http://localhost:3000`
     - Production: `https://yourdomain.com`
   
   - **`SUPABASE_URL`**: Your Supabase project URL
     - Found in: Settings > API > Project URL
     - Example: `https://xxxxx.supabase.co`
   
   - **`SUPABASE_SERVICE_ROLE_KEY`**: Your service role key
     - Found in: Settings > API > Service Role Key (⚠️ Keep this secret!)
     - This is different from the anon key

## Step 3: Configure Supabase Email Settings

1. Go to **Authentication** > **Settings** > **Email Templates**
2. Ensure **"Invite user"** template is enabled
3. Check **"Enable email confirmations"** if needed
4. Go to **Authentication** > **Settings** > **SMTP Settings**
   - Configure SMTP if you want to use a custom email provider
   - Or use Supabase's default email service (may have rate limits)

## Step 4: Test the Edge Function

1. Go to **Edge Functions** > `invite-ngo` > **Logs**
2. Try sending an invitation from your app
3. Check the logs for any errors
4. Common errors:
   - `SITE_URL not set` - Add the environment variable
   - `SUPABASE_SERVICE_ROLE_KEY not set` - Add the environment variable
   - `Failed to send invitation email` - Check SMTP settings

## Troubleshooting

### Error: "Edge Function is not deployed or not accessible"

**Solution**: Deploy the Edge Function using one of the methods above.

### Error: "Failed to send invitation email"

**Possible causes**:
1. SMTP not configured - Configure SMTP in Supabase Dashboard
2. Email rate limits - Supabase free tier has email limits
3. Invalid email address - Check the email format
4. Email in spam folder - Ask recipient to check spam

**Solution**: 
- Check Edge Function logs in Supabase Dashboard
- Verify SMTP settings
- Try sending to a different email address

### Invitation saved but no email received

**Check**:
1. Edge Function logs - Are there any errors?
2. Supabase Auth logs - Go to Authentication > Logs
3. Email settings - Is SMTP configured?
4. Spam folder - Check recipient's spam folder

### Edge Function returns 401/403

**Solution**: 
- Verify `SUPABASE_SERVICE_ROLE_KEY` is set correctly
- Check that the authorization header is being sent from the frontend

## Manual Testing

You can test the Edge Function directly:

```bash
# Using curl
curl -X POST https://YOUR_PROJECT_REF.supabase.co/functions/v1/invite-ngo \
  -H "Authorization: Bearer YOUR_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "ngo_email": "test@example.com",
    "ngo_name": "Test NGO",
    "company_id": "YOUR_COMPANY_ID"
  }'
```

## Fallback Method

If the Edge Function is not available, the app will:
1. Show an error message
2. Create an invitation record in the database
3. Generate a manual invitation link
4. Display the link so you can share it manually

This ensures the invitation flow still works even if emails aren't being sent.

