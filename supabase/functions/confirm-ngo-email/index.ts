// Supabase Edge Function to auto-confirm NGO email and fix role
// @ts-nocheck - Deno runtime
/// <reference lib="deno.ns" />
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const { user_id, invitation_token } = await req.json()

    if (!user_id || !invitation_token) {
      throw new Error('Missing required fields: user_id, invitation_token')
    }

    // Create Supabase admin client
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    )

    // Verify invitation exists (allow pending or accepted)
    const { data: invitation, error: inviteError } = await supabaseAdmin
      .from('ngo_invitations')
      .select('id, ngo_email, status')
      .eq('invitation_token', invitation_token)
      .in('status', ['pending', 'accepted'])
      .single()

    if (inviteError || !invitation) {
      throw new Error('Invalid or expired invitation')
    }

    // Get user to verify email matches
    const { data: user, error: userError } = await supabaseAdmin.auth.admin.getUserById(user_id)

    if (userError || !user.user) {
      throw new Error('User not found')
    }

    // Verify email matches (case-insensitive)
    if (user.user.email?.toLowerCase() !== invitation.ngo_email.toLowerCase()) {
      throw new Error('Email mismatch between invitation and user')
    }

    // Auto-confirm the email using Admin API
    const { data: updatedUser, error: confirmError } = await supabaseAdmin.auth.admin.updateUserById(
      user_id,
      { email_confirm: true }
    )

    if (confirmError) {
      console.error('Failed to confirm email:', confirmError)
      throw new Error(`Failed to confirm email: ${confirmError.message}`)
    }

    console.log('Email confirmed for user:', user_id)

    // Update invitation with user ID
    await supabaseAdmin
      .from('ngo_invitations')
      .update({ supabase_user_id: user_id })
      .eq('id', invitation.id)

    // Fix the role using the helper function (or direct update)
    const { error: roleError } = await supabaseAdmin
      .from('profiles')
      .update({ role: 'NGO User' })
      .eq('id', user_id)

    if (roleError) {
      console.warn('Failed to update role (may already be correct):', roleError)
      // Don't throw - email confirmation is the main goal
    } else {
      console.log('Role updated to NGO User for user:', user_id)
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Email confirmed and role updated',
        user_id,
        email_confirmed: true
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    )
  } catch (error: any) {
    console.error('Error:', error)
    return new Response(
      JSON.stringify({ 
        error: error?.message || 'An error occurred',
        success: false
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400 
      }
    )
  }
})

