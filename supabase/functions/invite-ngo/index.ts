// Supabase Edge Function to invite NGO users via Supabase Auth
// @ts-nocheck - Deno runtime - types are handled at runtime
/// <reference lib="deno.ns" />
import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Declare Deno global for TypeScript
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
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Get the authorization header
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      throw new Error('No authorization header')
    }

    // Create Supabase client with service role key (admin access)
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

    // Get the user from the auth token
    const { data: { user }, error: userError } = await supabaseAdmin.auth.getUser(
      authHeader.replace('Bearer ', '')
    )

    if (userError || !user) {
      throw new Error('Invalid user token')
    }

    const { ngo_email, ngo_name, company_id } = await req.json()

    if (!ngo_email || !ngo_name || !company_id) {
      throw new Error('Missing required fields: ngo_email, ngo_name, company_id')
    }

    // SECURITY CHECK: Verify that the user has permission to invite for this company
    const { data: userCompany, error: userCompanyError } = await supabaseAdmin
      .from('company_users')
      .select('company_id')
      .eq('user_id', user.id)
      .eq('company_id', company_id)
      .single()

    if (userCompanyError || !userCompany) {
      throw new Error('Unauthorized: You do not have permission to invite NGOs for this company')
    }

    // GET COMPANY NAME for email template
    const { data: companyData, error: companyError } = await supabaseAdmin
      .from('companies')
      .select('name')
      .eq('id', company_id)
      .single()

    if (companyError || !companyData) {
      throw new Error('Failed to fetch company details for invitation')
    }
    const company_name = companyData.name;

    // Create invitation record in database BEFORE inviting user so trigger finds it
    // We provide a temporary token to satisfy NOT NULL constraints if they exist
    const tempToken = crypto.randomUUID();
    
    const { data: invitation, error: dbError } = await supabaseAdmin
      .from('ngo_invitations')
      .insert({
        company_id,
        ngo_name,
        ngo_email,
        invited_by: user.id,
        invitation_token: tempToken,
        status: 'pending'
      })
      .select()
      .single()

    if (dbError) {
      console.error('Database error creating invitation:', dbError)
      throw new Error('Failed to create invitation record: ' + dbError.message)
    }

    // Invite user via Supabase Auth
    const siteUrl = Deno.env.get('SITE_URL') || Deno.env.get('SUPABASE_URL')?.replace('.supabase.co', '.supabase.co') || 'http://localhost:3000'
    const redirectUrl = `${siteUrl}/ngo/accept-invite`

    console.log('Inviting user:', ngo_email)
    console.log('Redirect URL:', redirectUrl)

    const { data: inviteData, error: inviteError } = await supabaseAdmin.auth.admin.inviteUserByEmail(
      ngo_email,
      {
        data: {
          ngo_name,
          company_id,
          company_name,
          invited_by: user.id
        },
        redirectTo: redirectUrl
      }
    )

    if (inviteError) {
      // Cleanup the invitation record since invite failed
      await supabaseAdmin.from('ngo_invitations').delete().eq('id', invitation.id)
      console.error('Supabase Auth invite error:', inviteError)
      throw new Error(`Failed to send invitation email: ${inviteError.message}`)
    }

    if (!inviteData || !inviteData.user) {
      await supabaseAdmin.from('ngo_invitations').delete().eq('id', invitation.id)
      console.error('No user data returned from invite')
      throw new Error('Failed to create invitation - no user data returned')
    }

    console.log('Invitation sent successfully, user ID:', inviteData.user.id)

    // Update the invitation with the generated auth token
    await supabaseAdmin
      .from('ngo_invitations')
      .update({
        invitation_token: inviteData.user.id,
        supabase_user_id: inviteData.user.id
      })
      .eq('id', invitation.id)

    if (dbError) {
      console.error('Database error:', dbError)
      // Don't throw - invitation was sent via auth
    }

    return new Response(
      JSON.stringify({
        success: true,
        invitation,
        message: 'Invitation sent successfully'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200
      }
    )
  } catch (error: any) {
    return new Response(
      JSON.stringify({
        error: error?.message || 'An error occurred'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400
      }
    )
  }
})

