import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
// @ts-ignore
import logoImage from '../../tbl_logo.png';

const Gateway: React.FC = () => {
    const { userRole, userProfile } = useAuth();
    const navigate = useNavigate();

    const isAdminOrigin = userProfile?.original_role === 'admin' || userProfile?.original_role === 'super_admin';
    const isSingleAppClient = Boolean(
        userProfile &&
        userRole === 'client' &&
        !isAdminOrigin &&
        userProfile.company_id &&
        ((userProfile.has_gantt_access && !userProfile.has_csr_access) ||
         (userProfile.has_csr_access && !userProfile.has_gantt_access))
    );

    // Helper to determine the correct Gantt path
    const getGanttPath = () => {
        const impersonatedCompanyId = localStorage.getItem('admin_impersonated_company_id');
        
        // If an admin is impersonating, sync the ID to Gantt and send directly to client dashboard
        if (impersonatedCompanyId) {
            localStorage.setItem('selectedClientId', impersonatedCompanyId);
            return '/gantt/pages/client.html';
        }

        const role = userProfile?.role?.toLowerCase() || '';
        if (role.includes('admin') || role.includes('global') || role.includes('project')) {
            return '/gantt/pages/select-client.html';
        }

        // For regular company users, ensure the ID is synced
        if (userProfile?.company_id) {
            localStorage.setItem('selectedClientId', userProfile.company_id);
        }
        return '/gantt/pages/client.html';
    };

    useEffect(() => {
        // Clear any old impersonation state when visiting the Gateway so users start fresh
        const isFromSwitcher = new URLSearchParams(window.location.search).get('switch') === '1';
        if (!isFromSwitcher) {
            localStorage.removeItem('admin_impersonated_company_id');
        }
    }, []);

    useEffect(() => {
        if (!isSingleAppClient || !userProfile) return;
        if (userProfile.has_gantt_access && !userProfile.has_csr_access) {
            localStorage.setItem('selectedClientId', userProfile.company_id);
            window.location.replace('/gantt/pages/client.html');
        } else if (userProfile.has_csr_access && !userProfile.has_gantt_access) {
            navigate('/client/company/dashboard', { replace: true });
        }
    }, [isSingleAppClient, userProfile, navigate]);

    if (!userProfile || isSingleAppClient) return null;

    const handleSignOut = async () => {
        if (localStorage.getItem('demo_mode') === 'true') {
            localStorage.removeItem('demo_mode');
            window.location.href = '/login';
            return;
        }
        try {
            await supabase.auth.signOut();
        } catch (error) {
            console.error('Error signing out:', error);
        }
        window.location.href = '/login';
    };

    return (
        <>
            <style>{`
                .gw-page {
                    min-height: 100vh;
                    background-color: #f8fafc;
                    background-image: 
                        radial-gradient(at 0% 0%, rgba(33, 150, 83, 0.04) 0px, transparent 50%),
                        radial-gradient(at 100% 100%, rgba(30, 64, 175, 0.04) 0px, transparent 50%),
                        linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%);
                    display: flex;
                    flex-direction: column;
                    font-family: 'Philosopher', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
                    color: #0f172a;
                    -webkit-font-smoothing: antialiased;
                }

                /* Enterprise Top Navigation Bar */
                .gw-header {
                    background: #ffffff;
                    border-bottom: 1px solid #e2e8f0;
                    height: 70px;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding: 0 3rem;
                    position: sticky;
                    top: 0;
                    z-index: 50;
                    box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.03);
                }

                .gw-header-left {
                    display: flex;
                    align-items: center;
                    gap: 1.5rem;
                }

                .gw-brand-link {
                    display: inline-flex;
                    align-items: center;
                    text-decoration: none;
                }

                .gw-brand-link img {
                    height: 42px;
                    max-height: 42px;
                    width: auto;
                    object-fit: contain;
                    display: block;
                }

                .gw-header-right {
                    display: flex;
                    align-items: center;
                    gap: 1.25rem;
                }

                .gw-user-chip {
                    display: flex;
                    align-items: center;
                    gap: 0.6rem;
                    padding: 0.4rem 0.85rem;
                    background: #f8fafc;
                    border: 1px solid #e2e8f0;
                    border-radius: 9999px;
                    font-size: 0.82rem;
                    color: #475569;
                }

                .gw-user-dot {
                    width: 7px;
                    height: 7px;
                    border-radius: 50%;
                    background: #10b981;
                }

                .gw-signout-btn {
                    display: inline-flex;
                    align-items: center;
                    gap: 0.45rem;
                    padding: 0.48rem 0.95rem;
                    background: #ffffff;
                    border: 1px solid #cbd5e1;
                    border-radius: 6px;
                    color: #334155;
                    font-size: 0.82rem;
                    font-weight: 500;
                    cursor: pointer;
                    transition: all 0.15s ease;
                }

                .gw-signout-btn:hover {
                    background: #f8fafc;
                    border-color: #94a3b8;
                    color: #0f172a;
                }

                /* Central Content */
                .gw-body {
                    flex: 1;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                    padding: 4rem 1.5rem 3rem;
                    max-width: 980px;
                    width: 100%;
                    margin: 0 auto;
                    box-sizing: border-box;
                }

                .gw-intro {
                    text-align: center;
                    margin-bottom: 2.75rem;
                    max-width: 580px;
                }

                .gw-system-tag {
                    display: inline-flex;
                    align-items: center;
                    gap: 0.4rem;
                    font-size: 0.72rem;
                    font-weight: 700;
                    text-transform: uppercase;
                    letter-spacing: 0.08em;
                    color: #475569;
                    background: #f1f5f9;
                    border: 1px solid #e2e8f0;
                    padding: 0.25rem 0.65rem;
                    border-radius: 4px;
                    margin-bottom: 1rem;
                }

                .gw-title {
                    font-size: 2rem;
                    font-weight: 700;
                    color: #0f172a;
                    margin: 0 0 0.5rem 0;
                    letter-spacing: -0.025em;
                    line-height: 1.25;
                }

                .gw-subtitle {
                    font-size: 0.95rem;
                    color: #64748b;
                    margin: 0;
                    line-height: 1.5;
                }

                /* Cards Grid */
                .gw-grid {
                    display: grid;
                    grid-template-columns: repeat(2, 1fr);
                    gap: 1.75rem;
                    width: 100%;
                }

                .gw-card {
                    background: #ffffff;
                    border-radius: 12px;
                    padding: 2rem;
                    text-decoration: none;
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;
                    cursor: pointer;
                    position: relative;
                    border: 1px solid #e2e8f0;
                    box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.04), 0 1px 2px -1px rgba(0, 0, 0, 0.02);
                    transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), 
                                box-shadow 0.2s cubic-bezier(0.16, 1, 0.3, 1),
                                border-color 0.2s ease;
                    min-height: 250px;
                    box-sizing: border-box;
                }

                .gw-card:hover {
                    transform: translateY(-3px);
                    box-shadow: 0 12px 24px -6px rgba(15, 23, 42, 0.08), 0 4px 8px -2px rgba(15, 23, 42, 0.03);
                }

                .gw-card-csr:hover {
                    border-color: #219653;
                }

                .gw-card-gantt:hover {
                    border-color: #1e40af;
                }

                .gw-card-top {
                    display: flex;
                    align-items: flex-start;
                    justify-content: space-between;
                    margin-bottom: 1.25rem;
                }

                .gw-card-icon-wrap {
                    width: 44px;
                    height: 44px;
                    border-radius: 10px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    transition: background-color 0.2s ease;
                }

                .gw-card-csr .gw-card-icon-wrap {
                    background: #ecfdf5;
                    color: #15803d;
                    border: 1px solid #bbf7d0;
                }

                .gw-card-gantt .gw-card-icon-wrap {
                    background: #eff6ff;
                    color: #1d4ed8;
                    border: 1px solid #bfdbfe;
                }

                .gw-badge {
                    font-size: 0.72rem;
                    font-weight: 600;
                    padding: 0.2rem 0.55rem;
                    border-radius: 4px;
                    text-transform: uppercase;
                    letter-spacing: 0.04em;
                }

                .gw-badge-csr {
                    background: #f0fdf4;
                    color: #166534;
                    border: 1px solid #dcfce7;
                }

                .gw-badge-gantt {
                    background: #f0fdfa;
                    color: #0f766e;
                    border: 1px solid #ccfbf1;
                }

                .gw-card-middle {
                    margin-bottom: 1.75rem;
                }

                .gw-card-heading {
                    font-size: 1.25rem;
                    font-weight: 700;
                    color: #0f172a;
                    margin: 0 0 0.5rem 0;
                    letter-spacing: -0.015em;
                }

                .gw-card-caption {
                    font-size: 0.875rem;
                    color: #64748b;
                    line-height: 1.5;
                    margin: 0;
                }

                .gw-card-action {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding-top: 1rem;
                    border-top: 1px solid #f1f5f9;
                    font-size: 0.875rem;
                    font-weight: 600;
                }

                .gw-card-csr .gw-card-action {
                    color: #15803d;
                }

                .gw-card-gantt .gw-card-action {
                    color: #1d4ed8;
                }

                .gw-action-arrow {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    width: 28px;
                    height: 28px;
                    border-radius: 6px;
                    background: #f8fafc;
                    border: 1px solid #e2e8f0;
                    transition: transform 0.2s ease, background 0.2s ease, color 0.2s ease;
                }

                .gw-card:hover .gw-action-arrow {
                    transform: translateX(4px);
                }

                .gw-card-csr:hover .gw-action-arrow {
                    background: #15803d;
                    border-color: #15803d;
                    color: #ffffff;
                }

                .gw-card-gantt:hover .gw-action-arrow {
                    background: #1d4ed8;
                    border-color: #1d4ed8;
                    color: #ffffff;
                }

                .gw-footer {
                    padding: 1.5rem;
                    text-align: center;
                    color: #94a3b8;
                    font-size: 0.8rem;
                }

                @media (max-width: 768px) {
                    .gw-header { padding: 0 1.25rem; }
                    .gw-grid { grid-template-columns: 1fr; gap: 1.25rem; }
                    .gw-title { font-size: 1.65rem; }
                    .gw-body { padding: 2.5rem 1rem; }
                    .gw-user-chip { display: none; }
                }
            `}</style>

            <div className="gw-page">
                {/* Clean, Corporate Top Navigation */}
                <header className="gw-header">
                    <div className="gw-header-left">
                        <a href="https://www.tblservices.in/" target="_blank" rel="noopener noreferrer" className="gw-brand-link">
                            <img src={logoImage} alt="TBL Impact Anchor" />
                        </a>
                    </div>
                    
                    <div className="gw-header-right">
                        <div className="gw-user-chip">
                            <span className="gw-user-dot"></span>
                            <span>{userProfile?.email || 'Authenticated User'}</span>
                        </div>
                        <button onClick={handleSignOut} className="gw-signout-btn">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                                <polyline points="16 17 21 12 16 7"></polyline>
                                <line x1="21" y1="12" x2="9" y2="12"></line>
                            </svg>
                            Sign Out
                        </button>
                    </div>
                </header>

                {/* Central Platform Selection */}
                <main className="gw-body">
                    <div className="gw-intro">
                        <div className="gw-system-tag">Workspace Hub</div>
                        <h1 className="gw-title">Where would you like to go?</h1>
                        <p className="gw-subtitle">Pick a workspace below — you can switch between them anytime from the top bar.</p>
                    </div>

                    <div className="gw-grid">
                        {/* CSR Platform Card */}
                        <a 
                            href={
                                userProfile?.role?.toLowerCase().includes('ngo')
                                    ? '/ngo/ngo/dashboard'
                                    : (userProfile?.role?.toLowerCase().includes('admin') && !localStorage.getItem('admin_impersonated_company_id'))
                                        ? '/admin/dashboard'
                                        : '/client/company/dashboard'
                            }
                            onClick={(e) => {
                                e.preventDefault();
                                const role = userProfile?.role?.toLowerCase() || '';
                                if (role.includes('ngo')) {
                                    navigate('/ngo/ngo/dashboard');
                                    return;
                                }
                                const isImpersonating = !!localStorage.getItem('admin_impersonated_company_id');
                                navigate((role.includes('admin') && !isImpersonating) ? '/admin/dashboard' : '/client/company/dashboard');
                            }}
                            className="gw-card gw-card-csr"
                        >
                            <div>
                                <div className="gw-card-top">
                                    <div className="gw-card-icon-wrap">
                                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                                        </svg>
                                    </div>
                                    <span className="gw-badge gw-badge-csr">Budgets &amp; Compliance</span>
                                </div>
                                <div className="gw-card-middle">
                                    <h2 className="gw-card-heading">CSR Platform</h2>
                                    <p className="gw-card-caption">
                                        Manage CSR budgets, NGO partners, compliance documents, fund requests, and impact reports.
                                    </p>
                                </div>
                            </div>

                            <div className="gw-card-action">
                                <span>Open CSR Platform</span>
                                <span className="gw-action-arrow">
                                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                        <line x1="5" y1="12" x2="19" y2="12"></line>
                                        <polyline points="12 5 19 12 12 19"></polyline>
                                    </svg>
                                </span>
                            </div>
                        </a>

                        {/* Progress Tracker Card */}
                        <a 
                            href={getGanttPath()}
                            className="gw-card gw-card-gantt"
                        >
                            <div>
                                <div className="gw-card-top">
                                    <div className="gw-card-icon-wrap">
                                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <line x1="18" y1="20" x2="18" y2="10"></line>
                                            <line x1="12" y1="20" x2="12" y2="4"></line>
                                            <line x1="6" y1="20" x2="6" y2="14"></line>
                                        </svg>
                                    </div>
                                    <span className="gw-badge gw-badge-gantt">Timelines &amp; Tasks</span>
                                </div>
                                <div className="gw-card-middle">
                                    <h2 className="gw-card-heading">Progress Tracker</h2>
                                    <p className="gw-card-caption">
                                        View Gantt project timelines, phase progress, meeting action items (MOM), and regional maps.
                                    </p>
                                </div>
                            </div>

                            <div className="gw-card-action">
                                <span>Open Progress Tracker</span>
                                <span className="gw-action-arrow">
                                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                        <line x1="5" y1="12" x2="19" y2="12"></line>
                                        <polyline points="12 5 19 12 12 19"></polyline>
                                    </svg>
                                </span>
                            </div>
                        </a>
                    </div>
                </main>

                {/* Footer */}
                <footer className="gw-footer">
                    TBL Impact Anchor © {new Date().getFullYear()} • Enterprise Module Gateway
                </footer>
            </div>
        </>
    );
};

export default Gateway;
