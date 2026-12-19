// ============================================================
// SHARED.JS — Supabase Client + Auth Utilities
// SECURITY: Credentials are fetched from /api/config (Vercel
// env vars) — never hardcoded in source code.
// ============================================================

// --- XSS ESCAPE HELPER ---
// Entity-encodes untrusted text so it is safe in both HTML bodies and quoted attributes.
window.esc = (str) => {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
};

window.sanitizeHtml = (str) => {
    if (str === null || str === undefined) return '';
    if (typeof DOMPurify !== 'undefined') {
        return DOMPurify.sanitize(String(str));
    }
    return window.esc(str);
};

// --- SUPABASE CLIENT INIT (async — credentials from server) ---
// All code that needs supabaseClient must await window.supabaseClientReady.
let _resolveSupabaseReady;
window.supabaseClientReady = new Promise(resolve => {
    _resolveSupabaseReady = resolve;
});

(async function initSupabase() {
    let cfg = null;
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

    // Step 0: Instant sessionStorage cache hit (pre-seeded by Gateway or previous Gantt page)
    try {
        const cached = sessionStorage.getItem('gantt_supabase_cfg_v1');
        if (cached) {
            const parsed = JSON.parse(cached);
            if (parsed && parsed.url && parsed.anonKey) cfg = parsed;
        }
    } catch (e) {}

    // Step 1: Localhost fallback — load config.local.json first if on local
    if (!cfg && isLocal) {
        try {
            const res = await fetch('./config.local.json');
            if (res.ok) cfg = await res.json();
        } catch (e) { /* not found */ }
    }

    // Step 2: Try Vercel serverless endpoint (production) if no local config or not on local
    if (!cfg && !isLocal) {
        try {
            const res = await fetch('/api/config');
            if (res.ok) cfg = await res.json();
        } catch (e) { /* not on Vercel */ }
    }

    if (cfg && cfg.url && cfg.anonKey) {
        try { sessionStorage.setItem('gantt_supabase_cfg_v1', JSON.stringify(cfg)); } catch (e) {}
    }

    if (!cfg || !cfg.url || !cfg.anonKey) {
        console.error('[Supabase] No config found. On localhost: create pages/config.local.json with your url and anonKey.');
        return; // page will stay on loading state — intentional
    }

    // SANITIZATION: Ensure URL doesn't have trailing slash or redundant /rest/v1
    let sanitizedUrl = cfg.url.trim().replace(/\/$/, "");
    if (sanitizedUrl.endsWith("/rest/v1")) {
        sanitizedUrl = sanitizedUrl.replace("/rest/v1", "");
    }

    // AUTH PERSISTENCE: By default, Supabase remembers you (localStorage).
    // Set 'persistSession: false' if you want users to log out every time they close the tab.
    const client = window.supabase.createClient(sanitizedUrl, cfg.anonKey, {
        auth: {
            persistSession: true, // true = "Remember Me" (default), false = "Session Only"
            autoRefreshToken: true,
            detectSessionInUrl: true,
            storageKey: 'impact-anchor-auth-token'
        }
    });

    window.supabaseClient = client;
    _resolveSupabaseReady(client);
})();

// --- AUTH UTILITIES ---

async function fetchUserRole(userId) {
    try {
        const cachedRaw = sessionStorage.getItem('gantt_role_cache_' + userId);
        if (cachedRaw) {
            const cached = JSON.parse(cachedRaw);
            if (cached && cached.ts && (Date.now() - cached.ts) < 120000 && cached.data) {
                return cached.data;
            }
        }
    } catch (e) {}

    await window.supabaseClientReady;
    const { data, error } = await window.supabaseClient
        .from('profiles')
        .select('role, full_name, client_id, assigned_projects')
        .eq('id', userId)
        .single();
    if (error) return { role: 'client', name: null, client_id: null, assigned_projects: [] };
    const result = {
        role: data?.role || 'client',
        name: data?.full_name || null,
        client_id: data?.client_id || null,
        assigned_projects: data?.assigned_projects || []
    };
    try {
        sessionStorage.setItem('gantt_role_cache_' + userId, JSON.stringify({ ts: Date.now(), data: result }));
    } catch (e) {}
    return result;
}
window.fetchUserRole = fetchUserRole;

function canShowAppSwitcher(role, clientObj) {
    const r = String(role || window.currentRole || '').toLowerCase().trim();
    if (r === 'admin' || r === 'global_admin' || r === 'super_admin') {
        return true;
    }
    if (r === 'project_admin' || r === 'viewer') {
        return false;
    }
    const client = clientObj || (window.globalClients && window.currentClientId
        ? window.globalClients.find(c => c.id === window.currentClientId)
        : null);
    const hasAccessOn = (c) => {
        if (!c) return false;
        const appAccess = String(c.app_access || '').toLowerCase().trim();
        return appAccess === 'both' || (c.has_csr_access === true && c.has_gantt_access === true);
    };
    if (window.orgHasCsrAccess === true) return true;
    if (hasAccessOn(client)) return true;
    if (Array.isArray(window.clientPhases) && window.clientPhases.some(hasAccessOn)) return true;
    return false;
}

function updateAppSwitcherButton(role, clientObj) {
    const profileDiv = document.getElementById('user-profile');
    if (!profileDiv) return;

    const shouldShow = canShowAppSwitcher(role, clientObj);
    let btn = profileDiv.querySelector('a[href*="/client/gateway"]');

    if (!shouldShow) {
        if (btn) btn.style.display = 'none';
        return;
    }

    if (!btn) {
        btn = document.createElement('a');
        btn.href = '/client/gateway?switch=1';
        btn.className = 'gantt-app-switcher-btn';
        btn.title = 'App Switcher';
        btn.setAttribute('aria-label', 'App Switcher');
        btn.style.cssText = 'text-decoration:none; border:none; padding:5px 10px; font-size:0.75rem; font-weight:600; background:#219653; color:#ffffff; height:auto; border-radius:4px; display:inline-flex; align-items:center; gap:5px; white-space:nowrap;';
        btn.innerHTML = '<i class="fas fa-th"></i> App Switcher';

        const logoutBtn = profileDiv.querySelector('.btn-logout');
        if (logoutBtn) {
            profileDiv.insertBefore(btn, logoutBtn);
        } else {
            profileDiv.appendChild(btn);
        }
    } else {
        btn.style.display = 'inline-flex';
    }
}
window.updateAppSwitcherButton = updateAppSwitcherButton;

function openGanttQuickGuide() {
    let modal = document.getElementById('gantt-quick-guide-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'gantt-quick-guide-modal';
        modal.style.cssText = 'position:fixed; inset:0; background:rgba(15,23,42,0.55); z-index:20000; display:flex; align-items:center; justify-content:center; padding:16px;';
        modal.onclick = (e) => { if (e.target === modal) modal.style.display = 'none'; };
        document.body.appendChild(modal);
    }

    const r = String(window.currentRole || '').toLowerCase();
    const isAdmin = ['admin', 'global_admin', 'project_admin', 'super_admin'].includes(r);
    const items = isAdmin ? [
        ['1. Select or Switch Client', 'Use Select Client / Switch Client to pick the company you want to view or manage.'],
        ['2. Timeline & Tasks', 'Expand any phase row on the Gantt Timeline or Detailed Table to edit dates, owners, or status inline.'],
        ['3. MOM Tracker, Time Log & Expenses', 'Use the top toolbar buttons to log team hours, project expenses, and meeting decisions/action items.'],
        ['4. App Switcher', 'Click App Switcher in the top right anytime to switch back to the CSR Platform.']
    ] : [
        ['1. Roadmap & Project Health', 'Top gauges show overall contract completion, add-on tasks, and elapsed project time.'],
        ['2. Interactive Timeline', 'Click any phase name to expand tasks. Hover bars to see exact dates and status breakdown.'],
        ['3. Detailed Table & MOM', 'Review task owners, deliverables, and Meeting Minutes (Action Points / Decisions / Discussions).'],
        ['4. Download Reports', 'Use the PDF / Report buttons to export clean summaries for leadership reviews.']
    ];

    const listHtml = items.map(([t, d]) =>
        `<div style="padding:10px 12px; border-radius:8px; background:#f8fafc; border:1px solid #e2e8f0; margin-bottom:8px;">
            <div style="font-weight:700; color:#0f172a; font-size:0.9rem; margin-bottom:2px;">${window.esc(t)}</div>
            <div style="color:#475569; font-size:0.83rem; line-height:1.45;">${window.esc(d)}</div>
        </div>`
    ).join('');

    modal.innerHTML = `
        <div style="background:#fff; border-radius:14px; max-width:540px; width:100%; max-height:85vh; overflow-y:auto; padding:22px; box-shadow:0 20px 40px rgba(0,0,0,0.2); font-family:'Philosopher', sans-serif;">
            <div style="display:flex; justify-content:space-between; align-items:center; padding-bottom:12px; margin-bottom:12px; border-bottom:1px solid #e2e8f0;">
                <div>
                    <h3 style="margin:0; font-size:1.15rem; color:#0f172a;">Progress Tracker Quick Guide</h3>
                    <div style="font-size:0.82rem; color:#64748b; margin-top:2px;">Simple overview of what each section does.</div>
                </div>
                <button type="button" onclick="document.getElementById('gantt-quick-guide-modal').style.display='none'" style="background:#f1f5f9; border:none; border-radius:8px; width:30px; height:30px; cursor:pointer; color:#475569; font-family:'Philosopher', sans-serif;">✕</button>
            </div>
            ${listHtml}
            <div style="text-align:right; margin-top:12px;">
                <button type="button" onclick="document.getElementById('gantt-quick-guide-modal').style.display='none'" style="background:#004D99; color:#fff; border:none; padding:8px 18px; border-radius:8px; font-weight:600; cursor:pointer; font-family:'Philosopher', sans-serif;">Got it</button>
            </div>
        </div>
    `;
    modal.style.display = 'flex';
}
window.openGanttQuickGuide = openGanttQuickGuide;

function updateHeaderProfile(user, role, fullName) {
    const emailSpan = document.getElementById('user-email');
    const roleSpan = document.getElementById('user-role');
    const profileDiv = document.getElementById('user-profile');

    if (emailSpan) {
        emailSpan.innerText = fullName || user.email;
        emailSpan.title = user.email;
    }
    const isAdminRole = ['admin', 'global_admin', 'project_admin'].includes(role);
    if (roleSpan) roleSpan.innerText = isAdminRole ? (role === 'admin' ? 'SUPER ADMIN' : role.toUpperCase().replace('_', ' ')) : role.toUpperCase();
    if (profileDiv) {
        profileDiv.style.display = 'flex';
        const oldHeaderGuideBtn = profileDiv.querySelector('.gantt-guide-btn');
        if (oldHeaderGuideBtn) oldHeaderGuideBtn.remove();
    }

    // Floating bottom-right Quick Guide pill (keeps top header uncluttered)
    if (document.body && !document.getElementById('gantt-guide-floating-btn')) {
        const guideBtn = document.createElement('button');
        guideBtn.id = 'gantt-guide-floating-btn';
        guideBtn.type = 'button';
        guideBtn.className = 'gantt-guide-floating';
        guideBtn.title = 'Quick Guide: How to use Progress Tracker';
        guideBtn.setAttribute('aria-label', 'Open Progress Tracker Quick Guide');
        guideBtn.innerHTML = '<span class="gantt-guide-floating-badge">?</span><span>Guide</span>';
        guideBtn.onclick = openGanttQuickGuide;
        document.body.appendChild(guideBtn);
    }
}

window.clientPhases = [];

function clearPhaseLocalStorageCache() {
    localStorage.removeItem('selectedClientIntent');
    localStorage.removeItem('selectedClientIntentTitle');
    localStorage.removeItem('selectedClientOutcomes');
    localStorage.removeItem('selectedClientOutcomesTitle');
    localStorage.removeItem('selectedClientBgImages');
    localStorage.removeItem('selectedClientLogo');
    localStorage.removeItem('selectedClientName');
    localStorage.removeItem('selectedProjectName');
}

function formatGanttPhaseOptionLabel(p) {
    if (!p) return 'Phase 1';
    const base = p.phase_label || (p.parent_company_id ? 'Phase 2' : 'Phase 1');
    const fy = p.financial_year ? ` • ${p.financial_year}` : '';
    const st = p.phase_status ? ` (${p.phase_status})` : '';
    return `${base}${fy}${st}`;
}

function sortClientPhases(phases) {
    return [...(phases || [])].sort((a, b) => {
        const ao = Number(a.phase_order) || (a.parent_company_id ? 2 : 1);
        const bo = Number(b.phase_order) || (b.parent_company_id ? 2 : 1);
        if (ao !== bo) return ao - bo;
        return String(a.created_at || '').localeCompare(String(b.created_at || ''));
    });
}

function pickDefaultPhase(phases) {
    const sorted = sortClientPhases(phases);
    if (sorted.length === 0) return null;
    const active = sorted.filter(p => String(p.phase_status || 'Active').toLowerCase() !== 'completed');
    return active.length > 0 ? active[active.length - 1] : sorted[sorted.length - 1];
}

async function loadClientPhasesForClient(clientId) {
    if (!clientId || !window.supabaseClient) return [];
    try {
        try {
            const cachedRaw = sessionStorage.getItem('gantt_phases_cache_' + clientId);
            if (cachedRaw) {
                const cached = JSON.parse(cachedRaw);
                if (cached && cached.ts && (Date.now() - cached.ts) < 120000 && Array.isArray(cached.phases) && cached.phases.length > 0) {
                    window.orgHasCsrAccess = Boolean(cached.orgHasCsrAccess);
                    cached.phases.forEach(r => {
                        if (!window.globalClients.find(gc => gc.id === r.id)) {
                            window.globalClients.push(r);
                        }
                    });
                    return sortClientPhases(cached.phases);
                }
            }
        } catch (e) {}

        let currentRow = (window.globalClients || []).find(c => c.id === clientId) || null;
        if (!currentRow) {
            const { data, error } = await window.supabaseClient
                .from('companies')
                .select('*')
                .eq('id', clientId)
                .maybeSingle();
            if (error || !data) return [];
            currentRow = data;
        }

        const rootId = currentRow.parent_company_id || currentRow.id;

        const { data: familyRows, error: famErr } = await window.supabaseClient
            .from('companies')
            .select('*')
            .or(`id.eq.${rootId},parent_company_id.eq.${rootId}`);

        const rows = (!famErr && familyRows && familyRows.length > 0) ? familyRows : [currentRow];
        rows.forEach(r => {
            if (!window.globalClients.find(gc => gc.id === r.id)) {
                window.globalClients.push(r);
            }
        });

        window.orgHasCsrAccess = rows.some(r => String(r.app_access || '').toLowerCase().trim() === 'both' || r.has_csr_access === true);

        let ganttPhases = rows.filter(c => {
            const acc = String(c.app_access || '').toLowerCase().trim();
            return acc === 'gantt' || acc === 'both' || c.has_gantt_access === true;
        });

        if (ganttPhases.length > 1) {
            const { data: gpRows } = await window.supabaseClient
                .from('gantt_projects')
                .select('client_id')
                .in('client_id', ganttPhases.map(p => p.id));
            const projClientIds = new Set((gpRows || []).map(p => p.client_id));
            const realTrackers = ganttPhases.filter(p => {
                const isCsrShell = String(p.app_access || '').toLowerCase().trim() === 'both' || p.has_csr_access === true;
                if (!isCsrShell) return true;
                return projClientIds.has(p.id);
            });
            if (realTrackers.length > 0) {
                ganttPhases = realTrackers;
            }
        }

        const sortedPhases = sortClientPhases(ganttPhases.length > 0 ? ganttPhases : [currentRow]);
        try {
            sessionStorage.setItem(
                'gantt_phases_cache_' + clientId,
                JSON.stringify({ ts: Date.now(), phases: sortedPhases, orgHasCsrAccess: window.orgHasCsrAccess })
            );
        } catch (e) {}
        return sortedPhases;
    } catch (e) {
        return [];
    }
}

window.switchGanttPhase = function(newClientId) {
    if (!newClientId || newClientId === window.currentClientId) return;
    if (Array.isArray(window.clientPhases) && window.clientPhases.length > 0) {
        const allowed = window.clientPhases.some(p => p.id === newClientId);
        if (!allowed) return;
    }
    clearPhaseLocalStorageCache();
    const targetPhase = (window.clientPhases || []).find(p => p.id === newClientId);
    if (targetPhase) {
        localStorage.setItem('selectedClientName', targetPhase.name || '');
        localStorage.setItem('selectedProjectName', targetPhase.name || '');
        localStorage.setItem('selectedClientObj', JSON.stringify(targetPhase));
    }
    localStorage.setItem('selectedClientId', newClientId);
    window.currentClientId = newClientId;
    window.location.reload();
};

function renderCompletedPhaseBanner(phases, activePhase) {
    const existingBanner = document.getElementById('gantt-completed-phase-banner');
    if (existingBanner) existingBanner.remove();

    if (!activePhase || String(activePhase.phase_status || '').toLowerCase() !== 'completed') return;

    const mainContent = document.querySelector('main.main-content');
    if (!mainContent) return;

    const banner = document.createElement('div');
    banner.id = 'gantt-completed-phase-banner';
    banner.style.cssText = "display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; background: #ecfdf5; border: 1px solid #a7f3d0; border-left: 4px solid #10b981; color: #065f46; padding: 11px 18px; border-radius: 10px; margin: 0 0 2rem 0; font-family: 'Philosopher', sans-serif; font-size: 0.92rem; font-weight: 700; box-shadow: 0 2px 8px rgba(16, 185, 129, 0.08);";

    const phaseTag = formatPhaseBadgeText(activePhase);
    const leftHtml = `<div style="display:flex; align-items:center; gap:8px;">
        <i class="fas fa-check-circle" style="color:#10b981; font-size:1.05rem;"></i>
        <span>Completed Phase — You are viewing <strong>${window.esc(phaseTag)}</strong> (marked Completed).</span>
    </div>`;

    const activeSibling = (phases || []).find(p => p.id !== activePhase.id && String(p.phase_status || 'Active').toLowerCase() !== 'completed');
    const rightBtn = activeSibling
        ? `<button type="button" onclick="window.switchGanttPhase('${window.esc(activeSibling.id)}')" style="background:#047857; color:#ffffff; border:none; padding:6px 14px; border-radius:8px; font-weight:700; font-size:0.82rem; cursor:pointer; font-family:'Philosopher', sans-serif; white-space:nowrap;">
            Open ${window.esc(formatPhaseBadgeText(activeSibling))} <i class="fas fa-arrow-right" style="margin-left:4px;"></i>
           </button>`
        : '';

    banner.innerHTML = leftHtml + rightBtn;

    const clientSelector = document.querySelector('.client-selector-container');
    const clientBar = document.getElementById('client-phase-switcher-bar');
    const mobileTitle = mainContent.querySelector('.mobile-project-title');
    if (clientSelector && clientSelector.parentNode === mainContent) {
        clientSelector.insertAdjacentElement('afterend', banner);
    } else if (clientBar && clientBar.parentNode === mainContent) {
        clientBar.insertAdjacentElement('afterend', banner);
    } else if (mobileTitle && mobileTitle.parentNode === mainContent) {
        mobileTitle.insertAdjacentElement('afterend', banner);
    } else {
        mainContent.insertBefore(banner, mainContent.firstChild);
    }
}

function formatPhaseBadgeText(p) {
    if (!p) return 'Phase 1';
    const base = p.phase_label || (p.parent_company_id ? 'Phase 2' : 'Phase 1');
    return p.financial_year ? `${base} • ${p.financial_year}` : base;
}

function renderGanttPhaseSwitcher() {
    if (document.getElementById('select-client-page')) return;
    const phases = window.clientPhases || [];
    const activePhase = phases.find(p => p.id === window.currentClientId) || phases[0] || null;
    const isCompletedPhase = Boolean(activePhase && String(activePhase.phase_status || '').toLowerCase() === 'completed');

    const existing = document.getElementById('gantt-phase-switcher-wrap');
    if (existing) existing.remove();
    const existingClientBar = document.getElementById('client-phase-switcher-bar');
    if (existingClientBar) existingClientBar.remove();

    renderCompletedPhaseBanner(phases, activePhase);

    if (phases.length <= 1 && !isCompletedPhase) return;

    const makeSelect = () => {
        const select = document.createElement('select');
        select.id = 'gantt-phase-select';
        select.setAttribute('aria-label', 'Switch Project Phase or Financial Year');
        select.style.cssText = "appearance: none; -webkit-appearance: none; background: url('data:image/svg+xml;utf8,<svg fill=%22%23004D99%22 height=%2220%22 viewBox=%220 0 24 24%22 width=%2220%22 xmlns=%22http://www.w3.org/2000/svg%22><path d=%22M7 10l5 5 5-5z%22/></svg>') no-repeat right 10px center / 18px 18px #ffffff; padding: 8px 34px 8px 12px; border-radius: 8px; border: 1.5px solid rgba(0, 77, 153, 0.25); color: #1e3a8a; font-weight: 700; font-size: 0.88rem; cursor: pointer; outline: none; font-family: 'Philosopher', sans-serif; box-shadow: 0 2px 6px rgba(15, 23, 42, 0.05);";
        phases.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p.id;
            opt.textContent = formatGanttPhaseOptionLabel(p);
            if (p.id === window.currentClientId) opt.selected = true;
            select.appendChild(opt);
        });
        select.onchange = () => window.switchGanttPhase(select.value);
        return select;
    };

    const wrap = document.createElement('div');
    wrap.id = 'gantt-phase-switcher-wrap';
    wrap.style.cssText = 'display: inline-flex; align-items: center; gap: 8px; flex-wrap: wrap;';

    if (isCompletedPhase) {
        const badge = document.createElement('span');
        badge.className = 'gantt-completed-phase-pill';
        badge.style.cssText = "display: inline-flex; align-items: center; gap: 5px; padding: 5px 11px; border-radius: 9999px; font-size: 0.8rem; font-weight: 700; background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; font-family: 'Philosopher', sans-serif; white-space: nowrap;";
        badge.innerHTML = '<i class="fas fa-check-circle"></i> Completed Phase';
        wrap.appendChild(badge);
    }

    if (phases.length > 1) {
        const label = document.createElement('span');
        label.style.cssText = "font-size: 0.84rem; font-weight: 700; color: #475569; font-family: 'Philosopher', sans-serif; white-space: nowrap;";
        label.innerHTML = '<i class="fas fa-layer-group" style="color: var(--primary-blue); margin-right: 4px;"></i> Phase / FY:';

        wrap.appendChild(label);
        wrap.appendChild(makeSelect());
    }

    // 1) Admin dashboard: mount inside .client-selector-container right beside Switch Client
    const clientSelector = document.querySelector('.client-selector-container');
    if (clientSelector) {
        const rightGroup = clientSelector.querySelector('div:last-child');
        if (rightGroup) {
            rightGroup.style.flexWrap = 'wrap';
            rightGroup.style.alignItems = 'center';
            rightGroup.insertBefore(wrap, rightGroup.firstChild);
            return;
        }
    }

    // 2) Sub-pages (Time Log / Expense Tracker / MOM Tracker): mount in .back-nav-bar
    const backNav = document.querySelector('.back-nav-bar');
    if (backNav) {
        backNav.style.display = 'flex';
        backNav.style.justifyContent = 'space-between';
        backNav.style.alignItems = 'center';
        backNav.style.flexWrap = 'wrap';
        backNav.style.gap = '12px';
        backNav.appendChild(wrap);
        return;
    }

    // 3) Client dashboard: render sleek card bar cleanly spaced above Hero / Dashboard
    const mainContent = document.querySelector('main.main-content');
    const heroSection = document.querySelector('.hero-section');
    if (mainContent && phases.length > 1) {
        const bar = document.createElement('div');
        bar.id = 'client-phase-switcher-bar';
        bar.className = 'card';
        const barBottomMargin = isCompletedPhase ? '1.25rem' : '2rem';
        bar.style.cssText = `padding: 1.15rem 1.75rem; margin: 0 0 ${barBottomMargin} 0 !important; display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; box-shadow: 0 4px 14px rgba(15, 23, 42, 0.05);`;

        const titleLeft = document.createElement('div');
        titleLeft.style.cssText = "display: flex; align-items: center; gap: 10px; font-family: 'Philosopher', sans-serif; color: var(--primary-blue); font-weight: 700; font-size: 1.12rem;";
        titleLeft.innerHTML = `<i class="fas fa-building"></i> <span>${window.esc((activePhase && activePhase.name) || 'Project Workspace')}</span>`;

        bar.appendChild(titleLeft);
        bar.appendChild(wrap);

        const bannerEl = document.getElementById('gantt-completed-phase-banner');
        const mobileTitle = mainContent.querySelector('.mobile-project-title');
        if (bannerEl && bannerEl.parentNode === mainContent) {
            mainContent.insertBefore(bar, bannerEl);
        } else if (mobileTitle && mobileTitle.parentNode === mainContent) {
            mobileTitle.insertAdjacentElement('afterend', bar);
        } else if (heroSection && heroSection.parentNode === mainContent) {
            mainContent.insertBefore(bar, heroSection);
        } else {
            mainContent.insertBefore(bar, mainContent.firstChild);
        }

        if (heroSection) {
            heroSection.style.marginTop = '0';
        }
    }
}
window.renderGanttPhaseSwitcher = renderGanttPhaseSwitcher;

async function checkAuthAndRedirect(requiredRole) {
    await window.supabaseClientReady;
    const { data: { session } } = await window.supabaseClient.auth.getSession();
    if (!session) {
        window.location.href = '../../';
        return;
    }
    const [{ role, name, client_id, assigned_projects }, preloadedPhases] = await Promise.all([
        fetchUserRole(session.user.id),
        window.currentClientId ? loadClientPhasesForClient(window.currentClientId) : Promise.resolve(null)
    ]);

    // If a client, company user, or viewer logs in, scope them strictly to their org's allowed phase(s)
    if (role === 'client' || role === 'Company User' || role === 'Viewer') {
        const previousClientId = localStorage.getItem('selectedClientId');
        let baseClientId = client_id;

        if (!baseClientId && window.supabaseClient) {
            const { data: companyLinks } = await window.supabaseClient
                .from('company_users')
                .select('company_id')
                .eq('user_id', session.user.id)
                .order('created_at', { ascending: true })
                .limit(1);

            if (companyLinks && companyLinks.length > 0 && companyLinks[0].company_id) {
                baseClientId = companyLinks[0].company_id;
            }
        }

        if (!baseClientId && Array.isArray(assigned_projects) && assigned_projects.length > 0 && window.supabaseClient) {
            const { data: gp } = await window.supabaseClient
                .from('gantt_projects')
                .select('client_id')
                .in('id', assigned_projects)
                .not('client_id', 'is', null)
                .limit(1)
                .maybeSingle();
            if (gp && gp.client_id) baseClientId = gp.client_id;
        }

        const preloadedMatchesClient = baseClientId && Array.isArray(preloadedPhases) && preloadedPhases.some(p => p.id === baseClientId);
        window.clientPhases = preloadedMatchesClient
            ? preloadedPhases
            : (baseClientId ? await loadClientPhasesForClient(baseClientId) : []);

        let effectiveClientId = baseClientId;
        if (window.clientPhases.length > 0) {
            // Allow staying on a user-selected phase ONLY if it belongs to this same organization tree
            const prevMatchesOrg = previousClientId && window.clientPhases.some(p => p.id === previousClientId);
            if (prevMatchesOrg) {
                effectiveClientId = previousClientId;
            } else {
                const defaultPhase = pickDefaultPhase(window.clientPhases);
                effectiveClientId = defaultPhase ? defaultPhase.id : baseClientId;
            }
        }

        window.currentClientId = effectiveClientId || null;
        
        if (effectiveClientId) {
            localStorage.setItem('selectedClientId', effectiveClientId);
        } else {
            localStorage.removeItem('selectedClientId');
            window.location.href = '../../waiting-assignment';
            return;
        }

        // If switching from a different client/phase, clear stale cached intent/outcomes
        if (previousClientId && previousClientId !== effectiveClientId) {
            clearPhaseLocalStorageCache();
        }
    } else if (window.currentClientId) {
        window.clientPhases = preloadedPhases || await loadClientPhasesForClient(window.currentClientId);
    }

    // SECURITY: Lock window.currentRole to a read-only property after
    // the role is retrieved from the database. This prevents console-based
    // privilege escalation (e.g. attacker types: window.currentRole = 'admin').
    // Once set, any attempt to reassign is silently ignored.
    const frozenRole = role;
    try {
        Object.defineProperty(window, 'currentRole', {
            get: () => frozenRole,
            set: () => { /* blocked — role cannot be changed client-side */ },
            configurable: false,
            enumerable: true
        });
        Object.defineProperty(window, 'currentAssignedProjects', {
            get: () => assigned_projects,
            set: () => {},
            configurable: false,
            enumerable: true
        });
    } catch (e) {
        // defineProperty throws if called twice on non-configurable property.
        // This only happens if checkAuthAndRedirect is called more than once
        // in the same page lifecycle, which is safe to ignore.
    }

    updateHeaderProfile(session.user, role, name);
    updateAppSwitcherButton(role, null);

    // FAST FIRST-LOAD: Reuse already-loaded client row from clientPhases / globalClients
    // instead of firing a duplicate roundtrip query on every page load.
    const cid = window.currentClientId;
    if (cid && window.supabaseClient) {
        let clientData = (window.clientPhases || []).find(c => c.id === cid)
            || (window.globalClients || []).find(c => c.id === cid)
            || null;
        if (!clientData) {
            const { data } = await window.supabaseClient
                .from('companies')
                .select('*')
                .eq('id', cid)
                .single();
            clientData = data;
        }
        if (clientData) {
            if (!window.globalClients.find(c => c.id === clientData.id)) {
                window.globalClients.push(clientData);
            }
            window.updateHeaderLogo(cid);
            updateAppSwitcherButton(role, clientData);
        }
    }

    renderGanttPhaseSwitcher();

    const isAdminRole = ['admin', 'global_admin', 'project_admin'].includes(role);
    if (requiredRole === 'admin' && !isAdminRole) {
        window.location.href = 'client.html';
    } else if (requiredRole === 'client' && isAdminRole) {
        window.location.href = 'select-client.html';
    }
}
window.checkAuthAndRedirect = checkAuthAndRedirect;

async function logout() {
    await window.supabaseClientReady;
    await window.supabaseClient.auth.signOut();
    
    // Clear all client-related cache on logout to prevent data leaks between sessions
    localStorage.removeItem('selectedClientId');
    localStorage.removeItem('selectedClientIntent');
    localStorage.removeItem('selectedClientIntentTitle');
    localStorage.removeItem('selectedClientOutcomes');
    localStorage.removeItem('selectedClientOutcomesTitle');
    localStorage.removeItem('selectedClientBgImages');
    localStorage.removeItem('selectedClientLogo');
    localStorage.removeItem('selectedClientName');
    localStorage.removeItem('selectedProjectName');
    
    window.location.href = '../../';
}
window.logout = logout;

// --- GLOBAL CLIENT STATE ---
window.globalClients = [];
window.currentClientId = localStorage.getItem('selectedClientId') || null;

window.fetchClients = async function() {
    await window.supabaseClientReady;
    if (!window.supabaseClient) return [];
    
    const { data, error } = await window.supabaseClient
        .from('companies')
        .select('*')
        .order('name');
        
    if (!error && data) {
        window.globalClients = data;
        if (window.currentClientId) {
            window.updateHeaderLogo(window.currentClientId);
            const activeClient = window.globalClients.find(c => c.id === window.currentClientId) || null;
            updateAppSwitcherButton(window.currentRole, activeClient);
        }
    }
    return window.globalClients;
};

function formatRichText(text) {
    if (!text) return '';
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
    
    let html = '';
    let inList = false;
    
    lines.forEach((line) => {
        const cleanLine = line.replace(/^[\s\-*•]+/, '').trim();
        const isIntro = line.endsWith(':') || 
                       line.toLowerCase().startsWith('the purpose') ||
                       line.toLowerCase().startsWith('the exercise');
                       
        if (isIntro) {
            if (inList) {
                html += '</ul>';
                inList = false;
            }
            html += `<p>${window.esc ? window.esc(cleanLine) : cleanLine}</p>`;
        } else {
            if (!inList) {
                html += '<ul>';
                inList = true;
            }
            html += `<li>${window.esc ? window.esc(cleanLine) : cleanLine}</li>`;
        }
    });
    
    if (inList) {
        html += '</ul>';
    }
    
    return html;
}

window.resolveClientAssetUrl = async function(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return '';
    if (!window.supabaseClient && window.supabaseClientReady) {
        await window.supabaseClientReady;
    }

    if (rawUrl.includes('company-documents')) {
        let path = rawUrl;
        if (path.includes('/object/public/company-documents/')) {
            path = path.split('/object/public/company-documents/')[1].split('?')[0];
        } else if (path.includes('/company-documents/')) {
            path = path.split('/company-documents/')[1].split('?')[0];
        } else if (path.startsWith('company-documents/')) {
            path = path.substring('company-documents/'.length);
        }

        let decodedPath = path;
        try { decodedPath = decodeURIComponent(path); } catch (e) { /* keep raw path */ }

        if (window.supabaseClient) {
            const { data } = await window.supabaseClient.storage.from('company-documents').createSignedUrl(decodedPath, 3600);
            if (data?.signedUrl) return data.signedUrl;
        }
        return rawUrl;
    }

    let finalUrl = rawUrl;
    if (finalUrl.includes('amfnkkdmzicqzykcpdkk.supabase.co')) {
        finalUrl = finalUrl.replace('amfnkkdmzicqzykcpdkk.supabase.co', 'cjtiikzjqxvsokysqcmd.supabase.co');
    }
    if (finalUrl.includes('fioehwoexsrshfnzdalb.supabase.co')) {
        finalUrl = finalUrl.replace('fioehwoexsrshfnzdalb.supabase.co', 'cjtiikzjqxvsokysqcmd.supabase.co');
    }

    if (!finalUrl.startsWith('http') && !finalUrl.startsWith('data:') && !finalUrl.startsWith('blob:') && window.supabaseClient) {
        const cleanPath = finalUrl.startsWith('/') ? finalUrl.substring(1) : finalUrl;
        const { data } = window.supabaseClient.storage.from('public-assets').getPublicUrl(cleanPath);
        if (data && data.publicUrl) {
            finalUrl = data.publicUrl;
        }
    }
    return finalUrl;
};

window.updateHeaderLogo = function(clientId) {
    if (!clientId) return;
    
    const client = window.globalClients.find(c => c.id === clientId);
    if (client) {
        // Update LocalStorage cache for the inline scripts on the next page
        const logoImg = document.querySelector('.logo-left img');
        if (client.logo_url) {
            window.resolveClientAssetUrl(client.logo_url).then((finalUrl) => {
                const resolved = finalUrl || client.logo_url;
                localStorage.setItem('selectedClientLogo', resolved);
                if (logoImg && !document.getElementById('select-client-page')) {
                    logoImg.src = resolved;
                    logoImg.style.display = 'block';
                    const logoDiv = document.querySelector('.logo-left');
                    if (logoDiv) logoDiv.style.opacity = '1';
                }
            });
        } else {
            localStorage.removeItem('selectedClientLogo');
            if (logoImg && !document.getElementById('select-client-page')) {
                logoImg.style.display = 'none';
            }
        }
        localStorage.setItem('selectedClientName', client.name || '');
        localStorage.setItem('selectedClientObj', JSON.stringify(client));

        const clientDisplayEl = document.getElementById('current-client-display');
        if (clientDisplayEl) {
            clientDisplayEl.innerHTML = `<i class="fas fa-building"></i> ${window.esc ? window.esc(client.name || '') : (client.name || '')}`;
        }
        
        const mapSubtitleEl = document.getElementById('dynamic-map-subtitle');
        if (mapSubtitleEl) {
            mapSubtitleEl.innerText = client.map_subtitle ? `(${client.map_subtitle})` : '';
        }
        
        // Hide/Show optional features dynamically based on feature flags
        const expenseNav = document.getElementById('nav-expense-tracker');
        const timeNav = document.getElementById('nav-time-log');
        const momNav = document.getElementById('nav-mom-tracker');
        const expenseCard = document.getElementById('scorecard-expense-tracker');
        const timeCard = document.getElementById('scorecard-time-log');
        
        if (expenseNav) expenseNav.style.display = client.show_expense_tracker === false ? 'none' : 'inline-block';
        if (timeNav) timeNav.style.display = client.show_time_log === false ? 'none' : 'inline-block';
        if (momNav) momNav.style.display = client.show_mom === false ? 'none' : 'inline-block';
        
        // For scorecards, flex is the default display type for the grid
        if (expenseCard) expenseCard.style.display = client.show_expense_tracker === false ? 'none' : 'flex';
        if (timeCard) timeCard.style.display = client.show_time_log === false ? 'none' : 'flex';
        
        // Hide/Show MOM section on the client dashboard
        const clientMomSection = document.getElementById('moms-section');
        if (clientMomSection) {
            clientMomSection.style.display = client.show_mom === false ? 'none' : 'block';
        }


        const intentDisplay = document.getElementById('project-intent-content');
        const intentTitleDisplay = document.getElementById('project-intent-title');
        const intentCard = document.querySelector('.blue-card');
        
        if (intentDisplay && client.project_intent && client.show_intent !== false) {
            let formattedIntent = formatRichText(client.project_intent);
            if (window.DOMPurify) formattedIntent = window.DOMPurify.sanitize(formattedIntent);
            intentDisplay.innerHTML = formattedIntent;
            localStorage.setItem('selectedClientIntent', formattedIntent);
            
            const title = client.project_intent_title || 'Project Intent';
            if (intentTitleDisplay) intentTitleDisplay.innerText = title;
            localStorage.setItem('selectedClientIntentTitle', title);
            
            if (intentCard) intentCard.style.display = 'block';
        } else {
            localStorage.removeItem('selectedClientIntent');
            localStorage.removeItem('selectedClientIntentTitle');
            if (intentCard) intentCard.style.display = 'none';
        }

        const outcomesDisplay = document.getElementById('expected-outcomes-content');
        const outcomesTitleDisplay = document.getElementById('expected-outcomes-title');
        const outcomesCard = document.querySelector('.yellow-card');
        
        if (outcomesDisplay && client.expected_outcomes && client.show_outcomes !== false) {
            let formattedOutcomes = formatRichText(client.expected_outcomes);
            if (window.DOMPurify) formattedOutcomes = window.DOMPurify.sanitize(formattedOutcomes);
            outcomesDisplay.innerHTML = formattedOutcomes;
            localStorage.setItem('selectedClientOutcomes', formattedOutcomes);
            
            const title = client.expected_outcomes_title || 'Expected Outcomes';
            if (outcomesTitleDisplay) outcomesTitleDisplay.innerText = title;
            localStorage.setItem('selectedClientOutcomesTitle', title);
            
            if (outcomesCard) outcomesCard.style.display = 'block';
        } else {
            localStorage.removeItem('selectedClientOutcomes');
            localStorage.removeItem('selectedClientOutcomesTitle');
            if (outcomesCard) outcomesCard.style.display = 'none';
        }
        
        const heroSection = document.querySelector('.hero-section');
        if (heroSection) {
            const hasIntent = client.project_intent && client.show_intent !== false;
            const hasOutcomes = client.expected_outcomes && client.show_outcomes !== false;
            if (!hasIntent && !hasOutcomes) {
                heroSection.style.display = 'none';
            } else {
                heroSection.style.display = 'grid';
                heroSection.style.gridTemplateColumns = (hasIntent && hasOutcomes) ? '1fr 1fr' : '1fr';
            }
        }

        // Fetch and display the primary project name in the header
        const headerTitle = document.querySelector('.header-title');
        const mobileTitle = document.querySelector('.mobile-project-title');
        
        // Optimistically set the project name to the client name so the next page doesn't flash the wrong client
        localStorage.setItem('selectedProjectName', client.name);
        
        if (window.supabaseClient) {
            window.supabaseClient
                .from('gantt_projects')
                .select('name')
                .eq('client_id', client.id)
                .order('created_at', { ascending: true })
                .limit(1)
                .maybeSingle()
                .then(({ data, error }) => {
                    if (data && data.name) {
                        if (!document.getElementById('select-client-page')) {
                            if (headerTitle) { headerTitle.innerText = data.name; headerTitle.style.opacity = '1'; }
                            if (mobileTitle) mobileTitle.innerText = data.name;
                            document.title = data.name + ' - TBL Progress Tracker';
                        }
                        localStorage.setItem('selectedProjectName', data.name);
                    } else {
                        if (!document.getElementById('select-client-page')) {
                            if (headerTitle) { headerTitle.innerText = client.name; headerTitle.style.opacity = '1'; } // Fallback to client name
                            if (mobileTitle) mobileTitle.innerText = client.name;
                            document.title = client.name + ' - TBL Progress Tracker';
                        }
                        localStorage.setItem('selectedProjectName', client.name);
                    }
                });
        }

        // Fetch and cache custom background images for this client
        if (window.supabaseClient) {
            window.supabaseClient
                .from('gantt_client_bg_images')
                .select('image_url')
                .eq('client_id', client.id)
                .then(({ data: bgData }) => {
                    let urls = [];
                    if (bgData && bgData.length > 0) {
                        urls = bgData.map(row => row.image_url);
                    } else if (client.dashboard_images && client.dashboard_images.length > 0) {
                        urls = client.dashboard_images;
                    }

                    if (urls.length > 0) {
                        const publicUrls = urls.filter(url => !url.includes('company-documents'));
                        const privateUrls = urls.filter(url => url.includes('company-documents'));

                        const resolvedPublicUrls = publicUrls.map(url => {
                            let cleanUrl = url;
                            if (cleanUrl.includes('amfnkkdmzicqzykcpdkk.supabase.co')) {
                                cleanUrl = cleanUrl.replace('amfnkkdmzicqzykcpdkk.supabase.co', 'cjtiikzjqxvsokysqcmd.supabase.co');
                            }
                            if (cleanUrl.includes('fioehwoexsrshfnzdalb.supabase.co')) {
                                cleanUrl = cleanUrl.replace('fioehwoexsrshfnzdalb.supabase.co', 'cjtiikzjqxvsokysqcmd.supabase.co');
                            }

                            if (!cleanUrl.startsWith('http') && window.supabaseClient) {
                                let cleanPath = cleanUrl.startsWith('/') ? cleanUrl.substring(1) : cleanUrl;
                                const { data } = window.supabaseClient.storage.from('public-assets').getPublicUrl(cleanPath);
                                return data ? data.publicUrl : cleanUrl;
                            }
                            return cleanUrl;
                        });

                        if (privateUrls.length > 0) {
                            const paths = privateUrls.map(url => {
                                let path = url;
                                if (path.includes('/object/public/company-documents/')) path = path.split('/object/public/company-documents/')[1].split('?')[0];
                                else if (path.includes('/company-documents/')) path = path.split('/company-documents/')[1].split('?')[0];
                                else if (path.startsWith('company-documents/')) path = path.replace('company-documents/', '');
                                return decodeURIComponent(path);
                            });

                            window.supabaseClient.storage.from('company-documents').createSignedUrls(paths, 3600)
                                .then(({ data, error }) => {
                                    let finalUrls = [...resolvedPublicUrls];
                                    if (data && !error) {
                                        finalUrls = finalUrls.concat(data.map(item => item.signedUrl || item.error));
                                    } else {
                                        finalUrls = finalUrls.concat(privateUrls);
                                    }
                                    
                                    localStorage.setItem('selectedClientBgImages', JSON.stringify(finalUrls));
                                    if (!document.getElementById('select-client-page')) {
                                        const container = document.getElementById('collage-container');
                                        if (container) {
                                            container.innerHTML = '';
                                            window.renderCollage(finalUrls);
                                        }
                                    }
                                });
                        } else {
                            localStorage.setItem('selectedClientBgImages', JSON.stringify(resolvedPublicUrls));
                            if (!document.getElementById('select-client-page')) {
                                const container = document.getElementById('collage-container');
                                if (container) {
                                    container.innerHTML = '';
                                    window.renderCollage(resolvedPublicUrls);
                                }
                            }
                        }
                    } else {
                        // No custom images for this client
                        localStorage.removeItem('selectedClientBgImages');
                        if (!document.getElementById('select-client-page')) {
                            const container = document.getElementById('collage-container');
                            if (container) {
                                container.innerHTML = '';
                            }
                        }
                    }
                });
        }
    }
};

window.setClient = function(clientId) {
    window.currentClientId = clientId;
    localStorage.setItem('selectedClientId', clientId);
    window.updateHeaderLogo(clientId);
    window.dispatchEvent(new CustomEvent('clientChanged', { detail: clientId }));
};

// --- COMMON UI HELPERS ---


function renderCollage(customImageUrls) {
    const container = document.getElementById('collage-container');
    if (!container) return;

    // Determine which images to use:
    // 1. Passed-in URLs (live fetch), 2. Cached client URLs in localStorage
    // If neither exists → leave container empty (CSS white background shows)
    let imageSources = null;

    if (customImageUrls && customImageUrls.length > 0) {
        imageSources = customImageUrls;
    } else {
        const cachedJson = localStorage.getItem('selectedClientBgImages');
        if (cachedJson) {
            try {
                const parsed = JSON.parse(cachedJson);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    imageSources = parsed;
                }
            } catch(e) { /* JSON parse error — fall through */ }
        }
    }

    // No custom images uploaded for this client → white background (no tiles)
    if (!imageSources) return;

    const shuffled = [...imageSources].sort(() => 0.5 - Math.random());
    for (let i = 0; i < 40; i++) {
        const img = shuffled[i % shuffled.length];
        const tile = document.createElement('div');
        tile.className = 'bg-tile';
        tile.style.backgroundImage = `url('${img}')`;
        container.appendChild(tile);
    }
}
window.renderCollage = renderCollage;

// --- AUTH HELPERS ---
window.setupPasswordToggle = function (inputId, toggleId) {
    const toggleIcon = document.getElementById(toggleId);
    const passwordInput = document.getElementById(inputId);
    if (toggleIcon && passwordInput) {
        toggleIcon.addEventListener('click', function () {
            const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
            passwordInput.setAttribute('type', type);
            this.classList.toggle('fa-eye-slash');
            this.classList.toggle('fa-eye');
        });
    }
};

// Global Auth Link Handler (Invitation/Recovery)
(function handleAuthLinks() {
    const fullUrl = window.location.href;
    const url = new URL(fullUrl);
    const hash = url.hash;
    const search = url.search;

    const isAuthLink = hash.includes('access_token=') ||
        search.includes('type=invite') ||
        search.includes('type=recovery') ||
        search.includes('type=signup') ||
        search.includes('code='); // Support PKCE

    if (isAuthLink) {
        // Don't redirect if we are already on the create-password page
        if (!url.pathname.includes('create-password')) {
            // Construct the redirect URL carefully
            // Standard order is path + search + hash
            const redirectUrl = 'create-password' + search + hash;
            window.location.replace(redirectUrl);
        }
    }
})();

function fastRestoreHeader() {
    // Do not overwrite the generic header on the Select Client page
    if (document.getElementById('select-client-page')) return;

    const cachedLogo = localStorage.getItem('selectedClientLogo');
    const cachedProjName = localStorage.getItem('selectedProjectName');
    const cachedClientName = localStorage.getItem('selectedClientName');
    
    if (cachedLogo) {
        const logoImg = document.querySelector('.logo-left img');
        if (logoImg) {
            logoImg.src = cachedLogo;
            logoImg.style.maxHeight = '70px';
            logoImg.style.objectFit = 'contain';
            logoImg.style.display = 'block';
        }
    } else {
        const logoImg = document.querySelector('.logo-left img');
        if (logoImg) {
            logoImg.style.display = 'none';
        }
    }
    
    if (cachedProjName) {
        const headerTitle = document.querySelector('.header-title');
        if (headerTitle) {
            headerTitle.innerText = cachedProjName;
        }
        const mobileTitle = document.querySelector('.mobile-project-title');
        if (mobileTitle) {
            mobileTitle.innerText = cachedProjName;
        }
        if (!document.getElementById('select-client-page')) {
            document.title = cachedProjName + ' - TBL Progress Tracker';
        }
    }
    
    if (cachedClientName) {
        const display = document.getElementById('current-client-display');
        if (display) {
            display.innerHTML = `<i class="fas fa-building"></i> ${window.esc ? window.esc(cachedClientName) : cachedClientName}`;
        }
    }
    
    // Toggle optional features in navigation
    const cachedClientJson = localStorage.getItem('selectedClientObj');
    if (cachedClientJson) {
        try {
            const clientObj = JSON.parse(cachedClientJson);
            const expenseNav = document.getElementById('nav-expense-tracker');
            const timeNav = document.getElementById('nav-time-log');
            const momNav = document.getElementById('nav-mom-tracker');
            const expenseCard = document.getElementById('scorecard-expense-tracker');
            const timeCard = document.getElementById('scorecard-time-log');
            const clientMomSection = document.getElementById('moms-section');
            
            if (expenseNav) {
                expenseNav.style.display = clientObj.show_expense_tracker === false ? 'none' : 'inline-block';
            }
            if (timeNav) {
                timeNav.style.display = clientObj.show_time_log === false ? 'none' : 'inline-block';
            }
            if (momNav) {
                momNav.style.display = clientObj.show_mom === false ? 'none' : 'inline-block';
            }
            if (expenseCard) {
                expenseCard.style.display = clientObj.show_expense_tracker === false ? 'none' : 'flex';
            }
            if (timeCard) {
                timeCard.style.display = clientObj.show_time_log === false ? 'none' : 'flex';
            }
            // Hide client MOM section early if flag is off (before async fetch kicks in)
            if (clientMomSection && clientObj.show_mom === false) {
                clientMomSection.style.display = 'none';
            }
        } catch(e) {}
    }
}
window.fastRestoreHeader = fastRestoreHeader;

// Auto-render collage on load if container exists
document.addEventListener('DOMContentLoaded', async () => {
    const isLogin = window.location.pathname.includes('login.html') || window.location.pathname === '/' || window.location.pathname.endsWith('/pages/');

    if (isLogin) {
        // Clear any leaked cached data on the login page
        localStorage.removeItem('selectedClientBgImages');
        localStorage.removeItem('selectedClientId');
        // Do not render collage or fetch clients on login page for maximum security
        return; 
    }

    // Restore background from cache immediately (before async client fetch)
    const cachedBgJson = localStorage.getItem('selectedClientBgImages');
    let cachedBgUrls = null;
    if (cachedBgJson) {
        try {
            const parsed = JSON.parse(cachedBgJson);
            if (Array.isArray(parsed) && parsed.length > 0) cachedBgUrls = parsed;
        } catch(e) {}
    }
    renderCollage(cachedBgUrls); // Uses cached client images or default images
    fastRestoreHeader();
    await window.fetchClients();
});

// --- MOBILE MENU HANDLER ---
window.toggleMobileMenu = function() {
    let dropdown = document.getElementById('mobile-dropdown');
    
    if (!dropdown) {
        dropdown = document.createElement('div');
        dropdown.id = 'mobile-dropdown';
        dropdown.className = 'mobile-dropdown';
        
        let content = '<div class="md-content" style="display: flex; flex-direction: column; padding: 1.5rem; background: white; border-radius: 16px; width: calc(100% - 2rem); box-sizing: border-box; box-shadow: 0 10px 30px rgba(0,0,0,0.2); position: fixed; right: 1rem; top: 75px; z-index: 10001; border: 1px solid #e2e8f0;">';
        
        // 1. Header: Logos & Close Button
        content += `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem; width: 100%;">
            <div class="md-logo-left">`;
        const vLogo = document.querySelector('.logo-left img');
        if (vLogo) content += `<img src="${vLogo.src}" style="height: 25px; object-fit: contain;">`;
        content += `</div>
            <div style="display: flex; align-items: center; gap: 12px;">`;
        const tLogo = document.querySelector('.logo-right img');
        if (tLogo) content += `<img src="${tLogo.src}" style="height: 20px; object-fit: contain;">`;
        content += `
                <button type="button" onclick="handleMenuBack(event)" style="background: none; border: none; font-size: 1.4rem; color: #64748b; cursor: pointer; padding: 4px;"><i class="fas fa-times"></i></button>
            </div>
        </div>
        `;

        // 2. User Profile
        const userEmail = document.getElementById('user-email') ? document.getElementById('user-email').innerText : '';
        const userRole = document.getElementById('user-role') ? document.getElementById('user-role').innerText : '';
        
        content += `
        <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 1rem;">
            <div style="font-size: 2.5rem; color: var(--primary-blue);"><i class="fas fa-user-circle"></i></div>
            <div style="display: flex; flex-direction: column;">
                <div style="font-weight: 700; color: var(--text-dark); font-size: 1rem;">${window.esc(userEmail)}</div>
                <div style="font-size: 0.75rem; color: var(--tbl-teal); font-weight: 800; text-transform: uppercase;">${window.esc(userRole)}</div>
            </div>
        </div>
        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 0 0 1rem 0; width: 100%;">
        `;

        // 3. Navigation Section (Time Log, Expenses, etc)
        const navContainer = document.querySelector('.admin-nav-bar, .expense-nav-bar, .time-log-nav');
        if (navContainer) {
            const navButtons = navContainer.querySelectorAll('button');
            if (navButtons.length > 0) {
                content += `<div class="md-nav" style="display: flex; flex-direction: column; gap: 10px; margin-bottom: 1rem;">`;
                navButtons.forEach(btn => {
                    const clone = btn.cloneNode(true);
                    clone.style.margin = '0';
                    clone.style.width = '100%';
                    clone.style.justifyContent = 'flex-start'; // Align left for mobile list
                    clone.style.padding = '12px 16px';
                    clone.style.fontSize = '0.95rem';
                    clone.style.borderRadius = '8px';
                    content += clone.outerHTML;
                });
                content += `</div>`;
                content += `<hr style="border: none; border-top: 1px solid #e2e8f0; margin: 0 0 1rem 0; width: 100%;">`;
            }
        }

        // 4. Actions (Phase / FY Switcher, App Switcher, Switch Client, Logout)
        content += `<div style="display: flex; flex-direction: column; gap: 10px;">`;
        if (Array.isArray(window.clientPhases) && window.clientPhases.length > 1 && !window.location.href.includes('select-client')) {
            content += `<div style="display:flex; flex-direction:column; gap:6px; margin-bottom:4px;">
                <label style="font-size:0.78rem; font-weight:700; color:#475569;"><i class="fas fa-layer-group" style="color:var(--primary-blue); margin-right:4px;"></i> Phase / FY</label>
                <select onchange="window.switchGanttPhase(this.value)" style="width:100%; padding:10px 12px; border-radius:8px; border:1px solid #cbd5e1; font-weight:700; color:#1e3a8a; background:#f8fafc; font-family:'Philosopher', sans-serif;">
                    ${window.clientPhases.map(p => `<option value="${window.esc(p.id)}" ${p.id === window.currentClientId ? 'selected' : ''}>${window.esc(formatGanttPhaseOptionLabel(p))}</option>`).join('')}
                </select>
            </div>`;
        }
        if (canShowAppSwitcher(window.currentRole, null)) {
            content += `<a href="/client/gateway?switch=1" style="width: 100%; text-decoration: none; border: none; padding: 12px; border-radius: 8px; background: #219653; color: #ffffff; font-weight: 700; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; box-sizing: border-box;"><i class="fas fa-th"></i> App Switcher</a>`;
        }
        const isAdminRole = ['admin', 'global_admin', 'project_admin'].includes(window.currentRole);
        if (isAdminRole && !window.location.href.includes('select-client')) {
            content += `<button onclick="window.location.href='select-client.html'" style="width: 100%; border: none; padding: 12px; border-radius: 8px; background: #f8fafc; color: var(--primary-blue); font-weight: 700; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; border: 1px solid #e2e8f0; transition: background 0.2s;"><i class="fas fa-exchange-alt"></i> Switch Client</button>`;
        }
        content += `<button onclick="logout()" style="width: 100%; border: none; padding: 12px; border-radius: 8px; background: #fee2e2; color: #ef4444; font-weight: 700; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; transition: background 0.2s;"><i class="fas fa-sign-out-alt"></i> Logout</button>`;
        content += `</div>`;

        content += '</div>';
        dropdown.innerHTML = content;
        document.body.appendChild(dropdown);
        
        // Create overlay
        const overlay = document.createElement('div');
        overlay.id = 'mobile-menu-overlay';
        overlay.className = 'mobile-menu-overlay';
        overlay.style.cssText = 'position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); z-index: 10000; display: none; opacity: 0; transition: opacity 0.3s;';
        overlay.onclick = window.toggleMobileMenu;
        document.body.appendChild(overlay);
    }
    
    const isOpen = dropdown.classList.contains('show');
    if (isOpen) {
        dropdown.classList.remove('show');
        const overlay = document.getElementById('mobile-menu-overlay');
        if (overlay) overlay.style.opacity = '0';
        
        // Delay hiding to prevent mobile ghost clicks on elements underneath
        setTimeout(() => {
            dropdown.style.display = 'none';
            if (overlay) overlay.style.display = 'none';
        }, 300);
        
        document.body.style.overflow = '';
    } else {
        dropdown.classList.add('show');
        dropdown.style.display = 'block';
        const overlay = document.getElementById('mobile-menu-overlay');
        overlay.style.display = 'block';
        setTimeout(() => overlay.style.opacity = '1', 10);
        document.body.style.overflow = 'hidden';
    }
};

window.handleMenuBack = function(event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    
    // ULTIMATE GHOST CLICK PREVENTION:
    // Create an invisible shield that blocks all clicks on the screen for 500ms
    const shield = document.createElement('div');
    shield.style.cssText = 'position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; z-index: 9999999; background: transparent;';
    document.body.appendChild(shield);
    setTimeout(() => shield.remove(), 500);

    const path = window.location.href;
    if (path.includes('admin') || path.includes('client') || path.includes('select-client')) {
        // If already on the dashboard or select-client, "Back" simply closes the menu
        window.toggleMobileMenu();
    } else {
        // If on a sub-page (like time-log), go back to the dashboard based on role
        const isAdminRole = ['admin', 'global_admin', 'project_admin'].includes(window.currentRole);
        if (isAdminRole) {
            window.location.href = 'admin.html';
        } else {
            window.location.href = 'client.html';
        }
    }
};


// Inject 3-dot button on mobile
document.addEventListener('DOMContentLoaded', () => {
    const headerContainer = document.querySelector('.header-container');
    if (headerContainer && !document.querySelector('.mobile-menu-btn')) {
        const menuBtn = document.createElement('button');
        menuBtn.className = 'mobile-menu-btn';
        menuBtn.innerHTML = '<i class="fas fa-ellipsis-v"></i>';
        menuBtn.onclick = window.toggleMobileMenu;
        headerContainer.appendChild(menuBtn);
    }
});

// ============================================================
// SCOPE FLOW / ROADMAP LOGIC
// ============================================================

// Helper: expand health card when roadmap hidden, shrink when visible
function roadmapToggleHealthCard(roadmapVisible) {
    var wrappers = document.querySelectorAll('.health-milestone-wrapper');
    if (wrappers && wrappers.length > 0) {
        wrappers.forEach(wrapper => {
            if (roadmapVisible) {
                wrapper.style.flexDirection = 'row';
            } else {
                wrapper.style.flexDirection = 'column';
            }
        });
    }

    var healthCards = document.querySelectorAll('.progress-section.card');
    if (!healthCards || healthCards.length === 0) return;
    
    healthCards.forEach(card => {
        if (roadmapVisible) {
            // Side-by-side: restore original flex properties
            if (card.id === 'milestone-gauges-section') {
                card.style.flex = '1 1 400px';
                card.style.minWidth = '400px';
                card.style.maxWidth = '';
            } else {
                card.style.flex = '0 0 420px';
                card.style.minWidth = '420px';
                card.style.maxWidth = '';
            }
        } else {
            // Full width: take full container to stack them
            card.style.flex = '1 1 100%';
            card.style.minWidth = '0';
            card.style.maxWidth = '100%';
        }
    });
}

window.roadmapLoadData = function() {
    var section = document.getElementById('roadmap-section');
    var container = document.getElementById('roadmap-nodes-container');
    if (!section || !container || !window.supabaseClient || !window.currentClientId) {
        if (section) section.style.display = 'none';
        roadmapToggleHealthCard(false);
        return;
    }
    
    var clientObj = window.globalClients ? window.globalClients.find(c => c.id === window.currentClientId) : null;
    if (!clientObj) {
        try {
            const cached = localStorage.getItem('selectedClientObj');
            if (cached) clientObj = JSON.parse(cached);
        } catch(e) {}
    }
    if (!clientObj) return; 
    
    if (clientObj.show_scope_flow === false) {
        section.style.display = 'none';
        roadmapToggleHealthCard(false);
        return;
    }
    
    const pOrder = window.ganttPhaseOrder || (typeof phaseOrder !== 'undefined' ? phaseOrder : window.phaseOrder) || [];
    if (!pOrder || pOrder.length === 0) {
        section.style.display = 'none';
        roadmapToggleHealthCard(false);
        return;
    }

    window.supabaseClient.from('gantt_client_roadmap')
        .select('*')
        .eq('client_id', window.currentClientId)
        .then(function(res) {
            if (res.error) {
                console.error('[ROADMAP] Load error:', res.error);
                return;
            }
            const savedData = res.data || [];
            
            const data = [];
            const activeTasks = window.ganttTasks || (typeof tasks !== 'undefined' ? tasks : window.tasks) || [];
            const getMatched = (typeof window.ganttGetMatchedPhase === 'function') ? window.ganttGetMatchedPhase : ((typeof getMatchedPhase === 'function') ? getMatchedPhase : (t => t.phase));
            
            pOrder.forEach((phase, index) => {
                const phaseTasks = activeTasks.filter(t => getMatched(t) === phase);
                if (phaseTasks.length === 0) return; 
                
                const completed = phaseTasks.filter(t => t.status === 'Completed').length;
                const inProgress = phaseTasks.filter(t => t.status === 'In Progress' || t.status === 'In progress').length;
                
                let phaseStatus = 'Pending';
                if (completed === phaseTasks.length) {
                    phaseStatus = 'Completed';
                } else if (completed > 0 || inProgress > 0) {
                    phaseStatus = 'In Progress';
                }
                
                const savedStep = savedData.find(s => s.step_name === phase);
                
                data.push({
                    id: savedStep ? savedStep.id : null,
                    step_name: phase,
                    description: savedStep ? savedStep.description : '',
                    status: phaseStatus,
                    order_index: index + 1
                });
            });
            
            window.currentRoadmapSteps = data;
            
            if (data.length === 0) {
                section.style.display = 'none';
                roadmapToggleHealthCard(false);
                return;
            }
            
            section.style.display = 'block';
            roadmapToggleHealthCard(true);
            container.innerHTML = '';
            
            const titleSpan = document.getElementById('roadmap-dynamic-title');
            if (titleSpan) {
                titleSpan.innerHTML = `Roadmap`;
            }
            
            container.style.display = 'flex';
            container.style.alignItems = 'center';
            container.style.justifyContent = 'flex-start'; // Align left for scrolling
            container.style.width = 'max-content'; // Allow container to expand past 100%
            container.style.minWidth = '100%';
            container.style.padding = '95px 0px 85px'; 
            container.style.position = 'relative';
            
            const svgNS = "http://www.w3.org/2000/svg";
            if (!document.getElementById('roadmap-svg-defs')) {
                const globalSvg = document.createElementNS(svgNS, "svg");
                globalSvg.id = 'roadmap-svg-defs';
                globalSvg.style.width = '0';
                globalSvg.style.height = '0';
                globalSvg.style.position = 'absolute';
                
                const defs = document.createElementNS(svgNS, "defs");
                const linearGradient = document.createElementNS(svgNS, "linearGradient");
                linearGradient.setAttribute("id", "roadGradient");
                linearGradient.setAttribute("x1", "0%");
                linearGradient.setAttribute("y1", "0%");
                linearGradient.setAttribute("x2", "100%");
                linearGradient.setAttribute("y2", "0%");
                
                const stop1 = document.createElementNS(svgNS, "stop");
                stop1.setAttribute("offset", "0%");
                stop1.setAttribute("stop-color", "#1e3a8a");
                
                const stop2 = document.createElementNS(svgNS, "stop");
                stop2.setAttribute("offset", "50%");
                stop2.setAttribute("stop-color", "#2ab8a3");
                
                const stop3 = document.createElementNS(svgNS, "stop");
                stop3.setAttribute("offset", "100%");
                stop3.setAttribute("stop-color", "#1e3a8a");
                
                linearGradient.appendChild(stop1);
                linearGradient.appendChild(stop2);
                linearGradient.appendChild(stop3);
                defs.appendChild(linearGradient);
                globalSvg.appendChild(defs);
                container.appendChild(globalSvg);
            }
            
            data.forEach((step, index) => {
                const isTop = index % 2 === 0;
                
                const dotWrapper = document.createElement('div');
                dotWrapper.style.position = 'relative';
                dotWrapper.style.zIndex = '2';
                dotWrapper.style.flex = '0 0 240px'; // Fixed width to trigger horizontal scroll if needed
                dotWrapper.style.width = '240px';
                dotWrapper.style.height = '80px'; // reduced amplitude for snake
                
                // Dot Color
                let dotColor = '#94a3b8'; 
                if (step.status === 'In Progress') dotColor = '#fec94c';
                if (step.status === 'Completed') dotColor = '#2ab8a3';
                
                // SVG Snake Road
                const svg = document.createElementNS(svgNS, "svg");
                svg.setAttribute("viewBox", "0 0 240 80");
                svg.setAttribute("preserveAspectRatio", "none");
                svg.style.position = 'absolute';
                svg.style.left = '50%';
                svg.style.top = '0';
                svg.style.width = '100%';
                svg.style.height = '80px';
                svg.style.pointerEvents = 'none';
                svg.style.zIndex = '1';

                const path = document.createElementNS(svgNS, "path");
                if (index < data.length - 1) {
                    if (isTop) {
                        path.setAttribute("d", "M 0 15 C 120 15, 120 65, 240 65");
                    } else {
                        path.setAttribute("d", "M 0 65 C 120 65, 120 15, 240 15");
                    }
                } else {
                    svg.style.width = '50%';
                    svg.setAttribute("viewBox", "0 0 120 80");
                    path.setAttribute("d", `M 0 ${isTop ? 15 : 65} L 120 ${isTop ? 15 : 65}`);
                }
                path.setAttribute("stroke", "url(#roadGradient)");
                path.setAttribute("stroke-width", "14");
                path.setAttribute("vector-effect", "non-scaling-stroke");
                path.setAttribute("fill", "transparent");
                path.setAttribute("stroke-linecap", "round");
                svg.appendChild(path);

                const dashedPath = document.createElementNS(svgNS, "path");
                dashedPath.setAttribute("d", path.getAttribute("d"));
                dashedPath.setAttribute("stroke", "#ffffff");
                dashedPath.setAttribute("stroke-width", "2");
                dashedPath.setAttribute("vector-effect", "non-scaling-stroke");
                dashedPath.setAttribute("stroke-dasharray", "12, 8");
                dashedPath.setAttribute("fill", "transparent");
                dashedPath.setAttribute("stroke-linecap", "round");
                svg.appendChild(dashedPath);

                dotWrapper.appendChild(svg);
                
                // The Dot
                const dot = document.createElement('div');
                dot.style.position = 'absolute';
                dot.style.left = '50%';
                dot.style.top = isTop ? '15px' : '65px';
                dot.style.transform = 'translate(-50%, -50%)';
                dot.style.width = '20px';
                dot.style.height = '20px';
                dot.style.borderRadius = '50%';
                dot.style.background = '#fff';
                dot.style.border = '4px solid ' + dotColor;
                dot.style.boxShadow = '0 0 0 4px rgba(255,255,255,0.9), 0 4px 10px rgba(0,0,0,0.15)';
                dot.style.zIndex = '3';
                dotWrapper.appendChild(dot);
                
                // Connector line (shorter to reduce vertical space)
                const connector = document.createElement('div');
                connector.style.position = 'absolute';
                connector.style.left = '50%';
                connector.style.transform = 'translateX(-50%)';
                connector.style.width = '2px';
                connector.style.background = dotColor;
                connector.style.opacity = '0.5';
                
                if (isTop) {
                    connector.style.bottom = '65px'; 
                    connector.style.height = '15px'; 
                } else {
                    connector.style.top = '65px'; 
                    connector.style.height = '15px';
                }
                dotWrapper.appendChild(connector);
                
                // The Card Wrapper (closer to the dot)
                const cardWrapper = document.createElement('div');
                cardWrapper.style.position = 'absolute';
                cardWrapper.style.left = '50%';
                cardWrapper.style.transform = 'translateX(-50%)';
                cardWrapper.style.width = '100%';
                cardWrapper.style.maxWidth = '250px';
                cardWrapper.style.display = 'flex';
                cardWrapper.style.justifyContent = 'center';
                if (isTop) {
                    cardWrapper.style.bottom = '80px'; 
                } else {
                    cardWrapper.style.top = '80px';
                }
                
                // The Card
                const card = document.createElement('div');
                card.className = 'roadmap-node';
                card.style.width = '100%';
                card.style.position = 'relative';
                card.style.borderTop = isTop ? ('4px solid ' + dotColor) : '';
                card.style.borderBottom = !isTop ? ('4px solid ' + dotColor) : '';
                card.style.background = '#fff';
                card.style.borderRadius = '12px';
                card.style.padding = '0.75rem'; // more compact padding
                card.style.boxShadow = '0 8px 30px rgba(31, 38, 135, 0.07)';
                card.style.cursor = 'pointer';
                card.style.transition = 'transform 0.3s, box-shadow 0.3s';
                
                card.onmouseover = () => {
                    card.style.transform = 'translateY(-5px)';
                    card.style.boxShadow = '0 12px 40px rgba(31, 38, 135, 0.12)';
                };
                card.onmouseout = () => {
                    card.style.transform = 'translateY(0)';
                    card.style.boxShadow = '0 8px 30px rgba(31, 38, 135, 0.07)';
                };
                
                card.onclick = () => {
                    if (window.currentRole === 'admin') window.roadmapEditStep(step);
                };
                
                // Fix badge: embedded inside card padding, perfectly sized
                card.innerHTML = `
                    <div style='position:absolute; top: 10px; right: 10px; font-size: 0.5rem; font-weight: 800; padding: 2px 6px; border-radius: 10px; color: #fff; background: ${dotColor}; text-transform: uppercase; box-shadow: 0 2px 4px rgba(0,0,0,0.1); letter-spacing: 0.05em;'>${window.esc(step.status) || 'Pending'}</div>
                    <div style='font-size: 0.6rem; color: #1e3a8a; font-weight: 800; text-transform: uppercase; margin-bottom: 2px; letter-spacing: 0.05em;'>Phase ${index + 1}</div>
                    <div style='font-size: 0.85rem; color: #0f172a; font-weight: 700; margin-bottom: 4px; line-height: 1.2; padding-right: 50px;'>${window.esc(step.step_name)}</div>
                    ${step.description ? `<div style='font-size: 0.7rem; color: #475569; line-height: 1.35;'>${window.esc(step.description)}</div>` : ''}
                `;
                
                cardWrapper.appendChild(card);
                dotWrapper.appendChild(cardWrapper);
                container.appendChild(dotWrapper);
            });
        });
};

window.roadmapEditStep = function(step) {
    document.getElementById('roadmap-id').value = step.id || '';
    document.getElementById('roadmap-step-name').value = step.step_name;
    document.getElementById('roadmap-desc').value = step.description || '';
    
    document.getElementById('roadmap-modal').style.display = 'flex';
};

window.roadmapSaveStep = function(e) {
    if (e) e.preventDefault();
    if (!window.currentClientId) return alert('No client selected.');
    
    const id = document.getElementById('roadmap-id').value;
    const name = document.getElementById('roadmap-step-name').value.trim();
    const desc = document.getElementById('roadmap-desc').value.trim();
    const btn = document.getElementById('roadmap-save-btn');
    
    btn.disabled = true;
    btn.innerText = 'Saving...';
    
    const payload = {
        client_id: window.currentClientId,
        step_name: name,
        description: desc || null
    };
    
    let promise;
    if (id) {
        promise = window.supabaseClient.from('gantt_client_roadmap').update(payload).eq('id', id);
    } else {
        promise = window.supabaseClient.from('gantt_client_roadmap').insert([payload]);
    }
    
    promise.then(({error}) => {
        btn.disabled = false;
        btn.innerText = 'Save Step';
        if (error) {
            alert('Failed to save step: ' + error.message);
        } else {
            document.getElementById('roadmap-modal').style.display = 'none';
            document.getElementById('roadmap-form').reset();
            document.getElementById('roadmap-id').value = '';
            window.roadmapLoadData();
        }
    });
};

window.roadmapDeleteStep = function(e) {
    if (e) e.preventDefault();
    const id = document.getElementById('roadmap-id').value;
    if (!id) return;
    
    if (confirm('Are you sure you want to delete this step?')) {
        const btn = document.getElementById('roadmap-delete-btn');
        btn.disabled = true;
        btn.innerText = 'Deleting...';
        window.supabaseClient.from('gantt_client_roadmap').delete().eq('id', id).then(({error}) => {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-trash"></i> Delete';
            if (error) {
                alert('Failed to delete step: ' + error.message);
            } else {
                document.getElementById('roadmap-modal').style.display = 'none';
                document.getElementById('roadmap-form').reset();
                document.getElementById('roadmap-id').value = '';
                document.getElementById('roadmap-delete-btn').style.display = 'none';
                window.roadmapLoadData();
            }
        });
    }
};

window.addEventListener('clientChanged', function() {
    if (window.roadmapLoadData) window.roadmapLoadData();
});

