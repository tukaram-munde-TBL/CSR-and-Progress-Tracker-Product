import React, { useEffect, useRef } from 'react';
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

    // Helper to determine the fallback Gantt path
    const getGanttPath = () => {
        const impersonatedCompanyId = localStorage.getItem('admin_impersonated_company_id');
        if (impersonatedCompanyId) {
            return '/gantt/pages/client.html';
        }

        const role = userProfile?.role?.toLowerCase() || '';
        if (role.includes('admin') || role.includes('global') || role.includes('project')) {
            return '/gantt/pages/select-client.html';
        }

        return '/gantt/pages/client.html';
    };

    // Pre-resolve the active Gantt phase in background so clicking Progress Tracker navigates immediately
    const resolvedGanttRef = useRef<{ baseId: string; resolvedId: string } | null>(null);
    const inFlightGanttRef = useRef<Promise<string> | null>(null);

    const resolveActiveGanttClientId = async (targetBaseId: string): Promise<string> => {
        try {
            const { data: currentRow } = await supabase
                .from('companies')
                .select('id, parent_company_id')
                .eq('id', targetBaseId)
                .maybeSingle();

            const rootId = currentRow?.parent_company_id || targetBaseId;
            const { data: familyRows } = await supabase
                .from('companies')
                .select('*')
                .or(`id.eq.${rootId},parent_company_id.eq.${rootId}`);

            const orgHasCsrAccess = (familyRows || []).some(
                (r: any) => String(r.app_access || '').toLowerCase().trim() === 'both' || r.has_csr_access === true
            );

            let ganttPhases = (familyRows || [])
                .filter((c: any) => {
                    const acc = String(c.app_access || '').toLowerCase().trim();
                    return acc === 'gantt' || acc === 'both' || c.has_gantt_access === true;
                })
                .sort((a: any, b: any) => {
                    const ao = Number(a.phase_order) || (a.parent_company_id ? 2 : 1);
                    const bo = Number(b.phase_order) || (b.parent_company_id ? 2 : 1);
                    if (ao !== bo) return ao - bo;
                    return String(a.created_at || '').localeCompare(String(b.created_at || ''));
                });

            if (ganttPhases.length > 1) {
                const { data: gpRows } = await supabase
                    .from('gantt_projects')
                    .select('client_id')
                    .in('client_id', ganttPhases.map((p: any) => p.id));
                const projClientIds = new Set((gpRows || []).map((p: any) => p.client_id));
                const realTrackers = ganttPhases.filter((p: any) => {
                    const isCsrShell = String(p.app_access || '').toLowerCase().trim() === 'both' || p.has_csr_access === true;
                    if (!isCsrShell) return true;
                    return projClientIds.has(p.id);
                });
                if (realTrackers.length > 0) {
                    ganttPhases = realTrackers;
                }
            }

            const storedId = localStorage.getItem('selectedClientId');
            const activeOnes = ganttPhases.filter((p: any) => String(p.phase_status || 'Active').toLowerCase() !== 'completed');
            const preferredPhase = activeOnes.length > 0 ? activeOnes[activeOnes.length - 1] : ganttPhases[ganttPhases.length - 1];
            const finalId = (storedId && ganttPhases.some((p: any) => p.id === storedId))
                ? storedId
                : (preferredPhase?.id || targetBaseId);

            try {
                sessionStorage.setItem(
                    `gantt_phases_cache_${finalId}`,
                    JSON.stringify({ ts: Date.now(), phases: ganttPhases, orgHasCsrAccess })
                );
            } catch {}

            return finalId;
        } catch {
            return targetBaseId;
        }
    };

    useEffect(() => {
        // Pre-seed Gantt Supabase config in sessionStorage so Progress Tracker initializes in 0ms
        try {
            const url = process.env.REACT_APP_SUPABASE_URL;
            const anonKey = process.env.REACT_APP_SUPABASE_ANON_KEY;
            if (url && anonKey) {
                sessionStorage.setItem('gantt_supabase_cfg_v1', JSON.stringify({ url, anonKey }));
            }
        } catch {}

        // Prefetch target Gantt HTML & shared.js while user is on Gateway
        const destPage = getGanttPath();
        const prefetchUrls = [destPage, '/gantt/pages/shared.js?v=5'];
        const addedLinks: HTMLLinkElement[] = [];
        prefetchUrls.forEach((href) => {
            if (!document.querySelector(`link[rel="prefetch"][href="${href}"]`)) {
                const link = document.createElement('link');
                link.rel = 'prefetch';
                link.href = href;
                document.head.appendChild(link);
                addedLinks.push(link);
            }
        });

        // Pre-resolve active Progress Tracker phase ID in background
        const impersonatedCompanyId = localStorage.getItem('admin_impersonated_company_id');
        const targetBaseId = impersonatedCompanyId || userProfile?.company_id;
        if (targetBaseId && (!resolvedGanttRef.current || resolvedGanttRef.current.baseId !== targetBaseId)) {
            const p = resolveActiveGanttClientId(targetBaseId).then((resolvedId) => {
                resolvedGanttRef.current = { baseId: targetBaseId, resolvedId };
                return resolvedId;
            });
            inFlightGanttRef.current = p;
        }

        return () => {
            addedLinks.forEach((l) => l.remove());
        };
    }, [userProfile?.company_id]);

    // Resolve the Active Gantt Phase (e.g. Phase 2) across linked workspaces without losing user's selected sibling phase
    const handleOpenGantt = async (e: React.MouseEvent<HTMLAnchorElement>) => {
        e.preventDefault();
        const impersonatedCompanyId = localStorage.getItem('admin_impersonated_company_id');
        const role = userProfile?.role?.toLowerCase() || '';

        if (!impersonatedCompanyId && (role.includes('admin') || role.includes('global') || role.includes('project'))) {
            window.location.href = '/gantt/pages/select-client.html';
            return;
        }

        const targetBaseId = impersonatedCompanyId || userProfile?.company_id;
        const isImpersonatingAdmin = Boolean(impersonatedCompanyId && (role.includes('admin') || isAdminOrigin));
        const destPage = isImpersonatingAdmin ? '/gantt/pages/admin.html' : '/gantt/pages/client.html';

        if (targetBaseId) {
            let resolvedId = targetBaseId;
            if (resolvedGanttRef.current && resolvedGanttRef.current.baseId === targetBaseId) {
                resolvedId = resolvedGanttRef.current.resolvedId;
            } else if (inFlightGanttRef.current) {
                resolvedId = await inFlightGanttRef.current;
            } else {
                resolvedId = await resolveActiveGanttClientId(targetBaseId);
            }

            if (localStorage.getItem('selectedClientId') !== resolvedId) {
                localStorage.setItem('selectedClientId', resolvedId);
                localStorage.removeItem('selectedClientBgImages');
                localStorage.removeItem('selectedProjectName');
            }
        }
        window.location.href = destPage;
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
            if (!localStorage.getItem('selectedClientId')) {
                localStorage.setItem('selectedClientId', userProfile.company_id);
            }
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
                        radial-gradient(at 15% 15%, rgba(16, 185, 129, 0.07) 0px, transparent 48%),
                        radial-gradient(at 85% 20%, rgba(29, 78, 216, 0.06) 0px, transparent 48%),
                        linear-gradient(180deg, #fafaf9 0%, #f1f5f9 100%);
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
                    padding: 3.25rem 1.5rem 2.75rem;
                    max-width: 1060px;
                    width: 100%;
                    margin: 0 auto;
                    box-sizing: border-box;
                }

                .gw-intro {
                    text-align: center;
                    margin-bottom: 2.5rem;
                    max-width: 640px;
                }

                .gw-system-tag {
                    display: inline-flex;
                    align-items: center;
                    gap: 0.45rem;
                    font-size: 0.74rem;
                    font-weight: 700;
                    text-transform: uppercase;
                    letter-spacing: 0.09em;
                    color: #065f46;
                    background: #ecfdf5;
                    border: 1px solid #a7f3d0;
                    padding: 0.3rem 0.85rem;
                    border-radius: 9999px;
                    margin-bottom: 1rem;
                }

                .gw-title {
                    font-size: 2.25rem;
                    font-weight: 700;
                    color: #0f172a;
                    margin: 0 0 0.55rem 0;
                    letter-spacing: -0.02em;
                    line-height: 1.2;
                }

                .gw-subtitle {
                    font-size: 1rem;
                    color: #475569;
                    margin: 0;
                    line-height: 1.55;
                }

                /* Cards Grid */
                .gw-grid {
                    display: grid;
                    grid-template-columns: repeat(2, minmax(0, 1fr));
                    gap: 2rem;
                    width: 100%;
                }

                .gw-card {
                    background: #ffffff;
                    border-radius: 16px;
                    padding: 2rem;
                    text-decoration: none;
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;
                    cursor: pointer;
                    position: relative;
                    overflow: hidden;
                    border: 1px solid #e2e8f0;
                    box-shadow: 0 4px 16px -4px rgba(15, 23, 42, 0.06), 0 1px 3px 0 rgba(15, 23, 42, 0.03);
                    transition: transform 0.22s cubic-bezier(0.16, 1, 0.3, 1), 
                                box-shadow 0.22s cubic-bezier(0.16, 1, 0.3, 1),
                                border-color 0.2s ease;
                    min-height: 295px;
                    box-sizing: border-box;
                }

                .gw-card::before {
                    content: '';
                    position: absolute;
                    top: 0;
                    left: 0;
                    right: 0;
                    height: 4px;
                }

                .gw-card-csr::before {
                    background: linear-gradient(90deg, #059669 0%, #10b981 100%);
                }

                .gw-card-gantt::before {
                    background: linear-gradient(90deg, #1e3a8a 0%, #2563eb 100%);
                }

                .gw-card:hover {
                    transform: translateY(-4px);
                    box-shadow: 0 16px 30px -8px rgba(15, 23, 42, 0.11), 0 6px 12px -4px rgba(15, 23, 42, 0.04);
                }

                .gw-card-csr:hover {
                    border-color: #10b981;
                }

                .gw-card-gantt:hover {
                    border-color: #2563eb;
                }

                .gw-card-top {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    margin-bottom: 1.35rem;
                }

                .gw-card-icon-wrap {
                    width: 48px;
                    height: 48px;
                    border-radius: 12px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    transition: transform 0.2s ease;
                }

                .gw-card:hover .gw-card-icon-wrap {
                    transform: scale(1.05);
                }

                .gw-card-csr .gw-card-icon-wrap {
                    background: #ecfdf5;
                    color: #059669;
                    border: 1px solid #a7f3d0;
                }

                .gw-card-gantt .gw-card-icon-wrap {
                    background: #eff6ff;
                    color: #1d4ed8;
                    border: 1px solid #bfdbfe;
                }

                .gw-badge {
                    font-size: 0.72rem;
                    font-weight: 700;
                    padding: 0.28rem 0.65rem;
                    border-radius: 9999px;
                    text-transform: uppercase;
                    letter-spacing: 0.05em;
                }

                .gw-badge-csr {
                    background: #ecfdf5;
                    color: #047857;
                    border: 1px solid #a7f3d0;
                }

                .gw-badge-gantt {
                    background: #eff6ff;
                    color: #1e40af;
                    border: 1px solid #bfdbfe;
                }

                .gw-card-middle {
                    margin-bottom: 1.35rem;
                }

                .gw-card-heading {
                    font-size: 1.4rem;
                    font-weight: 700;
                    color: #0f172a;
                    margin: 0 0 0.55rem 0;
                    letter-spacing: -0.015em;
                }

                .gw-card-caption {
                    font-size: 0.92rem;
                    color: #475569;
                    line-height: 1.55;
                    margin: 0 0 1.1rem 0;
                }

                .gw-feature-list {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 0.45rem;
                }

                .gw-feature-pill {
                    font-size: 0.74rem;
                    font-weight: 600;
                    color: #334155;
                    background: #f8fafc;
                    border: 1px solid #e2e8f0;
                    border-radius: 6px;
                    padding: 0.26rem 0.58rem;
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
                        <div className="gw-system-tag">Unified Enterprise Suite</div>
                        <h1 className="gw-title">Select Your Workspace</h1>
                        <p className="gw-subtitle">Seamlessly move between CSR governance and live project execution from one hub.</p>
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
                                        Manage CSR mandates, NGO partners, compliance documents, fund tranches, and statutory impact reports.
                                    </p>
                                    <div className="gw-feature-list">
                                        <span className="gw-feature-pill">Mandates &amp; Budgets</span>
                                        <span className="gw-feature-pill">Compliance Vault</span>
                                        <span className="gw-feature-pill">NGO &amp; Impact</span>
                                    </div>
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
                            onClick={handleOpenGantt}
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
                                        Track Gantt project timelines, phase milestones, time logs, expenses, MOM action items, and regional maps.
                                    </p>
                                    <div className="gw-feature-list">
                                        <span className="gw-feature-pill">Gantt Timelines</span>
                                        <span className="gw-feature-pill">Time &amp; Expenses</span>
                                        <span className="gw-feature-pill">MOM &amp; Map</span>
                                    </div>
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
