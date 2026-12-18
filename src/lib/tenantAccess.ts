import { SupabaseClient } from '@supabase/supabase-js';

export interface ResolvedCompanyContext {
  companyId: string | null;
  companyData: any | null;
  hasCsrAccess: boolean;
  hasGanttAccess: boolean;
  isGanttOnly: boolean;
  isProfileComplete: boolean;
  companyLookupFailed: boolean;
}

/**
 * Resolves a company user's tenant ID and module entitlements uniformly across
 * CSR (`company_users`) and Gantt (`profiles.client_id` / `assigned_projects`).
 */
export async function resolveUserCompanyContext(
  supabase: SupabaseClient,
  userId: string,
  profileHint?: { client_id?: string | null; assigned_projects?: string[] | null }
): Promise<ResolvedCompanyContext> {
  let clientId = profileHint?.client_id ?? null;
  let assignedProjects = profileHint?.assigned_projects ?? null;

  if (profileHint === undefined) {
    const { data: prof } = await supabase
      .from('profiles')
      .select('client_id, assigned_projects')
      .eq('id', userId)
      .maybeSingle();
    clientId = prof?.client_id ?? null;
    assignedProjects = prof?.assigned_projects ?? null;
  }

  const { data: companyLinks } = await supabase
    .from('company_users')
    .select('company_id')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
    .limit(1);

  const companyLink = companyLinks && companyLinks.length > 0 ? companyLinks[0] : null;
  let companyId: string | null = companyLink?.company_id || clientId || null;

  // Fallback for Gantt users linked only via assigned_projects
  if (!companyId && Array.isArray(assignedProjects) && assignedProjects.length > 0) {
    const { data: proj } = await supabase
      .from('gantt_projects')
      .select('client_id')
      .in('id', assignedProjects)
      .not('client_id', 'is', null)
      .limit(1)
      .maybeSingle();
    companyId = proj?.client_id ?? null;
  }

  if (!companyId) {
    return {
      companyId: null,
      companyData: null,
      hasCsrAccess: true,
      hasGanttAccess: false,
      isGanttOnly: false,
      isProfileComplete: false,
      companyLookupFailed: false,
    };
  }

  const { data: companyData, error: companyError } = await supabase
    .from('companies')
    .select('id, profile_complete, name, cin, pan, address, csr_contact, setup_type, has_csr_access, has_gantt_access, app_access, logo_url')
    .eq('id', companyId)
    .maybeSingle();

  // If companies SELECT was blocked by RLS or transient error, never silently misclassify as incomplete CSR
  if (companyError || !companyData) {
    const inferredGanttOnly = !companyLink?.company_id && Boolean(clientId || (assignedProjects && assignedProjects.length > 0));
    return {
      companyId,
      companyData: null,
      hasCsrAccess: !inferredGanttOnly,
      hasGanttAccess: inferredGanttOnly,
      isGanttOnly: inferredGanttOnly,
      isProfileComplete: inferredGanttOnly,
      companyLookupFailed: true,
    };
  }

  const appAccess = (companyData.app_access || '').toLowerCase().trim();
  const isGanttOnly = appAccess === 'gantt' || (companyData.has_gantt_access === true && companyData.has_csr_access === false);
  const hasCsrAccess = isGanttOnly ? false : (companyData.has_csr_access ?? true);
  const hasGanttAccess = isGanttOnly ? true : (companyData.has_gantt_access ?? appAccess === 'both');

  let isProfileComplete = isGanttOnly || companyData.profile_complete === true;
  if (!isProfileComplete) {
    const hasName = !!companyData.name?.trim();
    const hasCin = !!companyData.cin?.trim() && !String(companyData.cin).startsWith('UNKNOWN-');
    const hasPan = !!companyData.pan?.trim() && !String(companyData.pan).startsWith('UNKNOWN-');
    const hasAddress = !!(companyData.address?.street && companyData.address?.city && companyData.address?.pincode);
    const hasContact = !!(companyData.csr_contact?.name && companyData.csr_contact?.phone);

    if (hasName && hasCin && hasPan && hasAddress && hasContact) {
      isProfileComplete = true;
      supabase.from('companies').update({ profile_complete: true }).eq('id', companyId);
    }
  }

  return {
    companyId,
    companyData,
    hasCsrAccess,
    hasGanttAccess,
    isGanttOnly,
    isProfileComplete,
    companyLookupFailed: false,
  };
}
