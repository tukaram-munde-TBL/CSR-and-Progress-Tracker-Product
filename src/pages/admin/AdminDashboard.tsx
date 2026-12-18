/* eslint-disable */
/* eslint-disable @typescript-eslint/no-unused-vars */
import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { resolveDisplayUrl, openStorageDocument } from '../../lib/storageUrl';
import '../../table.css';
import '../../styles/components.css';

interface Company {
  id: string;
  name: string;
  email?: string;
  cin?: string;
  pan?: string;
  setup_type?: string;
  address?: any;
  csr_contact?: any;
  logo_url?: string;
  subscription_status?: string;
  has_csr_access?: boolean;
  has_gantt_access?: boolean;
  app_access?: string;
  profile_complete?: boolean;
  parent_company_id?: string | null;
  phase_label?: string | null;
  financial_year?: string | null;
  phase_status?: string | null;
  phase_order?: number | null;
}

interface Subscription {
  id: string;
  company_id: string;
  plan_id: string;
  status: string;
  billing_cycle: string;
  current_period_start: string;
  current_period_end: string;
  company_name?: string;
  plan_name?: string;
  plan_price?: number;
}

interface SubscriptionPlan {
  id: string;
  name: string;
  price_monthly: number;
  price_yearly: number;
  features: any;
  is_active: boolean;
}

interface DocRepo {
  id: string;
  category: string;
  role: string;
  step_number: number;
  display_order?: number;
  document_name: string;
  action_type: string;
  description: string;
  responsibility: string;
  can_company_upload: boolean;
  can_ngo_upload: boolean;
  visible_to_company: boolean;
  visible_to_ngo: boolean;
  guiding_doc_url?: string;
  guiding_doc_filename?: string;
  is_active?: boolean;
  due_date?: string | null;
}

const AdminDashboard: React.FC = () => {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [allTrackers, setAllTrackers] = useState<Company[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [subscriptionPlans, setSubscriptionPlans] = useState<SubscriptionPlan[]>([]);
  const [docRepo, setDocRepo] = useState<DocRepo[]>([]);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [companyUsers, setCompanyUsers] = useState<any[]>([]);
  const [ngoUserIds, setNgoUserIds] = useState<Set<string>>(new Set());
  const [logoErrors, setLogoErrors] = useState<Record<string, boolean>>({});
  const [signedLogoUrls, setSignedLogoUrls] = useState<Record<string, string>>({});
  const [guidelineUploading, setGuidelineUploading] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'companies' | 'users' | 'documents'>('companies');
  const [clientSearch, setClientSearch] = useState('');
  const [userFilterMode, setUserFilterMode] = useState<'unassigned' | 'all'>('unassigned');
  const [userSearch, setUserSearch] = useState('');
  const [userDraftCompany, setUserDraftCompany] = useState<Record<string, string>>({});
  const [assigningUserId, setAssigningUserId] = useState<string | null>(null);

  // Add / Edit CSR Client Modal
  const [showClientModal, setShowClientModal] = useState(false);
  const [editingCompany, setEditingCompany] = useState<Company | null>(null);
  const [clientForm, setClientForm] = useState({
    name: '',
    setup_type: 'single' as 'single' | 'group',
    enable_gantt: false,
    assign_tracker_id: '',
    cin: '',
    pan: '',
    assign_user_id: ''
  });
  const [clientLogoFile, setClientLogoFile] = useState<File | null>(null);
  const [savingClient, setSavingClient] = useState(false);
  const [clientModalError, setClientModalError] = useState('');

  // Assign User to Client Modal
  const [assignTargetCompany, setAssignTargetCompany] = useState<Company | null>(null);
  const [assignModalFilter, setAssignModalFilter] = useState<'unassigned' | 'all'>('unassigned');
  const [assignModalSearch, setAssignModalSearch] = useState('');

  // Create New User Modal (Admin Auth)
  const [showCreateUserModal, setShowCreateUserModal] = useState(false);
  const [createUserForm, setCreateUserForm] = useState({
    fullName: '',
    email: '',
    password: '',
    autoConfirm: true,
    companyId: ''
  });
  const [creatingUser, setCreatingUser] = useState(false);
  const [createUserError, setCreateUserError] = useState('');
  const [createdUserCreds, setCreatedUserCreds] = useState<{ email: string; password: string } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  const [showAddDocumentModal, setShowAddDocumentModal] = useState(false);
  const [editingDocument, setEditingDocument] = useState<DocRepo | null>(null);
  const [docFilter, setDocFilter] = useState<'all' | 'company' | 'ngo' | 'foundation'>('all');
  const [docSearch, setDocSearch] = useState('');
  const [newDocument, setNewDocument] = useState({
    document_name: '',
    description: '',
    category: 'compliance',
    role: 'company' as 'company' | 'ngo' | 'foundation',
    step_number: 1,
    display_order: 1,
    action_type: 'upload',
    responsibility: '',
    can_company_upload: false,
    can_ngo_upload: false,
    visible_to_company: true,
    visible_to_ngo: true,
    due_date: ''
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch companies using standard authenticated supabase client
      const { data: companiesData, error: compError } = await supabase
        .from('companies')
        .select('*')
        .or('app_access.in.(csr,both),has_csr_access.eq.true')
        .order('name', { ascending: true });
        
      if (compError) console.error("Error fetching companies:", compError);
        
      setCompanies(companiesData || []);

      const { data: trackerRows } = await supabase
        .from('companies')
        .select('id, name, parent_company_id, phase_label, financial_year, phase_status, app_access, has_csr_access, has_gantt_access')
        .or('app_access.in.(gantt,both),has_gantt_access.eq.true')
        .order('name', { ascending: true });
      setAllTrackers((trackerRows as Company[]) || []);

      // Fetch signed urls for logos in parallel
      if (companiesData) {
        const urls: Record<string, string> = {};
        await Promise.all(
          companiesData.map(async (company) => {
            if (!company.logo_url) return;
            let path = company.logo_url;
            if (path.includes('/object/public/company-documents/')) {
              path = path.split('/object/public/company-documents/')[1].split('?')[0];
            } else if (path.includes('/company-documents/')) {
              path = path.split('/company-documents/')[1].split('?')[0];
            } else if (path.startsWith('company-documents/')) {
              path = path.replace('company-documents/', '');
            } else {
              return;
            }
            try {
              const decodedPath = decodeURIComponent(path);
              const { data } = await supabase.storage.from('company-documents').createSignedUrl(decodedPath, 3600);
              if (data?.signedUrl) {
                urls[company.logo_url] = data.signedUrl;
              }
            } catch (e) {
              console.error("Error signing logo url", e);
            }
          })
        );
        setSignedLogoUrls(urls);
      }

      // Note: Subscriptions are managed on the company side, initialize empty to avoid 404s
      setSubscriptions([]);
      setSubscriptionPlans([]);

      // Fetch document repository
      const { data: docRepoData } = await supabase
        .from('document_repository')
        .select('*')
        .order('display_order')
        .order('step_number');
      setDocRepo(docRepoData || []);

      // Fetch users for user management
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('*')
        .order('role');
      setUsersList(profilesData || []);

      // Fetch company_users & ngo_users to classify assigned vs unassigned users cleanly
      const [{ data: compUsersData }, { data: ngoUsersData }] = await Promise.all([
        supabase.from('company_users').select('*'),
        supabase.from('ngo_users').select('user_id')
      ]);
      setCompanyUsers(compUsersData || []);
      setNgoUserIds(new Set((ngoUsersData || []).map((n: any) => n.user_id).filter(Boolean)));
    } catch (err: any) {
      setError(err.message || 'Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const isStaffOrNgoUser = (u: any) => {
    const r = String(u?.role || '').toLowerCase().trim();
    if (['admin', 'super_admin', 'global_admin', 'project_admin', 'viewer', 'ngo user', 'ngo'].includes(r)) {
      return true;
    }
    return ngoUserIds.has(u?.id);
  };

  const getUserAssignedCompanyId = (u: any): string | null => {
    const link = companyUsers.find((cu: any) => cu.user_id === u.id);
    if (link?.company_id) return link.company_id;
    if (u?.client_id) return u.client_id;
    return null;
  };

  const getCompanyLinkedUsers = (companyId: string) => {
    const linkedIds = new Set<string>();
    companyUsers
      .filter((cu: any) => cu.company_id === companyId)
      .forEach((cu: any) => {
        if (cu.user_id) linkedIds.add(cu.user_id);
      });
    usersList
      .filter((u: any) => u.client_id === companyId)
      .forEach((u: any) => {
        if (u.id) linkedIds.add(u.id);
      });
    return usersList.filter((u: any) => linkedIds.has(u.id));
  };

  const nonStaffUsers = usersList.filter((u) => !isStaffOrNgoUser(u));
  const unassignedUsers = nonStaffUsers.filter((u) => {
    const hasCompany = Boolean(getUserAssignedCompanyId(u));
    const hasProjects = Array.isArray(u.assigned_projects) && u.assigned_projects.length > 0;
    return !hasCompany && !hasProjects;
  });

  const handleAssignUserToCompany = async (userId: string, companyId: string) => {
    if (!userId || !companyId) return;
    setAssigningUserId(userId);
    setError('');
    try {
      const { error: linkErr } = await supabase
        .from('company_users')
        .upsert({ user_id: userId, company_id: companyId }, { onConflict: 'user_id' });
      if (linkErr) throw linkErr;

      const targetUser = usersList.find((u) => u.id === userId);
      const roleVal = String(targetUser?.role || '').trim();
      const profilePatch: Record<string, any> = { client_id: companyId };
      if (!roleVal) {
        profilePatch.role = 'client';
      }

      const { error: profErr } = await supabase
        .from('profiles')
        .update(profilePatch)
        .eq('id', userId);
      if (profErr) throw profErr;

      await fetchData();
    } catch (err: any) {
      setError(err.message || 'Failed to assign user to client');
    } finally {
      setAssigningUserId(null);
    }
  };

  const handleUnassignUserFromCompany = async (userId: string, companyId: string) => {
    if (!userId) return;
    setAssigningUserId(userId);
    setError('');
    try {
      const { error: delErr } = await supabase
        .from('company_users')
        .delete()
        .eq('user_id', userId);
      if (delErr) throw delErr;

      const targetUser = usersList.find((u) => u.id === userId);
      if (targetUser && targetUser.client_id === companyId) {
        const { error: profErr } = await supabase
          .from('profiles')
          .update({ client_id: null })
          .eq('id', userId);
        if (profErr) throw profErr;
      }

      await fetchData();
    } catch (err: any) {
      setError(err.message || 'Failed to unassign user');
    } finally {
      setAssigningUserId(null);
    }
  };

  const unassignedProgressTrackers = allTrackers.filter(
    (t) => !t.has_csr_access && t.app_access !== 'both' && !t.parent_company_id
  );

  const linkedTrackersForEditing = editingCompany
    ? allTrackers.filter(
        (t) => !t.has_csr_access && t.app_access !== 'both' && t.parent_company_id === editingCompany.id
      )
    : [];

  const trackerOptionsForModal = [...linkedTrackersForEditing, ...unassignedProgressTrackers];

  const openAddClientModal = () => {
    setEditingCompany(null);
    setClientForm({
      name: '',
      setup_type: 'single',
      enable_gantt: false,
      assign_tracker_id: '',
      cin: '',
      pan: '',
      assign_user_id: ''
    });
    setClientLogoFile(null);
    setClientModalError('');
    setShowClientModal(true);
  };

  const openEditClientModal = (company: Company) => {
    const currentLinked = allTrackers.filter(
      (t) => !t.has_csr_access && t.app_access !== 'both' && t.parent_company_id === company.id
    );
    setEditingCompany(company);
    setClientForm({
      name: company.name || '',
      setup_type: (company.setup_type === 'group' ? 'group' : 'single'),
      enable_gantt: Boolean(company.has_gantt_access || company.app_access === 'both' || currentLinked.length > 0),
      assign_tracker_id: currentLinked[0]?.id || '',
      cin: company.cin && !String(company.cin).startsWith('UNKNOWN-') ? company.cin : '',
      pan: company.pan && !String(company.pan).startsWith('UNKNOWN-') ? company.pan : '',
      assign_user_id: ''
    });
    setClientLogoFile(null);
    setClientModalError('');
    setShowClientModal(true);
  };

  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = clientForm.name.trim();
    if (!trimmedName) {
      setClientModalError('Client / Company Name is required.');
      return;
    }

    const requiresTrackerSelection =
      clientForm.enable_gantt &&
      (!editingCompany ||
        linkedTrackersForEditing.length > 0 ||
        (!editingCompany.has_gantt_access && editingCompany.app_access !== 'both'));

    if (requiresTrackerSelection && !clientForm.assign_tracker_id) {
      setClientModalError('Please select an existing unassigned Progress Tracker, or switch Modules Enabled to CSR Only.');
      return;
    }

    setSavingClient(true);
    setClientModalError('');

    try {
      let uploadedLogoUrl: string | undefined;
      if (clientLogoFile) {
        const ext = clientLogoFile.name.split('.').pop() || 'png';
        const filePath = `logos/${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from('public-assets')
          .upload(filePath, clientLogoFile);
        if (upErr) throw upErr;
        const { data: pubData } = supabase.storage.from('public-assets').getPublicUrl(filePath);
        uploadedLogoUrl = pubData.publicUrl;
      }

      const payload: Record<string, any> = {
        name: trimmedName,
        setup_type: clientForm.setup_type,
        has_csr_access: true,
        has_gantt_access: clientForm.enable_gantt,
        app_access: clientForm.enable_gantt ? 'both' : 'csr',
        cin: clientForm.cin.trim() || null,
        pan: clientForm.pan.trim() || null
      };
      if (uploadedLogoUrl) {
        payload.logo_url = uploadedLogoUrl;
      }

      let savedCompanyId: string;

      if (editingCompany) {
        const { data: updated, error: updErr } = await supabase
          .from('companies')
          .update(payload)
          .eq('id', editingCompany.id)
          .select('id')
          .single();
        if (updErr) throw updErr;
        savedCompanyId = updated.id;

        const prevLinkedId = linkedTrackersForEditing[0]?.id || '';
        if (prevLinkedId && (!clientForm.enable_gantt || clientForm.assign_tracker_id !== prevLinkedId)) {
          const { error: unlinkErr } = await supabase
            .from('companies')
            .update({ parent_company_id: null })
            .eq('id', prevLinkedId);
          if (unlinkErr) throw unlinkErr;
        }
        if (clientForm.enable_gantt && clientForm.assign_tracker_id && clientForm.assign_tracker_id !== prevLinkedId) {
          const { error: linkErr } = await supabase
            .from('companies')
            .update({ parent_company_id: savedCompanyId })
            .eq('id', clientForm.assign_tracker_id);
          if (linkErr) throw linkErr;
        }
      } else {
        payload.profile_complete = true;
        payload.phase_label = 'Phase 1';
        payload.phase_status = 'Active';
        payload.phase_order = 1;

        let { data: created, error: insErr } = await supabase
          .from('companies')
          .insert([payload])
          .select('id')
          .single();

        if (insErr && /phase_label|phase_status|phase_order/i.test(insErr.message || '')) {
          const fallbackPayload = { ...payload };
          delete fallbackPayload.phase_label;
          delete fallbackPayload.phase_status;
          delete fallbackPayload.phase_order;
          const retry = await supabase
            .from('companies')
            .insert([fallbackPayload])
            .select('id')
            .single();
          created = retry.data;
          insErr = retry.error;
        }
        if (insErr) throw insErr;
        if (!created?.id) throw new Error('Failed to create client record.');
        savedCompanyId = created.id;

        if (clientForm.enable_gantt && clientForm.assign_tracker_id) {
          const { error: linkErr } = await supabase
            .from('companies')
            .update({ parent_company_id: savedCompanyId })
            .eq('id', clientForm.assign_tracker_id);
          if (linkErr) throw linkErr;
        }

        if (clientForm.assign_user_id) {
          await handleAssignUserToCompany(clientForm.assign_user_id, savedCompanyId);
        }
      }

      setShowClientModal(false);
      await fetchData();
    } catch (err: any) {
      setClientModalError(err.message || 'Failed to save client.');
    } finally {
      setSavingClient(false);
    }
  };

  const generateStrongPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#$';
    let pwd = '';
    for (let i = 0; i < 12; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setCreateUserForm((prev) => ({ ...prev, password: pwd }));
  };

  const openCreateUserModal = () => {
    setCreateUserForm({ fullName: '', email: '', password: '', autoConfirm: true, companyId: '' });
    setCreateUserError('');
    setCreatedUserCreds(null);
    setCopiedCreds(false);
    setShowCreateUserModal(true);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateUserError('');
    setCreatingUser(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error('Your admin session expired. Please sign in again.');
      }

      const res = await fetch('/api/create-user', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`
        },
        body: JSON.stringify(createUserForm)
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Failed to create user (${res.status}).`);
      }

      setCreatedUserCreds({
        email: createUserForm.email.trim().toLowerCase(),
        password: createUserForm.password
      });
      await fetchData();
    } catch (err: any) {
      setCreateUserError(err?.message || 'Failed to create user.');
    } finally {
      setCreatingUser(false);
    }
  };

  // Handle upload guideline doc
  const handleGuidelineUpload = async (docId: string, file: File) => {
    setGuidelineUploading(docId);
    const path = `document-repo-guidelines/${docId}_${Date.now()}_${file.name}`;
    const { error: uploadError } = await supabase.storage
      .from('general-documents')
      .upload(path, file);
    if (uploadError) {
      setError(uploadError.message);
      setGuidelineUploading('');
      return;
    }
    const { data } = supabase.storage.from('general-documents').getPublicUrl(path);
    await supabase.from('document_repository')
      .update({ guiding_doc_url: data.publicUrl, guiding_doc_filename: file.name })
      .eq('id', docId);
    await fetchData();
    setGuidelineUploading('');
  };

  // Handle role/view/edit toggles
  const updateRepoField = async (docId: string, field: string, value: any) => {
    await supabase.from('document_repository').update({ [field]: value }).eq('id', docId);
    await fetchData();
  };

  // Handle add/edit document
  const handleSaveDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    const isCompanyOrFoundation = newDocument.role === 'company' || newDocument.role === 'foundation';
    try {
      if (editingDocument) {
        // Update existing document
        const { error } = await supabase
          .from('document_repository')
          .update({
            document_name: newDocument.document_name,
            description: newDocument.description,
            category: newDocument.category,
            role: newDocument.role,
            step_number: newDocument.step_number,
            display_order: newDocument.display_order,
            action_type: newDocument.action_type,
            responsibility: newDocument.responsibility,
            can_company_upload: isCompanyOrFoundation,
            can_ngo_upload: !isCompanyOrFoundation,
            visible_to_company: true,
            visible_to_ngo: true,
            due_date: newDocument.due_date || null
          })
          .eq('id', editingDocument.id);
        if (error) throw error;
      } else {
        // Create new document
        const { error } = await supabase
          .from('document_repository')
          .insert({
            document_name: newDocument.document_name,
            description: newDocument.description,
            category: newDocument.category,
            role: newDocument.role,
            step_number: newDocument.step_number,
            display_order: newDocument.display_order,
            action_type: newDocument.action_type,
            responsibility: newDocument.responsibility,
            can_company_upload: isCompanyOrFoundation,
            can_ngo_upload: !isCompanyOrFoundation,
            visible_to_company: true,
            visible_to_ngo: true,
            is_active: true,
            due_date: newDocument.due_date || null
          });
        if (error) throw error;
      }
      setShowAddDocumentModal(false);
      setEditingDocument(null);
      setNewDocument({
        document_name: '',
        description: '',
        category: 'compliance',
        role: 'company',
        step_number: 1,
        display_order: 1,
        action_type: 'upload',
        responsibility: '',
        can_company_upload: false,
        can_ngo_upload: false,
        visible_to_company: true,
        visible_to_ngo: true,
        due_date: ''
      });
      await fetchData();
    } catch (err: any) {
      setError(err.message || 'Failed to save document');
    }
  };

  // Handle delete document
  const handleDeleteDocument = async (docId: string) => {
    if (!window.confirm('Are you sure you want to delete this document? This action cannot be undone.')) return;
    try {
      const { error } = await supabase
        .from('document_repository')
        .delete()
        .eq('id', docId);
      if (error) throw error;
      await fetchData();
    } catch (err: any) {
      setError(err.message || 'Failed to delete document');
    }
  };

  // Calculate statistics
  const handleViewDoc = async (e: React.MouseEvent, url: string, download: boolean = false) => {
    e.preventDefault();
    await openStorageDocument(supabase, url, { download });
  };

  const stats = {
    totalCompanies: companies.length,
    activeSubscriptions: subscriptions.filter(s => s.status === 'active').length,
    totalRevenue: subscriptions
      .filter(s => s.status === 'active')
      .reduce((sum, s) => sum + (s.plan_price || 0), 0),
    monthlyRevenue: subscriptions
      .filter(s => s.status === 'active' && s.billing_cycle === 'monthly')
      .reduce((sum, s) => sum + (s.plan_price || 0), 0),
    yearlyRevenue: subscriptions
      .filter(s => s.status === 'active' && s.billing_cycle === 'yearly')
      .reduce((sum, s) => sum + (s.plan_price || 0), 0),
    totalDocuments: docRepo.length
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div className="admin-dashboard-page">
      <div className="admin-page-header">
        <div className="admin-page-title-wrap">
          <h1 className="admin-page-title">
            Admin Dashboard
          </h1>
          <p className="admin-page-subtitle">
            Select a client to open their CSR dashboard, or manage compliance checklist templates.
          </p>
        </div>
      </div>

      {error && (
        <div className="toast toast-error" style={{ marginBottom: '1.5rem' }}>
          {error}
        </div>
      )}

      {/* Tab Navigation */}
      <div className="admin-tabs-bar">
        <button
          onClick={() => setActiveTab('companies')}
          className={`admin-tab-btn ${activeTab === 'companies' ? 'active' : ''}`}
        >
          Clients ({companies.length})
        </button>
        <button
          onClick={() => setActiveTab('users')}
          className={`admin-tab-btn ${activeTab === 'users' ? 'active' : ''}`}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
        >
          <span>Users &amp; Assignments</span>
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 700,
              padding: '0.12rem 0.5rem',
              borderRadius: '9999px',
              backgroundColor: unassignedUsers.length > 0 ? '#fef3c7' : '#ecfdf5',
              color: unassignedUsers.length > 0 ? '#b45309' : '#047857'
            }}
          >
            {unassignedUsers.length} Unassigned
          </span>
        </button>
        <button
          onClick={() => setActiveTab('documents')}
          className={`admin-tab-btn ${activeTab === 'documents' ? 'active' : ''}`}
        >
          Compliance Checklist ({stats.totalDocuments})
        </button>
      </div>



      {/* Clients Tab */}
      {activeTab === 'companies' && (
        <section>
          <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
            <h2 style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', margin: 0 }}>
              <span style={{ fontSize: '1.2rem' }}>🏢</span> Select Client
            </h2>
            <p style={{ color: 'var(--text-secondary)', margin: '0.5rem 0 1rem 0', fontSize: '0.9rem' }}>Click any client card below to open their CSR workspace, or assign users &amp; create new clients.</p>
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 280px', maxWidth: '380px' }}>
                <input
                  type="search"
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  placeholder="Search clients by name or email..."
                  aria-label="Search clients"
                  style={{
                    width: '100%',
                    padding: '0.6rem 0.95rem',
                    border: '1px solid var(--border)',
                    borderRadius: '9999px',
                    fontSize: '0.9rem',
                    fontFamily: "'Philosopher', sans-serif",
                    background: '#fff',
                    outline: 'none'
                  }}
                />
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={openAddClientModal}
                style={{ whiteSpace: 'nowrap', borderRadius: '9999px', padding: '0.6rem 1.2rem', fontWeight: 600 }}
              >
                + Add New Client
              </button>
            </div>
          </div>

          <div className="admin-clients-grid">
            {(() => {
              const q = clientSearch.trim().toLowerCase();
              const visibleCompanies = companies.filter((c) => {
                if (!q) return true;
                const linkedUsers = getCompanyLinkedUsers(c.id);
                const emailsStr = linkedUsers.map((u) => String(u.email || '').toLowerCase()).join(' ');
                return c.name.toLowerCase().includes(q) || emailsStr.includes(q);
              });

              return (
                <>
                  {visibleCompanies.length === 0 ? (
                    <div className="card" style={{ gridColumn: '1 / -1', padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                      No clients matched "{clientSearch}". Clear the search box to see all clients.
                    </div>
                  ) : (
                    visibleCompanies.map(c => {
                      const hasLinkedTracker = allTrackers.some(t => t.parent_company_id === c.id);
                      const accessLabel = c.app_access === 'both' || (c.has_csr_access && (c.has_gantt_access || hasLinkedTracker))
                        ? 'CSR + Progress Tracker'
                        : (c.has_gantt_access && !c.has_csr_access ? 'Progress Tracker Only' : 'CSR Only');
                      const linkedUsers = getCompanyLinkedUsers(c.id);
                      const primaryEmail = linkedUsers[0]?.email;
                      return (
                        <div
                          key={c.id}
                          className="card"
                          onClick={() => {
                            localStorage.setItem('admin_impersonated_company_id', c.id);
                            window.location.href = '/client/company/dashboard';
                          }}
                          style={{
                            position: 'relative',
                            padding: '2.25rem 1.5rem 1.75rem',
                            textAlign: 'center',
                            cursor: 'pointer',
                            transition: 'transform 0.2s, box-shadow 0.2s'
                          }}
                          onMouseOver={(e) => {
                            e.currentTarget.style.transform = 'translateY(-5px)';
                            e.currentTarget.style.boxShadow = '0 10px 15px -3px rgba(0, 0, 0, 0.1)';
                          }}
                          onMouseOut={(e) => {
                            e.currentTarget.style.transform = 'translateY(0)';
                            e.currentTarget.style.boxShadow = '0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06)';
                          }}
                        >
                          <div
                            style={{
                              position: 'absolute',
                              top: '0.75rem',
                              right: '0.75rem',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.35rem'
                            }}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              title="Assign Users to Client"
                              onClick={() => {
                                setAssignTargetCompany(c);
                                setAssignModalFilter('unassigned');
                                setAssignModalSearch('');
                              }}
                              style={{
                                border: '1px solid #cbd5e1',
                                background: '#f8fafc',
                                color: '#047857',
                                borderRadius: '9999px',
                                padding: '0.25rem 0.6rem',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                cursor: 'pointer'
                              }}
                            >
                              + Assign User
                            </button>
                            <button
                              type="button"
                              title="Edit Client Settings"
                              onClick={() => openEditClientModal(c)}
                              style={{
                                border: '1px solid #cbd5e1',
                                background: '#fff',
                                color: '#475569',
                                borderRadius: '9999px',
                                padding: '0.25rem 0.55rem',
                                fontSize: '0.72rem',
                                fontWeight: 600,
                                cursor: 'pointer'
                              }}
                            >
                              Edit
                            </button>
                          </div>

                          <div style={{
                            width: '80px',
                            height: '80px',
                            borderRadius: '50%',
                            backgroundColor: '#f3f4f6',
                            margin: '0 auto 1rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '2rem',
                            color: 'var(--primary)',
                            overflow: 'hidden'
                          }}>
                            {(!logoErrors[c.id] && resolveDisplayUrl(c.logo_url, signedLogoUrls)) ? (
                              <img
                                src={resolveDisplayUrl(c.logo_url, signedLogoUrls)}
                                alt={c.name}
                                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                                onError={() => {
                                  setLogoErrors(prev => ({ ...prev, [c.id]: true }));
                                }}
                              />
                            ) : (
                              c.name.charAt(0).toUpperCase()
                            )}
                          </div>
                          <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text)' }}>{c.name}</h3>
                          <p style={{ fontSize: '0.85rem', color: primaryEmail ? 'var(--text-secondary)' : '#b45309', marginTop: '0.4rem', marginBottom: '0.6rem' }}>
                            {primaryEmail
                              ? (linkedUsers.length > 1 ? `${primaryEmail} (+${linkedUsers.length - 1})` : primaryEmail)
                              : 'No user assigned'}
                          </p>
                          <span style={{
                            display: 'inline-block',
                            padding: '0.2rem 0.6rem',
                            borderRadius: '9999px',
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            backgroundColor: accessLabel === 'CSR + Progress Tracker' ? '#ecfdf5' : '#f1f5f9',
                            color: accessLabel === 'CSR + Progress Tracker' ? '#15803d' : '#475569',
                            border: '1px solid #e2e8f0'
                          }}>
                            {accessLabel}
                          </span>
                        </div>
                      );
                    })
                  )}

                  {/* Add New Client dashed card (like Gantt Select Client) */}
                  <div
                    className="card"
                    onClick={openAddClientModal}
                    style={{
                      padding: '2rem',
                      textAlign: 'center',
                      cursor: 'pointer',
                      border: '2px dashed #cbd5e1',
                      background: 'rgba(255, 255, 255, 0.7)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      minHeight: '220px',
                      transition: 'transform 0.2s, border-color 0.2s'
                    }}
                    onMouseOver={(e) => {
                      e.currentTarget.style.transform = 'translateY(-4px)';
                      e.currentTarget.style.borderColor = 'var(--primary)';
                    }}
                    onMouseOut={(e) => {
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.borderColor = '#cbd5e1';
                    }}
                  >
                    <div style={{
                      width: '56px',
                      height: '56px',
                      borderRadius: '50%',
                      background: 'var(--primary-light)',
                      color: 'var(--primary)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '1.75rem',
                      fontWeight: 700,
                      marginBottom: '0.85rem'
                    }}>
                      +
                    </div>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--primary)', margin: 0 }}>
                      Add New Client
                    </h3>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.4rem', marginBottom: 0 }}>
                      Create CSR or CSR + Progress Tracker client
                    </p>
                  </div>
                </>
              );
            })()}
          </div>


        </section>
      )}

      {/* Users & Assignments Tab */}
      {activeTab === 'users' && (
        <section>
          <div className="admin-docs-header">
            <div>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 600, margin: 0 }}>User Client Assignments</h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', margin: '0.25rem 0 0 0' }}>
                View registered users without a client assigned yet and link them to any CSR client.
              </p>
            </div>
            <div className="admin-docs-actions">
              <div style={{ display: 'inline-flex', borderRadius: '8px', border: '1px solid var(--border)', overflow: 'hidden', background: '#fff' }}>
                <button
                  type="button"
                  onClick={() => setUserFilterMode('unassigned')}
                  style={{
                    border: 'none',
                    padding: '0.5rem 0.9rem',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    background: userFilterMode === 'unassigned' ? 'var(--primary)' : '#fff',
                    color: userFilterMode === 'unassigned' ? '#fff' : 'var(--text-secondary)'
                  }}
                >
                  Unassigned Only ({unassignedUsers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setUserFilterMode('all')}
                  style={{
                    border: 'none',
                    borderLeft: '1px solid var(--border)',
                    padding: '0.5rem 0.9rem',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    background: userFilterMode === 'all' ? 'var(--primary)' : '#fff',
                    color: userFilterMode === 'all' ? '#fff' : 'var(--text-secondary)'
                  }}
                >
                  All Users ({nonStaffUsers.length})
                </button>
              </div>
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search user name or email..."
                style={{
                  padding: '0.5rem 0.85rem',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  fontSize: '0.86rem',
                  minWidth: '220px'
                }}
              />
              <button
                type="button"
                className="btn btn-primary"
                onClick={openCreateUserModal}
                style={{ whiteSpace: 'nowrap', fontWeight: 600 }}
              >
                + Create User
              </button>
            </div>
          </div>

          <div className="table-responsive card" style={{ padding: '0.5rem 1rem' }}>
            <table className="table" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Current Client</th>
                  <th>Assign to Client</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const baseUsers = userFilterMode === 'unassigned' ? unassignedUsers : nonStaffUsers;
                  const uq = userSearch.trim().toLowerCase();
                  const filteredUsers = baseUsers.filter((u) => {
                    if (!uq) return true;
                    return (
                      String(u.full_name || '').toLowerCase().includes(uq) ||
                      String(u.email || '').toLowerCase().includes(uq)
                    );
                  });

                  if (filteredUsers.length === 0) {
                    return (
                      <tr>
                        <td colSpan={4} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>
                          {userFilterMode === 'unassigned'
                            ? 'All non-admin users already have a client assigned.'
                            : 'No matching users found.'}
                        </td>
                      </tr>
                    );
                  }

                  return filteredUsers.map((u) => {
                    const currentCid = getUserAssignedCompanyId(u);
                    const currentComp = currentCid ? companies.find((c) => c.id === currentCid) : null;
                    const selectedDraft = userDraftCompany[u.id] ?? currentCid ?? '';
                    const isBusy = assigningUserId === u.id;

                    return (
                      <tr key={u.id}>
                        <td>
                          <div style={{ fontWeight: 600, color: 'var(--text)' }}>
                            {u.full_name || u.email || 'Unnamed User'}
                          </div>
                          {u.full_name && u.email && (
                            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{u.email}</div>
                          )}
                        </td>
                        <td>
                          <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', textTransform: 'capitalize' }}>
                            {u.role || 'Pending / Client'}
                          </span>
                        </td>
                        <td>
                          {currentComp ? (
                            <span style={{
                              display: 'inline-block',
                              padding: '0.2rem 0.65rem',
                              borderRadius: '9999px',
                              fontSize: '0.78rem',
                              fontWeight: 600,
                              backgroundColor: '#ecfdf5',
                              color: '#047857'
                            }}>
                              {currentComp.name}
                            </span>
                          ) : currentCid ? (
                            <span style={{ fontSize: '0.8rem', color: '#475569' }}>Gantt / Other Workspace</span>
                          ) : (
                            <span style={{
                              display: 'inline-block',
                              padding: '0.2rem 0.65rem',
                              borderRadius: '9999px',
                              fontSize: '0.78rem',
                              fontWeight: 600,
                              backgroundColor: '#fef3c7',
                              color: '#b45309'
                            }}>
                              Not Assigned
                            </span>
                          )}
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <select
                              value={selectedDraft}
                              onChange={(e) => setUserDraftCompany((prev) => ({ ...prev, [u.id]: e.target.value }))}
                              disabled={isBusy}
                              style={{
                                padding: '0.45rem 0.75rem',
                                border: '1px solid var(--border)',
                                borderRadius: '8px',
                                fontSize: '0.84rem',
                                minWidth: '210px',
                                background: '#fff'
                              }}
                            >
                              <option value="">-- Select CSR Client --</option>
                              {companies.map((comp) => (
                                <option key={comp.id} value={comp.id}>{comp.name}</option>
                              ))}
                            </select>
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              disabled={!selectedDraft || selectedDraft === currentCid || isBusy}
                              onClick={() => handleAssignUserToCompany(u.id, selectedDraft)}
                            >
                              {isBusy ? 'Saving...' : 'Assign'}
                            </button>
                            {currentCid && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline"
                                disabled={isBusy}
                                onClick={() => handleUnassignUserFromCompany(u.id, currentCid)}
                                style={{ color: '#dc2626', borderColor: '#fca5a5' }}
                              >
                                Unassign
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  });
                })()}
              </tbody>
            </table>
          </div>
        </section>
      )}



      {/* Documents Tab */}
      {activeTab === 'documents' && (
        <section>
          <div className="admin-docs-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
            <div>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 700, margin: 0, color: '#0f172a' }}>
                Compliance Repository Management
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', margin: '0.25rem 0 0 0' }}>
                Manage compliance checklist steps, assigned roles, due dates, and guiding documents.
              </p>
            </div>
            <div className="admin-docs-actions" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
              <input
                type="text"
                value={docSearch}
                onChange={(e) => setDocSearch(e.target.value)}
                placeholder="Search document name..."
                style={{
                  padding: '0.52rem 0.9rem',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  fontSize: '0.86rem',
                  width: '220px',
                  background: '#fff'
                }}
              />
              <div style={{
                display: 'inline-flex',
                background: '#f1f5f9',
                padding: '3px',
                borderRadius: '9px',
                border: '1px solid #e2e8f0',
                gap: '2px'
              }}>
                {([
                  { id: 'all', label: 'All' },
                  { id: 'company', label: 'Company' },
                  { id: 'ngo', label: 'NGO' },
                  { id: 'foundation', label: 'Foundation' }
                ] as const).map((tab) => {
                  const count = tab.id === 'all' ? docRepo.length : docRepo.filter(d => d.role === tab.id).length;
                  const active = docFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDocFilter(tab.id)}
                      style={{
                        border: 'none',
                        padding: '0.38rem 0.75rem',
                        borderRadius: '7px',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                        background: active ? '#10b981' : 'transparent',
                        color: active ? '#fff' : '#475569',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      {tab.label} ({count})
                    </button>
                  );
                })}
              </div>
              <button
                className="btn btn-primary"
                style={{ borderRadius: '8px', padding: '0.55rem 1rem', fontWeight: 600, fontSize: '0.86rem' }}
                onClick={() => {
                  setEditingDocument(null);
                  setNewDocument({
                    document_name: '',
                    description: '',
                    category: 'compliance',
                    role: 'company',
                    step_number: docRepo.length > 0 ? Math.max(...docRepo.map(d => d.step_number || 0)) + 1 : 1,
                    display_order: docRepo.length > 0 ? Math.max(...docRepo.map(d => d.display_order || 0)) + 1 : 1,
                    action_type: 'upload',
                    responsibility: '',
                    can_company_upload: false,
                    can_ngo_upload: false,
                    visible_to_company: true,
                    visible_to_ngo: true,
                    due_date: ''
                  });
                  setShowAddDocumentModal(true);
                }}
              >
                + Add New Document
              </button>
            </div>
          </div>

          <div
            className="table-responsive"
            style={{
              background: '#fff',
              borderRadius: '14px',
              border: '1px solid #e2e8f0',
              boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)',
              overflow: 'hidden'
            }}
          >
            <table className="table" style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 0 }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                  <th style={{ padding: '0.85rem 1rem', fontSize: '0.75rem', fontWeight: 700, color: '#64748b', letterSpacing: '0.04em' }}>STEP #</th>
                  <th style={{ padding: '0.85rem 1rem', fontSize: '0.75rem', fontWeight: 700, color: '#64748b', letterSpacing: '0.04em' }}>DOCUMENT NAME</th>
                  <th style={{ padding: '0.85rem 1rem', fontSize: '0.75rem', fontWeight: 700, color: '#64748b', letterSpacing: '0.04em' }}>ROLE</th>
                  <th style={{ padding: '0.85rem 1rem', fontSize: '0.75rem', fontWeight: 700, color: '#64748b', letterSpacing: '0.04em' }}>DUE DATE</th>
                  <th style={{ padding: '0.85rem 1rem', fontSize: '0.75rem', fontWeight: 700, color: '#64748b', letterSpacing: '0.04em' }}>GUIDELINE</th>
                  <th style={{ padding: '0.85rem 1rem', fontSize: '0.75rem', fontWeight: 700, color: '#64748b', letterSpacing: '0.04em', textAlign: 'right' }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const q = docSearch.trim().toLowerCase();
                  const filteredDocs = docRepo.filter(doc => {
                    const matchesRole = docFilter === 'all' || doc.role === docFilter;
                    const matchesSearch = !q ||
                      doc.document_name.toLowerCase().includes(q) ||
                      (doc.description || '').toLowerCase().includes(q);
                    return matchesRole && matchesSearch;
                  });

                  if (filteredDocs.length === 0) {
                    return (
                      <tr>
                        <td colSpan={6} style={{ padding: '2.5rem 1rem', textAlign: 'center', color: '#64748b', fontSize: '0.92rem' }}>
                          No compliance documents match your filter.
                        </td>
                      </tr>
                    );
                  }

                  return filteredDocs.map(doc => {
                    const roleLabel = doc.role === 'ngo'
                      ? 'NGO'
                      : doc.role === 'company'
                        ? 'Company'
                        : doc.role === 'foundation'
                          ? 'Foundation'
                          : 'N/A';
                    const roleBg = doc.role === 'company' ? '#eff6ff' : doc.role === 'foundation' ? '#f5f3ff' : '#ecfdf5';
                    const roleColor = doc.role === 'company' ? '#2563eb' : doc.role === 'foundation' ? '#7c3aed' : '#059669';
                    const roleBorder = doc.role === 'company' ? '#bfdbfe' : doc.role === 'foundation' ? '#ddd6fe' : '#a7f3d0';
                    const fileInputId = `guideline-upload-${doc.id}`;
                    const isUploading = guidelineUploading === doc.id;

                    return (
                      <tr
                        key={doc.id}
                        style={{ borderBottom: '1px solid #f1f5f9', transition: 'background-color 0.15s ease' }}
                        onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = '#f8fafc'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                      >
                        <td style={{ padding: '0.8rem 1rem', verticalAlign: 'middle', width: '80px' }}>
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            minWidth: '28px',
                            height: '28px',
                            padding: '0 0.45rem',
                            borderRadius: '8px',
                            background: '#f1f5f9',
                            color: '#334155',
                            fontWeight: 700,
                            fontSize: '0.82rem'
                          }}>
                            {doc.display_order || doc.step_number}
                          </span>
                        </td>
                        <td style={{ padding: '0.8rem 1rem', verticalAlign: 'middle', maxWidth: '300px' }}>
                          <div style={{ fontWeight: 600, color: '#0f172a', fontSize: '0.94rem' }}>
                            {doc.document_name}
                          </div>
                          {doc.description && (
                            <div style={{
                              fontSize: '0.78rem',
                              color: '#64748b',
                              marginTop: '0.18rem',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              maxWidth: '280px'
                            }} title={doc.description}>
                              {doc.description}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '0.8rem 1rem', verticalAlign: 'middle' }}>
                          <span style={{
                            display: 'inline-block',
                            padding: '0.25rem 0.72rem',
                            borderRadius: '9999px',
                            fontSize: '0.76rem',
                            backgroundColor: roleBg,
                            color: roleColor,
                            border: `1px solid ${roleBorder}`,
                            fontWeight: 700,
                            textTransform: 'none'
                          }}>
                            {roleLabel}
                          </span>
                        </td>
                        <td style={{ padding: '0.8rem 1rem', verticalAlign: 'middle', fontSize: '0.84rem' }}>
                          {doc.due_date ? (
                            <span style={{
                              display: 'inline-block',
                              padding: '0.22rem 0.6rem',
                              borderRadius: '6px',
                              background: '#fffbeb',
                              color: '#b45309',
                              border: '1px solid #fde68a',
                              fontWeight: 600,
                              fontSize: '0.78rem'
                            }}>
                              {new Date(doc.due_date).toLocaleDateString()}
                            </span>
                          ) : (
                            <span style={{ color: '#94a3b8', fontSize: '0.82rem' }}>No due date</span>
                          )}
                        </td>
                        <td style={{ padding: '0.8rem 1rem', verticalAlign: 'middle', minWidth: '210px' }}>
                          <input
                            id={fileInputId}
                            type="file"
                            style={{ display: 'none' }}
                            disabled={isUploading}
                            onChange={e => {
                              if (e.target.files && e.target.files[0]) {
                                handleGuidelineUpload(doc.id, e.target.files[0]);
                                e.target.value = '';
                              }
                            }}
                          />
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                            {doc.guiding_doc_url && (
                              <button
                                type="button"
                                onClick={(e) => handleViewDoc(e, doc.guiding_doc_url!)}
                                title={doc.guiding_doc_filename || 'View Guideline'}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.3rem',
                                  padding: '0.32rem 0.7rem',
                                  borderRadius: '7px',
                                  border: '1px solid #a7f3d0',
                                  background: '#ecfdf5',
                                  color: '#047857',
                                  fontSize: '0.78rem',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                  maxWidth: '150px',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                View {doc.guiding_doc_filename ? `(${doc.guiding_doc_filename})` : 'Guideline'}
                              </button>
                            )}
                            <label
                              htmlFor={fileInputId}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.3rem',
                                padding: '0.32rem 0.72rem',
                                borderRadius: '7px',
                                border: doc.guiding_doc_url ? '1px solid #cbd5e1' : '1px dashed #cbd5e1',
                                background: '#f8fafc',
                                color: '#475569',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                cursor: isUploading ? 'wait' : 'pointer',
                                margin: 0
                              }}
                            >
                              {isUploading ? 'Uploading...' : (doc.guiding_doc_url ? 'Replace' : '+ Upload Guideline')}
                            </label>
                          </div>
                        </td>
                        <td style={{ padding: '0.8rem 1rem', verticalAlign: 'middle', textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '0.45rem', justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDocument(doc);
                                setNewDocument({
                                  document_name: doc.document_name,
                                  description: doc.description || '',
                                  category: doc.category || 'compliance',
                                  role: doc.role as 'company' | 'ngo' | 'foundation',
                                  step_number: doc.step_number || 1,
                                  display_order: doc.display_order || doc.step_number || 1,
                                  action_type: doc.action_type || 'upload',
                                  responsibility: doc.responsibility || '',
                                  can_company_upload: doc.can_company_upload || false,
                                  can_ngo_upload: doc.can_ngo_upload || false,
                                  visible_to_company: doc.visible_to_company || false,
                                  visible_to_ngo: doc.visible_to_ngo || false,
                                  due_date: doc.due_date || ''
                                });
                                setShowAddDocumentModal(true);
                              }}
                              style={{
                                padding: '0.36rem 0.85rem',
                                borderRadius: '7px',
                                border: '1px solid #cbd5e1',
                                background: '#fff',
                                color: '#0f766e',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                cursor: 'pointer'
                              }}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDocument(doc.id)}
                              style={{
                                padding: '0.36rem 0.85rem',
                                borderRadius: '7px',
                                border: '1px solid #fecaca',
                                background: '#fef2f2',
                                color: '#dc2626',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                cursor: 'pointer'
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  });
                })()}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Add / Edit CSR Client Modal */}
      {showClientModal && (
        <div className="modal-overlay" onClick={() => setShowClientModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '620px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ marginBottom: '1.25rem', paddingBottom: '0.9rem', borderBottom: '2px solid var(--border-light)' }}>
              <h2 style={{ fontSize: '1.45rem', fontWeight: 700, color: 'var(--text)', margin: 0 }}>
                {editingCompany ? `Edit Client — ${editingCompany.name}` : 'Add New Client'}
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.86rem', margin: '0.25rem 0 0 0' }}>
                {editingCompany
                  ? 'Update details or enable Progress Tracker on this existing CSR client in 1 step.'
                  : 'Create a CSR Only or CSR + Progress Tracker client and optionally assign an unassigned user.'}
              </p>
            </div>

            {clientModalError && (
              <div className="toast toast-error" style={{ marginBottom: '1rem' }}>
                {clientModalError}
              </div>
            )}

            <form onSubmit={handleSaveClient}>
              <div style={{ display: 'grid', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600 }}>Client / Company Name *</label>
                  <input
                    type="text"
                    required
                    value={clientForm.name}
                    onChange={(e) => setClientForm({ ...clientForm, name: e.target.value })}
                    placeholder="e.g., Tata Trusts"
                    style={{ width: '100%', padding: '0.7rem', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.9rem' }}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600 }}>Setup Mode</label>
                    <select
                      value={clientForm.setup_type}
                      onChange={(e) => setClientForm({ ...clientForm, setup_type: e.target.value as 'single' | 'group' })}
                      style={{ width: '100%', padding: '0.7rem', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.88rem', background: '#fff' }}
                    >
                      <option value="single">Single Entity</option>
                      <option value="group">Group of Companies</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600 }}>Modules Enabled</label>
                    <select
                      value={clientForm.enable_gantt ? 'both' : 'csr'}
                      onChange={(e) => setClientForm({ ...clientForm, enable_gantt: e.target.value === 'both' })}
                      style={{ width: '100%', padding: '0.7rem', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.88rem', background: '#fff' }}
                    >
                      <option value="csr">CSR Only</option>
                      <option value="both">CSR + Progress Tracker</option>
                    </select>
                  </div>
                </div>

                {clientForm.enable_gantt && (
                  <div style={{ background: '#f8fafc', padding: '0.9rem', borderRadius: '8px', border: '1px solid var(--border-light)' }}>
                    <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600 }}>
                      Assign Existing Progress Tracker
                    </label>
                    {trackerOptionsForModal.length > 0 ? (
                      <>
                        <select
                          value={clientForm.assign_tracker_id}
                          onChange={(e) => setClientForm({ ...clientForm, assign_tracker_id: e.target.value })}
                          style={{ width: '100%', padding: '0.7rem', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.88rem', background: '#fff' }}
                        >
                          <option value="">-- Select Unassigned Progress Tracker --</option>
                          {trackerOptionsForModal.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                              {t.phase_label ? ` — ${t.phase_label}` : ''}
                              {t.financial_year ? ` (${t.financial_year})` : ''}
                              {editingCompany && t.parent_company_id === editingCompany.id ? ' [Currently Assigned]' : ''}
                            </option>
                          ))}
                        </select>
                        <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', margin: '0.45rem 0 0 0' }}>
                          Shows only standalone Progress Tracker clients not yet assigned to any CSR client.
                        </p>
                      </>
                    ) : (
                      <p style={{ fontSize: '0.82rem', color: editingCompany && (editingCompany.has_gantt_access || editingCompany.app_access === 'both') ? 'var(--text-secondary)' : '#b45309', margin: 0 }}>
                        {editingCompany && (editingCompany.has_gantt_access || editingCompany.app_access === 'both')
                          ? 'This client already uses an integrated Progress Tracker. No other unassigned standalone Progress Tracker clients are available.'
                          : 'No unassigned standalone Progress Tracker clients found. Create the Progress Tracker client from Progress Tracker first, or switch to CSR Only.'}
                      </p>
                    )}
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600 }}>CIN (Optional)</label>
                    <input
                      type="text"
                      value={clientForm.cin}
                      onChange={(e) => setClientForm({ ...clientForm, cin: e.target.value })}
                      placeholder="Optional"
                      style={{ width: '100%', padding: '0.7rem', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.88rem' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600 }}>PAN (Optional)</label>
                    <input
                      type="text"
                      value={clientForm.pan}
                      onChange={(e) => setClientForm({ ...clientForm, pan: e.target.value })}
                      placeholder="Optional"
                      style={{ width: '100%', padding: '0.7rem', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.88rem' }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600 }}>Company Logo (Optional)</label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setClientLogoFile(e.target.files?.[0] || null)}
                    style={{ width: '100%', padding: '0.5rem', border: '1px solid var(--border)', borderRadius: '8px', background: '#fff', fontSize: '0.84rem' }}
                  />
                </div>

                {!editingCompany && (
                  <div style={{ background: '#f8fafc', padding: '0.9rem', borderRadius: '8px', border: '1px solid var(--border)' }}>
                    <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600 }}>
                      Assign Unassigned User (Optional)
                    </label>
                    <select
                      value={clientForm.assign_user_id}
                      onChange={(e) => setClientForm({ ...clientForm, assign_user_id: e.target.value })}
                      style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.86rem', background: '#fff' }}
                    >
                      <option value="">-- Assign later --</option>
                      {unassignedUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.full_name ? `${u.full_name} (${u.email})` : u.email}
                        </option>
                      ))}
                    </select>
                    <small style={{ color: 'var(--text-secondary)', display: 'block', marginTop: '0.35rem' }}>
                      Showing {unassignedUsers.length} user(s) who currently have no client assigned.
                    </small>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                <button type="button" className="btn btn-outline" onClick={() => setShowClientModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingClient}>
                  {savingClient ? 'Saving...' : (editingCompany ? 'Save Changes' : 'Create Client')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Users to Client Modal */}
      {assignTargetCompany && (
        <div className="modal-overlay" onClick={() => setAssignTargetCompany(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '640px', maxHeight: '88vh', overflowY: 'auto' }}>
            <div style={{ marginBottom: '1rem', paddingBottom: '0.85rem', borderBottom: '2px solid var(--border-light)' }}>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--text)', margin: 0 }}>
                Assign Users — {assignTargetCompany.name}
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: '0.25rem 0 0 0' }}>
                Link unassigned users (without any client) or review currently linked users.
              </p>
            </div>

            {/* Currently Assigned */}
            <div style={{ marginBottom: '1.25rem' }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
                Currently Linked Users
              </div>
              {(() => {
                const currentLinked = getCompanyLinkedUsers(assignTargetCompany.id);
                if (currentLinked.length === 0) {
                  return (
                    <div style={{ padding: '0.7rem 0.9rem', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px', fontSize: '0.85rem', color: '#92400e' }}>
                      No user is linked to this client yet.
                    </div>
                  );
                }
                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {currentLinked.map((u) => (
                      <div key={u.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.6rem 0.85rem', background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '8px' }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.9rem', color: '#065f46' }}>{u.full_name || u.email}</div>
                          {u.full_name && <div style={{ fontSize: '0.78rem', color: '#047857' }}>{u.email}</div>}
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          disabled={assigningUserId === u.id}
                          onClick={() => handleUnassignUserFromCompany(u.id, assignTargetCompany.id)}
                          style={{ color: '#dc2626', borderColor: '#fca5a5', background: '#fff' }}
                        >
                          {assigningUserId === u.id ? '...' : 'Unlink'}
                        </button>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>

            {/* Available / Unassigned Users */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                <div style={{ display: 'inline-flex', borderRadius: '8px', border: '1px solid var(--border)', overflow: 'hidden' }}>
                  <button
                    type="button"
                    onClick={() => setAssignModalFilter('unassigned')}
                    style={{
                      border: 'none',
                      padding: '0.4rem 0.75rem',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      background: assignModalFilter === 'unassigned' ? 'var(--primary)' : '#fff',
                      color: assignModalFilter === 'unassigned' ? '#fff' : 'var(--text-secondary)'
                    }}
                  >
                    Unassigned ({unassignedUsers.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAssignModalFilter('all')}
                    style={{
                      border: 'none',
                      borderLeft: '1px solid var(--border)',
                      padding: '0.4rem 0.75rem',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                      background: assignModalFilter === 'all' ? 'var(--primary)' : '#fff',
                      color: assignModalFilter === 'all' ? '#fff' : 'var(--text-secondary)'
                    }}
                  >
                    All Users ({nonStaffUsers.length})
                  </button>
                </div>
                <input
                  type="search"
                  value={assignModalSearch}
                  onChange={(e) => setAssignModalSearch(e.target.value)}
                  placeholder="Search user email/name..."
                  style={{ flex: '1 1 180px', padding: '0.45rem 0.75rem', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.84rem' }}
                />
              </div>

              <div style={{ maxHeight: '260px', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: '8px', background: '#f8fafc', padding: '0.5rem' }}>
                {(() => {
                  const pool = assignModalFilter === 'unassigned' ? unassignedUsers : nonStaffUsers;
                  const sq = assignModalSearch.trim().toLowerCase();
                  const items = pool.filter((u) => {
                    if (getUserAssignedCompanyId(u) === assignTargetCompany.id) return false;
                    if (!sq) return true;
                    return String(u.full_name || '').toLowerCase().includes(sq) || String(u.email || '').toLowerCase().includes(sq);
                  });

                  if (items.length === 0) {
                    return (
                      <div style={{ padding: '1.25rem', textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                        {assignModalFilter === 'unassigned'
                          ? 'No unassigned users available.'
                          : 'No matching users found.'}
                      </div>
                    );
                  }

                  return items.map((u) => {
                    const existingCid = getUserAssignedCompanyId(u);
                    const existingComp = existingCid ? companies.find((c) => c.id === existingCid) : null;
                    const busy = assigningUserId === u.id;
                    return (
                      <div
                        key={u.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '0.75rem',
                          padding: '0.6rem 0.75rem',
                          background: '#fff',
                          borderRadius: '6px',
                          border: '1px solid var(--border-light)',
                          marginBottom: '0.4rem'
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text)' }}>{u.full_name || u.email}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                            {u.email} {existingComp ? `• Currently: ${existingComp.name}` : '• Unassigned'}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          disabled={busy}
                          onClick={() => handleAssignUserToCompany(u.id, assignTargetCompany.id)}
                        >
                          {busy ? '...' : (existingCid ? 'Reassign' : 'Assign')}
                        </button>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
              <button type="button" className="btn btn-outline" onClick={() => setAssignTargetCompany(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create New User Modal */}
      {showCreateUserModal && (
        <div className="modal-overlay" onClick={() => setShowCreateUserModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '480px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ marginBottom: '1.15rem', paddingBottom: '0.85rem', borderBottom: '2px solid var(--border-light)' }}>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--text)', margin: 0 }}>
                Create a New User
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem', margin: '0.25rem 0 0 0' }}>
                Create login credentials directly and share the email &amp; password with the user.
              </p>
            </div>

            {createUserError && (
              <div className="toast toast-error" style={{ marginBottom: '1rem' }}>
                {createUserError}
              </div>
            )}

            {createdUserCreds ? (
              <div>
                <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '10px', padding: '1rem', marginBottom: '1rem' }}>
                  <div style={{ fontWeight: 700, color: '#065f46', marginBottom: '0.5rem' }}>
                    User Created Successfully!
                  </div>
                  <div style={{ fontSize: '0.88rem', color: '#047857', lineHeight: 1.6 }}>
                    <div><strong>Email:</strong> {createdUserCreds.email}</div>
                    <div><strong>Password:</strong> {createdUserCreds.password}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      const text = `Login URL: ${window.location.origin}/login\nEmail: ${createdUserCreds.email}\nPassword: ${createdUserCreds.password}`;
                      navigator.clipboard?.writeText(text);
                      setCopiedCreds(true);
                    }}
                  >
                    {copiedCreds ? 'Copied!' : 'Copy Email & Password'}
                  </button>
                  <button type="button" className="btn btn-outline" onClick={() => setShowCreateUserModal(false)}>
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateUser}>
                <div style={{ display: 'grid', gap: '0.95rem' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.35rem', fontWeight: 600 }}>Email address *</label>
                    <input
                      type="email"
                      required
                      value={createUserForm.email}
                      onChange={(e) => setCreateUserForm({ ...createUserForm, email: e.target.value })}
                      placeholder="user@example.com"
                      style={{ width: '100%', padding: '0.68rem', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.9rem' }}
                    />
                  </div>

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                      <label style={{ fontWeight: 600, margin: 0 }}>User Password *</label>
                      <button
                        type="button"
                        onClick={generateStrongPassword}
                        style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', padding: 0 }}
                      >
                        Generate Password
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      minLength={10}
                      value={createUserForm.password}
                      onChange={(e) => setCreateUserForm({ ...createUserForm, password: e.target.value })}
                      placeholder="Min 10 chars (uppercase, lowercase, number/symbol)"
                      style={{ width: '100%', padding: '0.68rem', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.9rem' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', marginBottom: '0.35rem', fontWeight: 600 }}>Full Name (Optional)</label>
                    <input
                      type="text"
                      value={createUserForm.fullName}
                      onChange={(e) => setCreateUserForm({ ...createUserForm, fullName: e.target.value })}
                      placeholder="e.g., Rahul Sharma"
                      style={{ width: '100%', padding: '0.68rem', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.9rem' }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', marginBottom: '0.35rem', fontWeight: 600 }}>Assign to Client (Optional)</label>
                    <select
                      value={createUserForm.companyId}
                      onChange={(e) => setCreateUserForm({ ...createUserForm, companyId: e.target.value })}
                      style={{ width: '100%', padding: '0.68rem', border: '1px solid var(--border)', borderRadius: '8px', fontSize: '0.88rem', background: '#fff' }}
                    >
                      <option value="">-- Leave Unassigned for Now --</option>
                      {companies.map((comp) => (
                        <option key={comp.id} value={comp.id}>{comp.name}</option>
                      ))}
                    </select>
                  </div>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.88rem', fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={createUserForm.autoConfirm}
                      onChange={(e) => setCreateUserForm({ ...createUserForm, autoConfirm: e.target.checked })}
                      style={{ width: '16px', height: '16px', accentColor: 'var(--primary)' }}
                    />
                    Auto confirm user?
                  </label>
                  <p style={{ margin: '-0.35rem 0 0 0', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                    A confirmation email will not be sent when creating a user via this form.
                  </p>
                </div>

                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1.35rem' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setShowCreateUserModal(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={creatingUser}>
                    {creatingUser ? 'Creating...' : 'Create User'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Add/Edit Document Modal */}
      {showAddDocumentModal && (
        <div className="modal-overlay" onClick={() => {
          setShowAddDocumentModal(false);
          setEditingDocument(null);
        }}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '700px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{
              marginBottom: '1.5rem',
              paddingBottom: '1rem',
              borderBottom: '2px solid var(--border-light)'
            }}>
              <h2 style={{
                fontSize: '1.5rem',
                fontWeight: 700,
                color: 'var(--text)',
                margin: 0,
                marginBottom: '0.25rem'
              }}>
                {editingDocument ? 'Edit Document' : 'Add New Document'}
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', margin: 0 }}>
                {editingDocument ? 'Update document details' : 'Create a new compliance document template'}
              </p>
            </div>
            <form onSubmit={handleSaveDocument}>
              <div style={{ display: 'grid', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>
                    Document Name *
                  </label>
                  <input
                    type="text"
                    value={newDocument.document_name}
                    onChange={(e) => setNewDocument({ ...newDocument, document_name: e.target.value })}
                    required
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '0.875rem'
                    }}
                    placeholder="e.g., Registration Certificate"
                  />
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>
                    Description
                  </label>
                  <textarea
                    value={newDocument.description}
                    onChange={(e) => setNewDocument({ ...newDocument, description: e.target.value })}
                    rows={3}
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      border: '1px solid var(--border)',
                      borderRadius: 'var(--radius-md)',
                      fontSize: '0.875rem',
                      resize: 'vertical'
                    }}
                    placeholder="Describe what this document is for..."
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>
                      Category *
                    </label>
                    <select
                      value={newDocument.category}
                      onChange={(e) => setNewDocument({ ...newDocument, category: e.target.value })}
                      required
                      style={{
                        width: '100%',
                        padding: '0.75rem',
                        border: '1px solid var(--border)',
                        borderRadius: 'var(--radius-md)',
                        fontSize: '0.875rem'
                      }}
                    >
                      <option value="compliance">Compliance</option>
                      <option value="legal">Legal</option>
                      <option value="financial">Financial</option>
                      <option value="other">Other</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>
                      Role *
                    </label>
                    <select
                      value={newDocument.role}
                      onChange={(e) => setNewDocument({ ...newDocument, role: e.target.value as 'company' | 'ngo' | 'foundation' })}
                      required
                      style={{
                        width: '100%',
                        padding: '0.75rem',
                        border: '1px solid var(--border)',
                        borderRadius: 'var(--radius-md)',
                        fontSize: '0.875rem'
                      }}
                    >
                      <option value="company">Company</option>
                      <option value="ngo">NGO</option>
                      <option value="foundation">Foundation</option>
                    </select>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>
                      Display Order *
                    </label>
                    <input
                      type="number"
                      value={newDocument.display_order}
                      onChange={(e) => setNewDocument({ ...newDocument, display_order: parseInt(e.target.value) || 1 })}
                      required
                      min={1}
                      style={{
                        width: '100%',
                        padding: '0.75rem',
                        border: '1px solid var(--border)',
                        borderRadius: 'var(--radius-md)',
                        fontSize: '0.875rem'
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>
                      Due Date
                    </label>
                    <input
                      type="date"
                      value={newDocument.due_date || ''}
                      onChange={(e) => setNewDocument({ ...newDocument, due_date: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '0.75rem',
                        border: '1px solid var(--border)',
                        borderRadius: 'var(--radius-md)',
                        fontSize: '0.875rem'
                      }}
                    />
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setShowAddDocumentModal(false);
                    setEditingDocument(null);
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                >
                  {editingDocument ? 'Update Document' : 'Create Document'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;

