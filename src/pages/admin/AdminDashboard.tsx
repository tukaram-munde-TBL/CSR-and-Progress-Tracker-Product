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
  address?: any;
  csr_contact?: any;
  logo_url?: string;
  subscription_status?: string;
  has_csr_access?: boolean;
  has_gantt_access?: boolean;
  app_access?: string;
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
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [subscriptionPlans, setSubscriptionPlans] = useState<SubscriptionPlan[]>([]);
  const [docRepo, setDocRepo] = useState<DocRepo[]>([]);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [companyUsers, setCompanyUsers] = useState<any[]>([]);
  const [logoErrors, setLogoErrors] = useState<Record<string, boolean>>({});
  const [signedLogoUrls, setSignedLogoUrls] = useState<Record<string, string>>({});
  const [guidelineUploading, setGuidelineUploading] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'companies' | 'documents'>('companies');
  const [clientSearch, setClientSearch] = useState('');
  const [showAddDocumentModal, setShowAddDocumentModal] = useState(false);
  const [editingDocument, setEditingDocument] = useState<DocRepo | null>(null);
  const [docFilter, setDocFilter] = useState<'all' | 'company' | 'ngo' | 'foundation'>('all');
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
        .in('app_access', ['csr', 'both'])
        .order('name', { ascending: true });
        
      if (compError) console.error("Error fetching companies:", compError);
        
      setCompanies(companiesData || []);

      // Fetch signed urls for logos
      if (companiesData) {
        const urls: Record<string, string> = {};
        for (const company of companiesData) {
          if (company.logo_url) {
            let path = company.logo_url;
            if (path.includes('/object/public/company-documents/')) {
              path = path.split('/object/public/company-documents/')[1].split('?')[0];
            } else if (path.includes('/company-documents/')) {
              path = path.split('/company-documents/')[1].split('?')[0];
            } else if (path.startsWith('company-documents/')) {
              path = path.replace('company-documents/', '');
            } else {
              // Not a company-documents URL, skip signing
              continue;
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
          }
        }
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

      // Fetch company_users to map profiles to companies
      const { data: compUsersData } = await supabase
        .from('company_users')
        .select('*');
      setCompanyUsers(compUsersData || []);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch data');
    } finally {
      setLoading(false);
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
            <p style={{ color: 'var(--text-secondary)', margin: '0.5rem 0 1rem 0', fontSize: '0.9rem' }}>Click any client card below to open their CSR workspace.</p>
            <div style={{ maxWidth: '380px', margin: '0 auto' }}>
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
          </div>

          <div className="admin-clients-grid">
            {(() => {
              const q = clientSearch.trim().toLowerCase();
              const visibleCompanies = companies.filter((c) => {
                if (!q) return true;
                const link = companyUsers.find((cu: any) => cu.company_id === c.id);
                const prof = link ? usersList.find((u: any) => u.id === link.user_id) : null;
                const emailStr = String(prof?.email || '').toLowerCase();
                return c.name.toLowerCase().includes(q) || emailStr.includes(q);
              });

              if (visibleCompanies.length === 0) {
                return (
                  <div className="card" style={{ gridColumn: '1 / -1', padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                    No clients matched "{clientSearch}". Clear the search box to see all clients.
                  </div>
                );
              }

              return visibleCompanies.map(c => {
                const accessLabel = c.app_access === 'both' || (c.has_csr_access && c.has_gantt_access)
                  ? 'CSR + Tracker'
                  : (c.has_gantt_access && !c.has_csr_access ? 'Tracker Only' : 'CSR Only');
                const link = companyUsers.find((cu: any) => cu.company_id === c.id);
                const userProf = link ? usersList.find((u: any) => u.id === link.user_id) : null;
                return (
              <div 
                key={c.id}
                className="card"
                onClick={() => {
                    localStorage.setItem('admin_impersonated_company_id', c.id);
                    window.location.href = '/client/company/dashboard';
                }}
                style={{ 
                    padding: '2rem', 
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
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.4rem', marginBottom: '0.6rem' }}>
                  {userProf?.email || 'No linked email'}
                </p>
                <span style={{
                  display: 'inline-block',
                  padding: '0.2rem 0.6rem',
                  borderRadius: '9999px',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  backgroundColor: accessLabel === 'CSR + Tracker' ? '#ecfdf5' : '#f1f5f9',
                  color: accessLabel === 'CSR + Tracker' ? '#15803d' : '#475569',
                  border: '1px solid #e2e8f0'
                }}>
                  {accessLabel}
                </span>
              </div>
                );
              });
            })()}
          </div>


        </section>
      )}



      {/* Documents Tab */}
      {activeTab === 'documents' && (
        <section>
          <div className="admin-docs-header">
            <h2 style={{ fontSize: '1.35rem', fontWeight: 600, margin: 0 }}>Compliance Repository Management</h2>
            <div className="admin-docs-actions">
              <select
                value={docFilter}
                onChange={(e) => setDocFilter(e.target.value as any)}
                style={{
                  padding: '0.5rem 1rem',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  fontSize: '0.875rem',
                  background: 'white',
                  cursor: 'pointer'
                }}
              >
                <option value="all">All Roles</option>
                <option value="company">Company</option>
                <option value="ngo">NGO</option>
                <option value="foundation">Foundation</option>
              </select>
              <button
                className="btn btn-primary"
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
          <div className="table-responsive">
            <table className="table" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th>Document Name</th>
                  <th>Role</th>
                  <th>Step #</th>
                  <th>Due Date</th>
                  <th>Guideline</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {docRepo.filter(doc => docFilter === 'all' || doc.role === docFilter).map(doc => (
                  <tr key={doc.id}>
                    <td style={{ fontWeight: 600 }}>{doc.document_name}</td>
                    <td>
                      <span style={{
                        padding: '0.25rem 0.75rem',
                        borderRadius: '12px',
                        fontSize: '0.75rem',
                        backgroundColor: doc.role === 'company' ? '#3b82f615' : (doc.role === 'foundation' ? '#8b5cf615' : '#10b98115'),
                        color: doc.role === 'company' ? '#3b82f6' : (doc.role === 'foundation' ? '#8b5cf6' : '#10b981'),
                        fontWeight: 600
                      }}>
                        {doc.role?.charAt(0).toUpperCase() + doc.role?.slice(1) || 'N/A'}
                      </span>
                    </td>
                    <td>{doc.display_order || doc.step_number}</td>
                    <td>
                      {doc.due_date ? new Date(doc.due_date).toLocaleDateString() : 'N/A'}
                    </td>
                    <td style={{ minWidth: 170 }}>
                      {doc.guiding_doc_url ? (
                        <div>
                          <button onClick={(e) => handleViewDoc(e, doc.guiding_doc_url!)} style={{ fontSize: '0.875rem', marginBottom: '0.25rem', display: 'block', background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', textDecoration: 'underline', padding: 0 }}>
                            {doc.guiding_doc_filename || 'Download'}
                          </button>
                        </div>
                      ) : null}
                      <input
                        type="file"
                        style={{ display: 'block', marginTop: 6, fontSize: '0.75rem' }}
                        onChange={e => e.target.files && e.target.files[0] && handleGuidelineUpload(doc.id, e.target.files[0])}
                      />
                      {guidelineUploading === doc.id && (<span className="spinner" style={{ marginLeft: 8, verticalAlign: 'middle' }} />)}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          className="btn btn-sm btn-outline"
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
                          style={{ fontSize: '0.75rem' }}
                        >
                          Edit
                        </button>
                        <button
                          className="btn btn-sm"
                          onClick={() => handleDeleteDocument(doc.id)}
                          style={{
                            fontSize: '0.75rem',
                            backgroundColor: '#ef4444',
                            color: 'white',
                            border: 'none'
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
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

