// --- DASHBOARD CORE LOGIC ---
// Shared across index.html, admin.html, and client.html

let tasks = [];
let currentRole = 'client';
let selectedMonthFilter = "";

window.handleMonthFilterChange = function(val) {
    selectedMonthFilter = val;
    renderDynamicContent(false);
};

function getFilteredTasks() {
    if (!selectedMonthFilter) return tasks;
    const mNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    
    return tasks.filter(t => {
        const s = new Date(t.start_date);
        const e = new Date(t.end_date);
        if (isNaN(s) || isNaN(e)) return false;
        
        let curr = new Date(s.getFullYear(), s.getMonth(), 1);
        const endMonth = new Date(e.getFullYear(), e.getMonth(), 1);
        
        while (curr <= endMonth) {
            if (mNames[curr.getMonth()] === selectedMonthFilter) return true;
            curr.setMonth(curr.getMonth() + 1);
        }
        return false;
    });
}

let phaseOrder = [
    '-1. Pre-engagement',
    'Day 0. Kickoff',
    '1. Scope alignment',
    '2. Discovery',
    '3. Diagnosis',
    '4. Design exploration',
    '5. Roadmap',
    'Post-5. Handholding starts'
];

let projectStart = new Date('2026-04-01');
let projectEnd = new Date('2026-10-01');
let totalDuration = projectEnd - projectStart;

function updateProjectDates() {
    let clientStart = null;
    let clientEnd = null;

    if (window.globalClients && window.currentClientId) {
        const client = window.globalClients.find(c => c.id === window.currentClientId);
        if (client) {
            if (client.project_start_date) clientStart = new Date(client.project_start_date);
            if (client.project_end_date) clientEnd = new Date(client.project_end_date);
        }
    }

    let dynamicStart = null;
    let dynamicEnd = null;

    if (!tasks || tasks.length === 0) {
        const now = new Date();
        dynamicStart = new Date(now.getFullYear(), now.getMonth(), 1);
        dynamicEnd = new Date(now.getFullYear(), now.getMonth() + 2, 0); // default to 2 months window
    } else {
        const starts = tasks.map(t => new Date(t.start_date)).filter(d => !isNaN(d));
        const ends = tasks.map(t => new Date(t.end_date)).filter(d => !isNaN(d));
        
        if (starts.length > 0 && ends.length > 0) {
            dynamicStart = new Date(Math.min(...starts));
            dynamicEnd = new Date(Math.max(...ends));
            
            // Add buffer to start and end for better visualization
            dynamicStart.setDate(dynamicStart.getDate() - 7); // 7 days before
            dynamicEnd.setDate(dynamicEnd.getDate() + 14); // 14 days after
        } else {
            const now = new Date();
            dynamicStart = new Date(now.getFullYear(), now.getMonth(), 1);
            dynamicEnd = new Date(now.getFullYear(), now.getMonth() + 2, 0);
        }
    }

    // Apply explicit overrides if they exist
    projectStart = (clientStart && !isNaN(clientStart)) ? clientStart : dynamicStart;
    projectEnd = (clientEnd && !isNaN(clientEnd)) ? clientEnd : dynamicEnd;
    
    // Add 24 hours to project end date to cover the entire final day in the timeline UI
    projectEnd.setHours(23, 59, 59);

    totalDuration = projectEnd - projectStart;
}

const collapsedPhases = new Set(phaseOrder.concat(['unmatched'])); // For Detailed Gantt (collapsed by default)
const collapsedTimelinePhases = new Set(phaseOrder.concat(['unmatched'])); // For Timeline (collapsed by default)
const seenPhases = new Set(phaseOrder); // Allow 'unmatched' (Unassigned Phase) into phaseOrder if blank-phase tasks exist

function getPhaseDisplayName(phase) {
    if (!phase || phase === 'unmatched') return 'Unassigned Phase';
    return phase;
}

function formatDateForTable(dateStr) {
    if (!dateStr || dateStr === '-') return '-';
    let clean = dateStr;
    if (clean.includes('T')) clean = clean.split('T')[0];

    const parts = clean.split('-');
    if (parts.length === 3) {
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const mIdx = parseInt(parts[1], 10) - 1;
        if (mIdx >= 0 && mIdx < 12) {
            return `${parseInt(parts[2], 10)}-${months[mIdx]}`;
        }
    }
    return dateStr;
}

function getMatchedPhase(task) {
    const rawPhase = (task.phase || '').trim();
    if (!rawPhase) return 'unmatched';
    const match = phaseOrder.find(p => p.toLowerCase() === rawPhase.toLowerCase());
    if (match) return match;
    const cleanRaw = rawPhase.replace(/^[-\d.]+\s*/, '').toLowerCase();
    const matchClean = phaseOrder.find(p => p.replace(/^[-\d.]+\s*/, '').toLowerCase() === cleanRaw);
    if (matchClean) return matchClean;
    return rawPhase;
}

function getPhaseSortKey(phaseName) {
    if (!phaseName || phaseName === 'unmatched') return { primary: 9999, secondary: 9999 };
    
    const pTasks = (tasks || []).filter(t => getMatchedPhase(t) === phaseName);
    
    // 1. Check if any task in this phase has an explicit numeric phase_order
    const numericOrders = pTasks.map(t => t.phase_order).filter(v => v !== null && v !== undefined && !isNaN(v) && v !== '');
    if (numericOrders.length > 0) {
        return { primary: Math.min(...numericOrders), secondary: 0 };
    }

    // 2. Parse leading number from phaseName string (e.g. "-1. Pre-engagement", "1. Engagement", "Day 0. Kickoff", "Post-5")
    const trim = (phaseName || '').trim();
    if (trim.toLowerCase().startsWith('day 0')) return { primary: 0, secondary: 0 };
    if (trim.toLowerCase().startsWith('post-5')) return { primary: 5.5, secondary: 0 };

    const numMatch = trim.match(/^(-?\d+(\.\d+)?)/);
    if (numMatch) {
        return { primary: parseFloat(numMatch[1]), secondary: 0 };
    }

    // 3. Fallback to earliest start_date of tasks in phase
    const starts = pTasks.map(t => new Date(t.start_date).getTime()).filter(d => !isNaN(d));
    const ends = pTasks.map(t => new Date(t.end_date).getTime()).filter(d => !isNaN(d));
    if (starts.length > 0) {
        return {
            primary: Math.min(...starts) / 100000000000,
            secondary: ends.length > 0 ? Math.min(...ends) / 100000000000 : 0
        };
    }

    return { primary: 999, secondary: 999 };
}

function sortPhases(phasesArr) {
    return phasesArr.sort((a, b) => {
        const keyA = getPhaseSortKey(a);
        const keyB = getPhaseSortKey(b);
        if (keyA.primary !== keyB.primary) return keyA.primary - keyB.primary;
        if (keyA.secondary !== keyB.secondary) return keyA.secondary - keyB.secondary;
        return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    });
}

function renderDynamicContent(resetCollapsed = true) {
    updateProjectDates();

    const matchedInTasks = new Set(tasks.map(t => getMatchedPhase(t)).filter(Boolean));
    matchedInTasks.forEach(p => {
        if (!seenPhases.has(p)) {
            seenPhases.add(p);
            if (!phaseOrder.includes(p)) phaseOrder.push(p);
            collapsedPhases.add(p);
            collapsedTimelinePhases.add(p);
        }
    });

    sortPhases(phaseOrder);

    if (resetCollapsed) {
        collapsedPhases.clear();
        collapsedTimelinePhases.clear();
        seenPhases.clear();
        phaseOrder.concat(Array.from(matchedInTasks)).forEach(p => {
            collapsedPhases.add(p);
            collapsedTimelinePhases.add(p);
            seenPhases.add(p);
        });
    }

    window.ganttPhaseOrder = phaseOrder;
    window.ganttTasks = tasks;
    window.ganttGetMatchedPhase = getMatchedPhase;

    renderGantt();
    renderTable();
    updateGauges();

    if (typeof window.roadmapLoadData === 'function') {
        window.roadmapLoadData();
    }
}

window.toggleTimelinePhase = function(phase) {
    if (collapsedTimelinePhases.has(phase)) {
        collapsedTimelinePhases.delete(phase);
    } else {
        collapsedTimelinePhases.add(phase);
    }
    
    // Toggle task rows visibility in DOM without re-rendering everything
    const phaseTasks = document.querySelectorAll(`.task-row-timeline[data-phase="${phase}"]`);
    const isCollapsed = collapsedTimelinePhases.has(phase);
    
    phaseTasks.forEach(row => {
        if (isCollapsed) {
            row.classList.add('collapsed-task');
        } else {
            row.classList.remove('collapsed-task');
        }
    });

    // Update toggle icon
    const headerRow = document.querySelector(`.timeline-phase-row[data-phase="${phase}"]`);
    if (headerRow) {
        const icon = headerRow.querySelector('.phase-toggle-icon');
        if (icon) {
            icon.style.transform = isCollapsed ? 'rotate(-90deg)' : 'rotate(0deg)';
        }
    }
};

window.toggleTablePhase = function(phase) {
    if (collapsedPhases.has(phase)) {
        collapsedPhases.delete(phase);
    } else {
        collapsedPhases.add(phase);
    }
    
    // Toggle task rows visibility in DOM
    const phaseTasks = document.querySelectorAll(`.table-task-row[data-phase="${phase}"]`);
    const isCollapsed = collapsedPhases.has(phase);
    
    phaseTasks.forEach(row => {
        if (isCollapsed) {
            row.classList.add('collapsed-task');
        } else {
            row.classList.remove('collapsed-task');
        }
    });

    // Update toggle icon
    const headerRow = document.querySelector(`.table-phase-row[data-phase="${phase}"]`);
    if (headerRow) {
        const icon = headerRow.querySelector('.phase-toggle-icon');
        if (icon) {
            icon.style.transform = isCollapsed ? 'rotate(-90deg)' : 'rotate(0deg)';
        }
    }
};

window.fetchTasks = async function () {
    if (!window.supabaseClient) return;

    let query = window.supabaseClient.from('gantt_tasks').select('*');
    if (window.currentClientId) {
        query = query.eq('client_id', window.currentClientId);
    }

    const { data, error } = await query.order('created_at', { ascending: true });

    if (error) {
        console.error('Error fetching tasks:', error);
        return;
    }

    tasks = data || [];
    renderDynamicContent(false);
};

window.esc = function (str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
};

// --- GANTT RENDERING ---

function renderGantt() {
    const wrapper = document.getElementById('gantt-wrapper');
    if (!wrapper) return;

    // Create Tooltip if not exists
    let tooltip = document.querySelector('.vg-tooltip');
    if (!tooltip) {
        tooltip = document.createElement('div');
        tooltip.className = 'vg-tooltip';
        document.body.appendChild(tooltip);
    }

    // Render Legend separately into its container
    const legendContainer = document.getElementById('vg-legend-container');
    if (legendContainer) {
        legendContainer.innerHTML = `
            <div class="vg-legend">
                <div class="vg-legend-item"><span class="vg-legend-dot completed"></span>COMPLETED</div>
                <div class="vg-legend-item"><span class="vg-legend-dot in-progress"></span>IN PROGRESS</div>
                <div class="vg-legend-item"><span class="vg-legend-dot client-pending"></span>CLIENT PENDING</div>
                <div class="vg-legend-item"><span class="vg-legend-dot pending"></span>PENDING</div>
            </div>
        `;
    }

    // Generate Date Header HTML (Continuous 5-day intervals)
    const weekLabels = [];
    let curr = new Date(projectStart);
    while (curr <= projectEnd) {
        const left = ((curr - projectStart) / totalDuration) * 100;
        if (left >= 0 && left <= 100) {
            const d = curr.getDate();
            let style = `left:${left}%`;
            if (left < 1) style += `; transform: translateX(0); left: 2px;`;
            if (left > 99) style += `; transform: translateX(-100%); left: auto; right: 2px;`;

            weekLabels.push(`<div class="vg-week-label" style="${style}">${d}</div>`);
        }
        curr.setDate(curr.getDate() + 5);
    }

    // Dynamic Month Header Generation
    const monthHtmlArr = [];
    const tempDate = new Date(projectStart);
    tempDate.setDate(1);
    
    const projectEndLimit = new Date(projectEnd);
    projectEndLimit.setMonth(projectEndLimit.getMonth() + 1);
    projectEndLimit.setDate(1);
    
    while (tempDate < projectEndLimit) {
        const monthStart = new Date(tempDate);
        const monthEnd = new Date(tempDate);
        monthEnd.setMonth(monthEnd.getMonth() + 1);
        
        const vStart = Math.max(monthStart, projectStart);
        const vEnd = Math.min(monthEnd, projectEnd);
        
        if (vEnd > vStart) {
            const width = ((vEnd - vStart) / totalDuration) * 100;
            const monthName = monthStart.toLocaleString('en-US', { month: 'short' });
            monthHtmlArr.push(`<span style="width:${width}%">${monthName}</span>`);
        }
        tempDate.setMonth(tempDate.getMonth() + 1);
    }
    const monthHtml = monthHtmlArr.join('');

    // Today Indicator
    const today = new Date();
    let todayLineHtml = '';
    if (today >= projectStart && today <= projectEnd) {
        const todayLeft = ((today - projectStart) / totalDuration) * 100;
        const dateStr = today.toLocaleDateString('en-US', { day: '2-digit', month: 'short' });
        todayLineHtml = `
            <div class="vg-today-line" style="left: ${todayLeft}%; z-index: 20;">
                <div class="vg-today-tag">
                    ${dateStr}
                </div>
            </div>
        `;
    }

    let html = `
        <div class="vg-header">
            <div class="vg-task-col">Task List</div>
            <div class="vg-time-col">
                <div class="vg-months" style="display:flex;">
                    ${monthHtml}
                </div>
                <div class="vg-weeks">
                    ${weekLabels.join('')}
                    ${todayLineHtml}
                </div>
            </div>
        </div>
    `;

    const activeTasks = getFilteredTasks();

    phaseOrder.forEach(phase => {
        const phaseTasks = activeTasks
            .filter(t => getMatchedPhase(t) === phase)
            .sort((a, b) => {
                const d = new Date(a.start_date) - new Date(b.start_date);
                if (d !== 0 && !isNaN(d)) return d;
                const dEnd = new Date(a.end_date) - new Date(b.end_date);
                if (dEnd !== 0 && !isNaN(dEnd)) return dEnd;
                return new Date(a.created_at || 0) - new Date(b.created_at || 0);
            });
        if (phaseTasks.length === 0) return;

        const isCollapsed = collapsedTimelinePhases.has(phase);
        const toggleIcon = isCollapsed ? 'transform:rotate(-90deg);' : 'transform:rotate(0deg);';

        const validPhaseTasks = phaseTasks.filter(t => t.start_date && t.end_date && !isNaN(new Date(t.start_date)) && !isNaN(new Date(t.end_date)));
        let summaryPillHtml = '';
        if (validPhaseTasks.length > 0) {
            const pStart = new Date(Math.min(...validPhaseTasks.map(t => new Date(t.start_date))));
            const pEnd = new Date(Math.max(...validPhaseTasks.map(t => new Date(t.end_date))));
            const completed = phaseTasks.filter(t => (t.status || '').trim().toLowerCase() === 'completed').length;
            const inProgress = phaseTasks.filter(t => (t.status || '').trim().toLowerCase() === 'in progress').length;
            const clientPending = phaseTasks.filter(t => (t.status || '').trim().toLowerCase() === 'pending from client').length;
            const pending = phaseTasks.length - completed - inProgress - clientPending;

            const basePhaseTasks = phaseTasks.filter(t => !(t.custom_fields && t.custom_fields.is_addon === true));
            const divisor = basePhaseTasks.length > 0 ? basePhaseTasks.length : Math.max(1, phaseTasks.length);
            const compPercent = phaseTasks.length > 0 ? Math.round((completed / divisor) * 100) : 0;

            const barCompPercent = phaseTasks.length > 0 ? Math.round((completed / phaseTasks.length) * 100) : 0;
            const progPercent = phaseTasks.length > 0 ? Math.round((inProgress / phaseTasks.length) * 100) : 0;
            const clientPercent = phaseTasks.length > 0 ? Math.round((clientPending / phaseTasks.length) * 100) : 0;

            const tooltipData = JSON.stringify({
                name: getPhaseDisplayName(phase),
                status: compPercent >= 100 ? 'Completed' : (barCompPercent + progPercent + clientPercent > 0 ? 'In Progress' : 'Pending'),
                owner: '-',
                total: phaseTasks.length,
                completed: completed,
                inProgress: inProgress,
                clientPending: clientPending,
                pending: pending
            });

            summaryPillHtml = renderPill(pStart, pEnd, getPhaseDisplayName(phase), getPhaseDisplayName(phase), true, barCompPercent, progPercent, clientPercent, compPercent + '%', tooltipData, '');
        }

        // Phase Row Header matching the Detailed Gantt exactly
        html += `
            <div class="vg-phase-row timeline-phase-row" data-phase="${esc(phase)}" style="background-color: #f1f5f9; color: var(--primary-blue); font-weight: 700; border-bottom: 2px solid var(--border-color); cursor: pointer;" onclick="window.toggleTimelinePhase(this.getAttribute('data-phase'))">
                <div class="vg-task-col" style="display: flex; align-items: center; padding: 0.8rem 1rem;">
                    <span class="phase-toggle-icon" style="display:inline-block; transition:transform 0.3s; margin-right: 10px; ${toggleIcon}">▼</span> 
                    ${esc(getPhaseDisplayName(phase))} (${phaseTasks.length})
                </div>
                <div class="vg-time-col" style="position:relative; height:45px; background-color: #f1f5f9; border-bottom: none;">
                    ${summaryPillHtml}
                </div>
            </div>
        `;

        // Always render tasks, just use CSS 'collapsed-task' to hide them
        phaseTasks.forEach(task => {
            const tooltipData = JSON.stringify({
                name: task.name,
                status: task.status || 'Pending',
                owner: task.owner
            });
            let statusClass = getStatusClass(task.status);

            let isRecurring = false;
            if (task.custom_fields) {
                for (const key in task.custom_fields) {
                    const val = String(task.custom_fields[key]).toLowerCase();
                    if (val.includes('month') || val.includes('quarter') || val.includes('annual') || val.includes('ongoing')) {
                        isRecurring = true;
                        break;
                    }
                }
            }
            if (isRecurring) statusClass += ' recurring-pill';

            const collapsedClass = isCollapsed ? 'collapsed-task' : '';
            const isAddon = task.custom_fields && task.custom_fields.is_addon === true;

            const addonBadgeHtmlTimeline = isAddon ? `<br><span style="background-color: #16a34a; color: white; padding: 2px 6px; border-radius: 12px; font-size: 0.65rem; font-weight: 700; display: inline-block; margin-top: 4px; text-transform: uppercase; letter-spacing: 0.5px; white-space: nowrap;">Add-on</span>` : '';

            html += `
            <div class="vg-phase-row task-row-timeline ${collapsedClass}" data-phase="${esc(phase)}">
                <div class="vg-task-col" style="padding-left: 40px; font-weight:normal; font-size:0.9rem; color:#475569; border-bottom: 1px solid #f1f5f9;">
                    ${esc(task.name)}${addonBadgeHtmlTimeline}
                </div>
                <div class="vg-time-col" style="position:relative; height:45px; border-bottom: 1px solid #f1f5f9;">
                    ${renderPill(new Date(task.start_date), new Date(task.end_date), task.name, task.id, false, 0, 0, 0, '', tooltipData, statusClass)}
                </div>
            </div>
            `;
        });
    });

    wrapper.innerHTML = html;
    setupPillInteractions(tooltip);
}

function renderPill(start, end, desc, id, isSummary = false, compP = 0, progP = 0, clientP = 0, progressText = '', tooltipData = '', statusClass = '') {
    if (isNaN(start) || isNaN(end)) return '';
    const left = ((start - projectStart) / totalDuration) * 100;
    const visualEnd = new Date(end);
    visualEnd.setHours(23, 59, 59);
    const width = ((visualEnd - start) / totalDuration) * 100;

    let className = isSummary ? 'vg-pill vg-summary-pill' : 'vg-pill';
    if (statusClass) className += ` ${statusClass}`;

    const targetAttr = id ? `data-target="row-${id}"` : '';
    const descAttr = `data-desc="${esc(desc)}"`;
    const tooltipAttr = tooltipData ? `data-tooltip-info='${tooltipData.replace(/'/g, "&apos;")}'` : '';

    const isNarrow = width < 8;
    const isExceeded = parseInt(progressText, 10) > 100;
    const labelClass = `${isNarrow ? 'pill-progress-text outside' : 'pill-progress-text'}${isExceeded ? ' exceeded' : ''}`;

    let content = '';
    if (isSummary) {
        const comp = compP;
        const progPlusComp = compP + progP;
        const clientPlusProgPlusComp = compP + progP + clientP;

        content = `
            <div class="vg-progress-bar-layered">
                <div class="vg-layer pending" style="width:100%"></div>
                ${clientPlusProgPlusComp > 0 ? `<div class="vg-layer client-pending" style="width:${clientPlusProgPlusComp}%"></div>` : ''}
                ${progPlusComp > 0 ? `<div class="vg-layer in-progress" style="width:${progPlusComp}%"></div>` : ''}
                ${comp > 0 ? `<div class="vg-layer completed" style="width:${comp}%"></div>` : ''}
            </div>
            ${(isSummary && progressText !== '') ? `<span class="${labelClass}">${esc(progressText)}</span>` : (progressText ? `<span class="${labelClass}">${esc(progressText)}</span>` : '')}
        `;
    } else {
        content = progressText ? `<span class="${labelClass}">${esc(progressText)}</span>` : '';
    }

    return `
        <div class="${className}" 
             style="left:${left}%; width:${width}%; overflow:visible; cursor:pointer;"
             data-start="${start.toISOString()}"
             data-end="${end.toISOString()}"
             ${targetAttr}
             ${descAttr}
             ${tooltipAttr}>
             ${content}
        </div>
    `;
}

function setupPillInteractions(tooltip) {
    document.querySelectorAll('.vg-pill').forEach(pill => {
        pill.addEventListener('mouseenter', (e) => {
            const start = pill.getAttribute('data-start');
            const end = pill.getAttribute('data-end');
            const desc = pill.getAttribute('data-desc') || '';
            const tDataStr = pill.getAttribute('data-tooltip-info');

            if (tDataStr) {
                const tData = JSON.parse(tDataStr);
                if (pill.classList.contains('vg-summary-pill')) {
                    tooltip.innerHTML = `
                        <div class="tooltip-dates">${formatDateForTable(start)} — ${formatDateForTable(end)}</div>
                        <div class="tooltip-body" style="margin-top:4px;">
                            <div class="tooltip-row"><span class="tooltip-label">Total activities:</span><span class="tooltip-value">${tData.total}</span></div>
                            <div class="tooltip-row"><span class="tooltip-label">Completed:</span><span class="tooltip-value">${tData.completed}</span></div>
                            <div class="tooltip-row"><span class="tooltip-label">In Progress:</span><span class="tooltip-value">${tData.inProgress}</span></div>
                            ${tData.clientPending > 0 ? `<div class="tooltip-row"><span class="tooltip-label">Client Pending:</span><span class="tooltip-value">${tData.clientPending}</span></div>` : `<div class="tooltip-row"><span class="tooltip-label">Client Pending:</span><span class="tooltip-value">0</span></div>`}
                            <div class="tooltip-row"><span class="tooltip-label">Pending:</span><span class="tooltip-value">${tData.pending}</span></div>
                        </div>
                    `;
                } else {
                    tooltip.innerHTML = `
                        <div class="tooltip-header">
                            <span class="tooltip-dates">${formatDateForTable(start)} — ${formatDateForTable(end)}</span>
                            <span class="tooltip-title"><i class="fas fa-tasks"></i> ${esc(tData.name)}</span>
                        </div>
                        <div class="tooltip-body">
                            <div class="tooltip-row"><span class="tooltip-label">Status:</span><span class="tooltip-value" style="color:${tData.status === 'Completed' ? '#166534' : (tData.status === 'In Progress' ? '#854d0e' : '#64748b')}">${esc(tData.status)}</span></div>
                        </div>
                    `;
                }
            } else {
                tooltip.innerHTML = `
                    <span class="tooltip-dates">${formatDateForTable(start)} — ${formatDateForTable(end)}</span>
                    <span class="tooltip-title">Details</span>
                    <span class="tooltip-desc">${esc(desc)}</span>
                `;
            }
            tooltip.style.display = 'block';

            let x = e.pageX + 5;
            let y = e.pageY + 5;
            const tooltipWidth = tooltip.offsetWidth || 280;
            const tooltipHeight = tooltip.offsetHeight || 120;
            if (x + tooltipWidth + 15 > window.innerWidth) x = e.pageX - tooltipWidth - 5;
            if (e.clientY + tooltipHeight + 15 > window.innerHeight) y = e.pageY - tooltipHeight - 5;
            tooltip.style.left = x + 'px';
            tooltip.style.top = y + 'px';
        });

        pill.addEventListener('mousemove', (e) => {
            let x = e.pageX + 5;
            let y = e.pageY + 5;
            const tooltipWidth = tooltip.offsetWidth || 280;
            const tooltipHeight = tooltip.offsetHeight || 120;

            if (x + tooltipWidth + 15 > window.innerWidth) {
                x = e.pageX - tooltipWidth - 5;
            }

            if (e.clientY + tooltipHeight + 15 > window.innerHeight) {
                y = e.pageY - tooltipHeight - 5;
            }

            tooltip.style.left = x + 'px';
            tooltip.style.top = y + 'px';
        });

        pill.addEventListener('mouseleave', () => {
            tooltip.style.display = 'none';
        });

        pill.addEventListener('click', (e) => {
            const desc = pill.getAttribute('data-desc');
            const targetId = pill.getAttribute('data-target');

            if (pill.classList.contains('vg-summary-pill') && desc) {
                const phaseRowId = `phase-row-${desc.replace(/[^a-z0-9]/gi, '-').toLowerCase()}`;
                const targetRow = document.getElementById(phaseRowId);
                if (targetRow) {
                    targetRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    targetRow.classList.add('row-highlight');
                    setTimeout(() => targetRow.classList.remove('row-highlight'), 3000);
                }
            } else if (targetId) {
                const targetRow = document.getElementById(targetId);
                if (targetRow) {
                    targetRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    targetRow.classList.add('row-highlight');
                    setTimeout(() => targetRow.classList.remove('row-highlight'), 3000);
                }
            }
            e.stopPropagation();
        });
    });
}

// --- TABLE RENDERING ---

function renderTable() {
    const tbody = document.getElementById('task-table-body');
    if (!tbody) return;

    let tableHtml = '';

    let clientConfig = {
        standard: {
            sub_phase: true, description: true, owner: true,
            participants: true, output: true, start_date: true,
            end_date: true, duration: true, link: true
        },
        custom: []
    };
    if (window.globalClients && window.currentClientId) {
        const client = window.globalClients.find(c => c.id === window.currentClientId);
        if (client && client.gantt_columns) {
            clientConfig = {
                order: client.gantt_columns.order || null,
                standard: { ...clientConfig.standard, ...(client.gantt_columns.standard || {}) },
                custom: client.gantt_columns.custom || []
            };
        }
    }

    const isAdmin = ['admin', 'global_admin', 'project_admin'].includes(window.currentRole);

    if (!clientConfig.order) {
        clientConfig.order = ['sub_phase', 'name', 'description', 'owner', 'participants', 'output', 'start_date', 'end_date', 'duration'];
        if (clientConfig.custom) {
            clientConfig.custom.forEach(c => clientConfig.order.push(c.id));
        }
        clientConfig.order.push('status', 'link');
    }
    window.clientConfig = clientConfig;

    const standardHeaderTitles = {
        sub_phase: 'Sub-phase',
        name: 'Task',
        description: 'Description',
        owner: 'Owner',
        participants: 'Participants',
        output: 'Output',
        start_date: 'Start',
        end_date: 'End',
        duration: 'Days',
        status: 'Status',
        link: 'Link/Comments'
    };

    const colStyles = {
        sub_phase: 'min-width:150px; padding-right:15px;',
        name: 'min-width:250px; padding-right:15px;',
        description: 'min-width:200px; padding-right:15px;',
        output: 'min-width:150px; padding-right:15px;',
        start_date: 'min-width:100px; padding-right:15px; text-align:center;',
        end_date: 'min-width:100px; padding-right:15px; text-align:center;',
        duration: 'min-width:70px; padding-right:15px; text-align:center;',
        status: 'min-width:110px; padding-right:15px; text-align:center;',
        owner: 'min-width:100px; padding-right:15px;',
        participants: 'min-width:150px; padding-right:15px;',
        link: 'min-width:120px;'
    };

    const thead = document.getElementById('gantt-table-header');
    if (thead) {
        let headerHtml = '<tr><th style="text-align:center; min-width:70px;">Sr No</th>';
        
        clientConfig.order.forEach(col => {
            const style = colStyles[col] ? ` style="${colStyles[col]}"` : '';
            if (col === 'name' || col === 'status') {
                headerHtml += `<th${style}>${standardHeaderTitles[col]}</th>`;
            } else if (standardHeaderTitles[col]) {
                if (clientConfig.standard[col] !== false) {
                    headerHtml += `<th${style}>${standardHeaderTitles[col]}</th>`;
                }
            } else {
                const customCol = clientConfig.custom.find(c => c.id === col);
                if (customCol) {
                    headerHtml += `<th${style}>${esc(customCol.name)}</th>`;
                }
            }
        });
        
        headerHtml += '</tr>';
        thead.innerHTML = headerHtml;
    }

    let numCols = 1;
    clientConfig.order.forEach(col => {
        if (col === 'name' || col === 'status') numCols++;
        else if (standardHeaderTitles[col]) {
            if (clientConfig.standard[col] !== false) {
                numCols++;
            }
        } else {
            const customCol = clientConfig.custom.find(c => c.id === col);
            if (customCol) numCols++;
        }
    });

    const activeTasks = getFilteredTasks();
    let srNoGlobal = 1;

    phaseOrder.forEach(phase => {
        const phaseTasks = activeTasks
            .filter(t => getMatchedPhase(t) === phase)
            .sort((a, b) => {
                const d = new Date(a.start_date) - new Date(b.start_date);
                if (d !== 0 && !isNaN(d)) return d;
                const dEnd = new Date(a.end_date) - new Date(b.end_date);
                if (dEnd !== 0 && !isNaN(dEnd)) return dEnd;
                return new Date(a.created_at || 0) - new Date(b.created_at || 0);
            });
        if (phaseTasks.length === 0) return;

        const isCollapsed = collapsedPhases.has(phase);
        let srNoInPhase = 1;

        const phaseRowId = `phase-row-${phase.replace(/[^a-z0-9]/gi, '-').toLowerCase()}`;
        const unassignedHint = (phase === 'unmatched' && isAdmin)
            ? '<span style="margin-left:10px; font-size:0.76rem; font-weight:600; color:#b45309; background:#fef3c7; padding:2px 8px; border-radius:99px;">Missing phase — assign a phase below or delete</span>'
            : '';
        tableHtml += `
            <tr id="${phaseRowId}" class="table-phase-row" data-phase="${esc(phase)}" onclick="event.preventDefault(); event.stopPropagation(); window.toggleTablePhase(this.getAttribute('data-phase'))">
                <td colspan="${numCols}">
                    <span class="phase-toggle-icon" style="display:inline-block; transition:transform 0.3s; ${isCollapsed ? 'transform:rotate(-90deg);' : ''}">▼</span>
                    ${esc(getPhaseDisplayName(phase))} (${phaseTasks.length})
                    ${unassignedHint}
                </td>
            </tr>
        `;

        phaseTasks.forEach(task => {
            const editAttr = isAdmin ? 'contenteditable="true"' : '';
            const statusClass = getStatusClass(task.status);
            const isAddon = task.custom_fields && task.custom_fields.is_addon === true;

            tableHtml += `
                <tr id="row-${task.id}" class="table-task-row ${isCollapsed ? 'collapsed-task' : ''}" data-phase="${esc(phase)}">
                    <td style="text-align:center; font-weight:700; color:#888;">${srNoInPhase++}</td>
            `;

            clientConfig.order.forEach(col => {
                const tdStyle = colStyles[col] ? ` style="${colStyles[col]}"` : '';
                if (col === 'name') {
                    const addonBadgeHtml = isAddon ? `<br><span style="background-color: #16a34a; color: white; padding: 2px 6px; border-radius: 12px; font-size: 0.65rem; font-weight: 700; display: inline-block; margin-top: 4px; text-transform: uppercase; letter-spacing: 0.5px; white-space: nowrap;">Add-on</span>` : '';
                    let assignPhaseSelectHtml = '';
                    if (phase === 'unmatched' && isAdmin) {
                        const availablePhases = sortPhases([...new Set(tasks.map(t => getMatchedPhase(t)))].filter(p => p && p !== 'unmatched'));
                        const phaseOptions = availablePhases.map(p => `<option value="${esc(p)}">${esc(p)}</option>`).join('');
                        assignPhaseSelectHtml = `<div style="margin-top:6px;" onclick="event.stopPropagation();"><select aria-label="Assign Phase" onchange="if(this.value){ handleUpdateField('${esc(task.id)}', 'phase', this.value); }" style="font-family:'Philosopher', sans-serif; font-size:0.75rem; padding:3px 6px; border:1px solid #f59e0b; border-radius:6px; background:#fffbeb; color:#92400e; cursor:pointer; max-width:210px;"><option value="">+ Assign to Phase...</option>${phaseOptions}</select></div>`;
                    }
                    tableHtml += `<td style="line-height: 1.5;"><span ${editAttr} onblur="handleUpdateField('${task.id}', 'name', this.innerText)">${esc(task.name) || 'Untitled'}</span>${addonBadgeHtml}${assignPhaseSelectHtml}</td>`;
                } else if (col === 'status') {
                    tableHtml += `
                        <td${tdStyle}>
                            <div style="display:flex; align-items:center; gap:8px;">
                                <select class="status-badge ${statusClass}" 
                                     onchange="this.className = 'status-badge ' + getStatusClass(this.value); handleStatusChange('${task.id}', this.value)"
                                     ${!isAdmin ? 'disabled' : ''}>
                                    <option value="Pending" ${task.status === 'Pending' ? 'selected' : ''}>Pending</option>
                                    <option value="Pending from Client" ${task.status === 'Pending from Client' ? 'selected' : ''}>Pending from Client</option>
                                    <option value="In Progress" ${task.status === 'In Progress' || task.status === 'In progress' ? 'selected' : ''}>In Progress</option>
                                    <option value="Completed" ${task.status === 'Completed' ? 'selected' : ''}>Completed</option>
                                </select>
                                ${isAdmin ? `
                                    <button class="btn-delete" onclick="handleDeleteTask('${task.id}')" title="Delete Task" style="width:32px; height:32px; padding:0; display:flex; align-items:center; justify-content:center; border:1px solid #ffcdcd; background:#fff4f4; color:#ff9e9e; border-radius:6px; cursor:pointer;">
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <polyline points="3 6 5 6 21 6"></polyline>
                                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                                        </svg>
                                    </button>
                                ` : ''}
                            </div>
                        </td>
                    `;
                } else if (standardHeaderTitles[col]) {
                    if (clientConfig.standard[col] !== false) {
                        switch (col) {
                            case 'sub_phase': tableHtml += `<td ${editAttr} onblur="handleUpdateField('${task.id}', 'sub_phase', this.innerText)"${tdStyle}>${esc(task.sub_phase) || '-'}</td>`; break;
                            case 'description': tableHtml += `<td ${editAttr} onblur="handleUpdateField('${task.id}', 'description', this.innerText)" style="font-size:0.85rem; color:#666; line-height: 1.5;">${esc(task.description) || '-'}</td>`; break;
                            case 'owner': tableHtml += `<td ${editAttr} onblur="handleUpdateField('${task.id}', 'owner', this.innerText)"${tdStyle}>${esc(task.owner) || '-'}</td>`; break;
                            case 'participants': tableHtml += `<td ${editAttr} onblur="handleUpdateField('${task.id}', 'key_participants', this.innerText)"${tdStyle}>${esc(task.key_participants) || '-'}</td>`; break;
                            case 'output': tableHtml += `<td ${editAttr} onblur="handleUpdateField('${task.id}', 'main_outputs', this.innerText)">${esc(task.main_outputs) || '-'}</td>`; break;
                            case 'start_date': 
                                let startContent = formatDateForTable(task.start_date);
                                if (isAdmin) {
                                    const dateVal = task.start_date ? task.start_date.split('T')[0] : '';
                                    const tooltipHtml = `<div style="display: none; position: absolute; bottom: 100%; left: 0; background: #fff; border: 1px solid #cbd5e1; padding: 8px 12px; border-radius: 6px; box-shadow: 0 4px 20px rgba(0,0,0,0.15); font-family: 'Philosopher', sans-serif; font-size: 0.8rem; font-weight: 600; color: var(--primary-blue); z-index: 50; width: max-content; max-width: 220px; margin-bottom: 8px; line-height: 1.3;">Selecting a new date automatically strikes out the old date.</div>`;
                                    startContent = `<div style="position: relative; width: 100%;">
                                        <input type="date" value="${dateVal}" onfocus="this.nextElementSibling.style.display='block'" onblur="this.nextElementSibling.style.display='none'" onchange="handleUpdateField('${task.id}', 'start_date', this.value)" title="Selecting a new date will automatically strike out the old date. Click '×' on any old date to erase it." style="border:none; background:transparent; font-family:inherit; color:inherit; width:100%; cursor:pointer;">
                                        ${tooltipHtml}
                                    </div>`;
                                }
                                
                                let startHistory = (task.custom_fields && task.custom_fields.start_date_history) ? [...task.custom_fields.start_date_history] : [];
                                if (task.original_start_date && !startHistory.includes(task.original_start_date.split('T')[0])) {
                                    startHistory.unshift(task.original_start_date.split('T')[0]);
                                }
                                
                                const currStartStr = task.start_date ? task.start_date.split('T')[0] : '';
                                startHistory = startHistory.map(d => d.split('T')[0]).filter(d => d !== currStartStr);
                                startHistory = [...new Set(startHistory)];

                                if (startHistory.length > 0) {
                                    let historyHtml = startHistory.map(hDate => 
                                        `<span style="text-decoration:line-through; color:#999; font-size:1em; display:flex; align-items:center; gap:6px; margin-bottom:2px;">
                                            ${formatDateForTable(hDate)}
                                            ${isAdmin ? `<i class="fas fa-times" style="cursor:pointer; color:#ef4444;" title="Clear This Date" onclick="clearSpecificDateHistory('${task.id}', 'start_date', '${hDate}')"></i>` : ''}
                                        </span>`
                                    ).join('');
                                    startContent = historyHtml + startContent;
                                }
                                tableHtml += `<td${tdStyle}>${startContent}</td>`; 
                                break;
                            case 'end_date': 
                                let endContent = formatDateForTable(task.end_date);
                                if (isAdmin) {
                                    const dateVal = task.end_date ? task.end_date.split('T')[0] : '';
                                    const tooltipHtml = `<div style="display: none; position: absolute; bottom: 100%; left: 0; background: #fff; border: 1px solid #cbd5e1; padding: 8px 12px; border-radius: 6px; box-shadow: 0 4px 20px rgba(0,0,0,0.15); font-family: 'Philosopher', sans-serif; font-size: 0.8rem; font-weight: 600; color: var(--primary-blue); z-index: 50; width: max-content; max-width: 220px; margin-bottom: 8px; line-height: 1.3;">Selecting a new date automatically strikes out the old date.</div>`;
                                    endContent = `<div style="position: relative; width: 100%;">
                                        <input type="date" value="${dateVal}" onfocus="this.nextElementSibling.style.display='block'" onblur="this.nextElementSibling.style.display='none'" onchange="handleUpdateField('${task.id}', 'end_date', this.value)" title="Selecting a new date will automatically strike out the old date. Click '×' on any old date to erase it." style="border:none; background:transparent; font-family:inherit; color:inherit; width:100%; cursor:pointer;">
                                        ${tooltipHtml}
                                    </div>`;
                                }
                                
                                let endHistory = (task.custom_fields && task.custom_fields.end_date_history) ? [...task.custom_fields.end_date_history] : [];
                                if (task.original_end_date && !endHistory.includes(task.original_end_date.split('T')[0])) {
                                    endHistory.unshift(task.original_end_date.split('T')[0]);
                                }
                                
                                const currEndStr = task.end_date ? task.end_date.split('T')[0] : '';
                                endHistory = endHistory.map(d => d.split('T')[0]).filter(d => d !== currEndStr);
                                endHistory = [...new Set(endHistory)];

                                if (endHistory.length > 0) {
                                    let historyHtml = endHistory.map(hDate => 
                                        `<span style="text-decoration:line-through; color:#999; font-size:1em; display:flex; align-items:center; gap:6px; margin-bottom:2px;">
                                            ${formatDateForTable(hDate)}
                                            ${isAdmin ? `<i class="fas fa-times" style="cursor:pointer; color:#ef4444;" title="Clear This Date" onclick="clearSpecificDateHistory('${task.id}', 'end_date', '${hDate}')"></i>` : ''}
                                        </span>`
                                    ).join('');
                                    endContent = historyHtml + endContent;
                                }
                                tableHtml += `<td${tdStyle}>${endContent}</td>`; 
                                break;
                            case 'duration': tableHtml += `<td ${editAttr} onblur="handleUpdateField('${task.id}', 'duration_days', this.innerText)" style="text-align:center; ${colStyles[col] || ''}">${esc(task.duration_days) || '-'}</td>`; break;
                            case 'link': tableHtml += `<td ${editAttr} onblur="handleUpdateField('${task.id}', 'link_comments', this.innerText)" style="font-size:0.8rem; color:#3b82f6; word-break: break-all;">${esc(task.link_comments) || '-'}</td>`; break;
                        }
                    }
                } else {
                    const customCol = clientConfig.custom.find(c => c.id === col);
                    if (customCol) {
                        const cfs = task.custom_fields || {};
                        tableHtml += `<td ${editAttr} onblur="handleUpdateCustomField('${task.id}', '${col}', this.innerText)"${tdStyle}>${esc(cfs[col] || '') || '-'}</td>`;
                    }
                }
            });

            tableHtml += `</tr>`;
        });

    });
    tbody.innerHTML = tableHtml;

    const editNote = document.getElementById('edit-note');
    if (editNote) {
        editNote.style.display = 'flex';
    }

    const globalAddBtn = document.getElementById('btn-open-add-modal');
    if (globalAddBtn) {
        globalAddBtn.style.display = ['admin', 'global_admin', 'project_admin'].includes(window.currentRole) ? 'flex' : 'none';
    }
}

// --- GAUGES ---

function updateGauges() {
    const milestoneSection = document.getElementById('milestone-gauges-section');
    if (milestoneSection) {
        milestoneSection.style.display = '';
    }

    const dynamicContainer = document.getElementById('dynamic-gauges-container');
    const gaugeHint = document.querySelector('.gauge-hint');
    const gaugeLegend = document.getElementById('gauge-legend-container');

    if (tasks.length === 0) {
        if (gaugeHint) gaugeHint.style.display = 'none';
        if (gaugeLegend) gaugeLegend.innerHTML = '';
        if (dynamicContainer) {
            dynamicContainer.innerHTML = `
                <div class="empty-gauges-message" style="width: 100%; text-align: center; padding: 2rem 0; color: #64748b; font-size: 1.1rem; font-weight: 500; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 150px;">
                    <i class="fas fa-tasks" style="font-size: 2.5rem; color: #cbd5e1; margin-bottom: 12px;"></i>
                    <span>No milestones or tasks added yet.</span>
                </div>
            `;
        }
        const datalist = document.getElementById('dynamic-phase-list');
        if (datalist) {
            datalist.innerHTML = '';
        }
        return;
    }

    if (gaugeHint) {
        gaugeHint.style.display = '';
    }

    if (dynamicContainer) {
        dynamicContainer.innerHTML = '';
        
        let uniquePhases = [...new Set(tasks.map(t => getMatchedPhase(t)))].filter(Boolean);
        sortPhases(uniquePhases);

        const corePhases = [];
        const addonPhases = [];

        uniquePhases.forEach(targetPhase => {
            const phaseTasks = tasks.filter(t => getMatchedPhase(t) === targetPhase);
            if (phaseTasks.length === 0) return;
            
            const hasBase = phaseTasks.some(t => !(t.custom_fields && t.custom_fields.is_addon === true));
            if (hasBase) {
                corePhases.push(targetPhase);
            } else {
                addonPhases.push(targetPhase);
            }
        });

        corePhases.forEach(targetPhase => {
            const phaseTasks = tasks.filter(t => getMatchedPhase(t) === targetPhase);
            const phaseBaseTasks = phaseTasks.filter(t => !(t.custom_fields && t.custom_fields.is_addon === true));
            const phaseAddonTasks = phaseTasks.filter(t => t.custom_fields && t.custom_fields.is_addon === true);
            renderSingleGauge(targetPhase, phaseBaseTasks, false, dynamicContainer, phaseAddonTasks);
        });

        if (addonPhases.length > 0) {
            const addonSectionDivider = document.createElement('div');
            addonSectionDivider.className = 'addon-phase-section-divider';
            addonSectionDivider.innerHTML =
                '<span class="addon-phase-section-label">'
                + '<i class="fas fa-plus-circle" style="margin-right:6px;"></i>Add-on Tasks'
                + '</span>';
            dynamicContainer.appendChild(addonSectionDivider);

            addonPhases.forEach(targetPhase => {
                const phaseTasks = tasks.filter(t => getMatchedPhase(t) === targetPhase);
                const phaseAddonTasks = phaseTasks.filter(t => t.custom_fields && t.custom_fields.is_addon === true);
                renderSingleGauge(targetPhase, [], true, dynamicContainer, phaseAddonTasks);
            });
        }

        const datalist = document.getElementById('dynamic-phase-list');
        if (datalist) {
            datalist.innerHTML = uniquePhases.filter(p => p && p !== 'unmatched').map(p => `<option value="${esc(p)}">`).join('');
        }
    }

    // --- OVERALL PROJECT GAUGE LOGIC ---
    if (tasks.length > 0) {
        const pStart = projectStart;
        const pEnd = projectEnd;
        const tDur = totalDuration;

        const getPercFromDate = (date) => {
            if (!date || isNaN(date.getTime())) return 0;
            if (date < pStart) return 0;
            if (date > pEnd) return 100;
            return ((date - pStart) / tDur) * 100;
        };

        const now = new Date();
        const timePerc = Math.round(getPercFromDate(now));

        const completedTasks = tasks.filter(t => (t.status || '').trim().toLowerCase() === 'completed');
        const inProgressTasks = tasks.filter(t => (t.status || '').trim().toLowerCase() === 'in progress');
        const clientPendingTasks = tasks.filter(t => (t.status || '').trim().toLowerCase() === 'pending from client');
        const overallActiveTasks = [...completedTasks, ...inProgressTasks, ...clientPendingTasks];

        let latestCompDate = null;
        completedTasks.forEach(t => {
            const d = new Date(t.end_date || t.endDate);
            if (!latestCompDate || d > latestCompDate) latestCompDate = d;
        });
        const completedDatePerc = Math.round(getPercFromDate(latestCompDate));

        let latestActiveDate = null;
        overallActiveTasks.forEach(t => {
            const d = new Date(t.end_date || t.endDate);
            if (!latestActiveDate || d > latestActiveDate) latestActiveDate = d;
        });
        const activeDatePerc = Math.round(getPercFromDate(latestActiveDate));

        const completedCount = completedTasks.length;
        const inProgressCount = inProgressTasks.length;
        const clientPendingCount = clientPendingTasks.length;
        const totalTasks = tasks.length;

        const totalPendingTasks = tasks.filter(t => {
            const status = (t.status || '').trim().toLowerCase();
            return status !== 'completed' && status !== 'in progress' && status !== 'pending from client';
        }).length;
        
        // --- BASE TASKS LOGIC ---
        const baseTasks = tasks.filter(t => !(t.custom_fields && t.custom_fields.is_addon === true));
        const baseCompletedCount = baseTasks.filter(t => (t.status || '').trim().toLowerCase() === 'completed').length;
        const baseInProgressCount = baseTasks.filter(t => (t.status || '').trim().toLowerCase() === 'in progress').length;
        const baseClientPendingCount = baseTasks.filter(t => (t.status || '').trim().toLowerCase() === 'pending from client').length;
        
        const baseTotal = baseTasks.length > 0 ? baseTasks.length : 1;
        const baseArcComp = (baseCompletedCount / baseTotal) * 100;
        const baseArcProg = (baseInProgressCount / baseTotal) * 100;
        const baseArcClientPending = (baseClientPendingCount / baseTotal) * 100;

        const baseSum1 = Math.min(100, baseArcComp);
        const baseSum2 = Math.min(100, baseSum1 + baseArcProg);
        const baseSum3 = Math.min(100, baseSum2 + baseArcClientPending);

        // --- ADDON TASKS LOGIC ---
        const addonTasks = tasks.filter(t => t.custom_fields && t.custom_fields.is_addon === true);
        const addonCompletedCount = addonTasks.filter(t => (t.status || '').trim().toLowerCase() === 'completed').length;
        const addonInProgressCount = addonTasks.filter(t => (t.status || '').trim().toLowerCase() === 'in progress').length;
        const addonClientPendingCount = addonTasks.filter(t => (t.status || '').trim().toLowerCase() === 'pending from client').length;
        
        const addonTotal = addonTasks.length > 0 ? addonTasks.length : 1;
        const addonArcComp = (addonCompletedCount / addonTotal) * 100;
        const addonArcProg = (addonInProgressCount / addonTotal) * 100;
        const addonArcClientPending = (addonClientPendingCount / addonTotal) * 100;

        const addonSum1 = Math.min(100, addonArcComp);
        const addonSum2 = Math.min(100, addonSum1 + addonArcProg);
        const addonSum3 = Math.min(100, addonSum2 + addonArcClientPending);

        const circumference = 251.3;
        
        const setDash = (id, sum) => {
            const el = document.getElementById(id);
            if (el) {
                el.style.strokeDashoffset = circumference - (sum / 100) * circumference;
                el.style.opacity = sum === 0 ? '0' : '1';
            }
        };

        setDash('fill-core-client-pending', baseSum3);
        setDash('fill-core-progress', baseSum2);
        setDash('fill-core-completed', baseSum1);
        
        setDash('fill-addon-client-pending', addonSum3);
        setDash('fill-addon-progress', addonSum2);
        setDash('fill-addon-completed', addonSum1);
        
        const totalActivePerc = Math.round(((completedCount + inProgressCount) / Math.max(1, totalTasks)) * 100);

        const setRotation = (id, perc) => {
            const el = document.getElementById(id);
            if (el) {
                const clamped = Math.min(perc, 100);
                const deg = (clamped / 100) * 180 - 90;
                el.style.transform = `rotate(${deg}deg)`;
            }
        };
        
        setRotation('needle-core-today', timePerc);
        setRotation('needle-addon-today', timePerc);

        // Calculate combined legend percentages
        const combinedDenom = Math.max(1, tasks.length);
        const actualPerc = Math.round((completedCount / combinedDenom) * 100);

        const pToday = document.getElementById('perc-today');
        if (pToday) pToday.innerText = `${timePerc}%`;

        const pComp = document.getElementById('perc-completed');
        if (pComp) {
            pComp.innerHTML = '';
            const parent = pComp.closest('.legend-item') || pComp.parentElement;
            if (completedCount === 0) parent.style.display = 'none'; else parent.style.display = 'flex';
        }

        const pProg = document.getElementById('perc-progress');
        if (pProg) {
            pProg.innerHTML = '';
            const parent = pProg.closest('.legend-item') || pProg.parentElement;
            if (inProgressCount === 0) parent.style.display = 'none'; else parent.style.display = 'flex';
        }

        const pClientPending = document.getElementById('perc-client-pending');
        if (pClientPending) {
            pClientPending.innerHTML = '';
            const parent = pClientPending.closest('.legend-item') || pClientPending.parentElement;
            if (clientPendingCount === 0) parent.style.display = 'none'; else parent.style.display = 'flex';
        }
        
        const pPending = document.getElementById('perc-pending');
        if (pPending) {
            pPending.innerHTML = '';
            const parent = pPending.closest('.legend-item') || pPending.parentElement;
            if (totalPendingTasks === 0) parent.style.display = 'none'; else parent.style.display = 'flex';
        }
        setupOverallGaugeTooltip(timePerc, actualPerc, totalActivePerc, tasks);

        if (gaugeLegend) {
            let legendHTML = '<div class="vg-legend" style="gap: 15px;">';
            if (completedCount > 0) {
                legendHTML += '<div class="vg-legend-item"><span class="vg-legend-dot completed" style="background:var(--primary-blue);"></span>COMPLETED</div>';
            }
            if (inProgressCount > 0) {
                legendHTML += '<div class="vg-legend-item"><span class="vg-legend-dot in-progress"></span>IN PROGRESS</div>';
            }
            if (clientPendingCount > 0) {
                legendHTML += '<div class="vg-legend-item"><span class="vg-legend-dot client-pending"></span>CLIENT PENDING</div>';
            }
            if (totalPendingTasks > 0) {
                legendHTML += '<div class="vg-legend-item"><span class="vg-legend-dot" style="background:#e6e9ee; border: 1px solid #cbd5e1;"></span>PENDING</div>';
            }
            legendHTML += '</div>';
            gaugeLegend.innerHTML = legendHTML;
        }
    }
}

function setupOverallGaugeTooltip(timePerc, actualPerc, totalActivePerc, tasks) {
    const tooltip = document.getElementById('gauge-tooltip') || (() => {
        const t = document.createElement('div');
        t.id = 'gauge-tooltip';
        t.className = 'gauge-tooltip';
        document.body.appendChild(t);
        return t;
    })();

    const gaugeElements = [
        { id: 'needle-core-today', type: 'time', scope: 'core' },
        { id: 'fill-core-completed', type: 'completed', scope: 'core' },
        { id: 'fill-core-progress', type: 'active', scope: 'core' },
        { id: 'fill-core-client-pending', type: 'client-pending', scope: 'core' },
        { id: 'fill-core-pending', type: 'pending', scope: 'core' },

        { id: 'needle-addon-today', type: 'time', scope: 'addon' },
        { id: 'fill-addon-completed', type: 'completed', scope: 'addon' },
        { id: 'fill-addon-progress', type: 'active', scope: 'addon' },
        { id: 'fill-addon-client-pending', type: 'client-pending', scope: 'addon' },
        { id: 'fill-addon-pending', type: 'pending', scope: 'addon' },

        { id: 'perc-today', type: 'time', isLegend: true },
        { id: 'perc-completed', type: 'completed', isLegend: true },
        { id: 'perc-progress', type: 'active', isLegend: true },
        { id: 'perc-client-pending', type: 'client-pending', isLegend: true },
        { id: 'perc-pending', type: 'pending', isLegend: true }
    ];

    gaugeElements.forEach(item => {
        let el = document.getElementById(item.id);
        if (!el) return;

        if (item.isLegend) {
            el = el.closest('.legend-item') || el;
        }

        el.addEventListener('mouseenter', (e) => {
            let content = '';
            if (item.type === 'time') {
                const formattedStart = projectStart ? projectStart.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A';
                content = `
                    <span class="tooltip-title">Time Elapsed: ${timePerc}%</span>
                    <div class="tooltip-row"><span class="tooltip-label">Project Start:</span><span class="tooltip-value">${formattedStart}</span></div>
                    <div class="tooltip-row"><span class="tooltip-label">Today's Date:</span><span class="tooltip-value">${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span></div>
                `;
            } else if (item.type === 'completed' || item.type === 'active' || item.type === 'client-pending' || item.type === 'pending') {
                let scopedTasks = tasks;
                let scopeLabel = 'Total Activities';
                if (item.scope === 'core') {
                    scopedTasks = tasks.filter(t => !(t.custom_fields && t.custom_fields.is_addon === true));
                    scopeLabel = 'Core Activities';
                } else if (item.scope === 'addon') {
                    scopedTasks = tasks.filter(t => t.custom_fields && t.custom_fields.is_addon === true);
                    scopeLabel = 'Add-on Activities';
                }

                const totalScopedTasks = scopedTasks.length;
                const totalTasks = totalScopedTasks === 0 ? 1 : totalScopedTasks;

                const completedCount = scopedTasks.filter(t => (t.status || '').trim().toLowerCase() === 'completed').length;
                const inProgressCount = scopedTasks.filter(t => (t.status || '').trim().toLowerCase() === 'in progress').length;
                const clientPendingCount = scopedTasks.filter(t => (t.status || '').trim().toLowerCase() === 'pending from client').length;
                const pendingCount = scopedTasks.filter(t => {
                    const status = (t.status || '').trim().toLowerCase();
                    return status !== 'completed' && status !== 'in progress' && status !== 'pending from client';
                }).length;
                
                let label = 'Total Completed';
                let perc = Math.round((completedCount / totalTasks) * 100);
                
                if (item.type === 'active') {
                    label = 'Total In Progress';
                    perc = Math.round((inProgressCount / totalTasks) * 100);
                } else if (item.type === 'client-pending') {
                    label = 'Total Client Pending';
                    perc = Math.round((clientPendingCount / totalTasks) * 100);
                } else if (item.type === 'pending') {
                    label = 'Total Pending (Not Started)';
                    perc = Math.round((pendingCount / totalTasks) * 100);
                }

                content = `
                    <div class="tooltip-header">
                        <span class="tooltip-title">${label}: ${perc}%</span>
                    </div>
                    <div class="tooltip-body">
                        <div class="tooltip-row">
                            <span class="tooltip-label">${scopeLabel}:</span>
                            <span class="tooltip-value">${totalScopedTasks}</span>
                        </div>
                        <div class="tooltip-row">
                            <span class="tooltip-label">Completed:</span>
                            <span class="tooltip-value">${completedCount}</span>
                        </div>
                        <div class="tooltip-row">
                            <span class="tooltip-label">In Progress:</span>
                            <span class="tooltip-value">${inProgressCount}</span>
                        </div>
                        <div class="tooltip-row">
                            <span class="tooltip-label">Client Pending:</span>
                            <span class="tooltip-value">${clientPendingCount}</span>
                        </div>
                        <div class="tooltip-row">
                            <span class="tooltip-label">Pending:</span>
                            <span class="tooltip-value">${pendingCount}</span>
                        </div>
                    </div>
                `;
            }
            tooltip.innerHTML = content;
            tooltip.style.display = 'block';

            let x = e.pageX + 5;
            let y = e.pageY + 5;
            const tooltipWidth = tooltip.offsetWidth || 280;
            const tooltipHeight = tooltip.offsetHeight || 120;

            if (x + tooltipWidth + 15 > window.innerWidth) x = e.pageX - tooltipWidth - 5;
            if (e.clientY + tooltipHeight + 15 > window.innerHeight) y = e.pageY - tooltipHeight - 5;
            tooltip.style.left = x + 'px';
            tooltip.style.top = y + 'px';
        });

        el.addEventListener('mousemove', (e) => {
            let x = e.pageX + 5;
            let y = e.pageY + 5;
            const tooltipWidth = tooltip.offsetWidth || 280;
            const tooltipHeight = tooltip.offsetHeight || 120;

            if (x + tooltipWidth + 15 > window.innerWidth) x = e.pageX - tooltipWidth - 5;
            if (e.clientY + tooltipHeight + 15 > window.innerHeight) y = e.pageY - tooltipHeight - 5;

            tooltip.style.left = x + 'px';
            tooltip.style.top = y + 'px';
        });

        el.addEventListener('mouseleave', () => {
            tooltip.style.display = 'none';
        });
    });
}

function handleUpdateCustomField(taskId, fieldId, value) {
    if (!['admin', 'global_admin', 'project_admin'].includes(window.currentRole)) return;
    const cleanVal = value.trim();
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    const customFields = task.custom_fields || {};
    customFields[fieldId] = cleanVal;

    window.supabaseClient
        .from('gantt_tasks')
        .update({ custom_fields: customFields })
        .eq('id', taskId)
        .then(({ error }) => {
            if (error) alert('Failed to update field: ' + error.message);
            else showSaveIndicator();
        });
}

function handleUpdateField(taskId, field, value) {
    if (!['admin', 'global_admin', 'project_admin'].includes(window.currentRole)) return;
    const cleanValue = value.trim();
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    const updateData = {};
    updateData[field] = cleanValue;

    if (field === 'start_date' || field === 'end_date') {
        const customFields = task.custom_fields || {};
        const historyKey = field + '_history';
        const history = customFields[historyKey] || [];
        
        const oldVal = task[field];
        if (oldVal) {
            const oldStr = oldVal.split('T')[0];
            if (cleanValue !== oldStr && !history.includes(oldStr)) {
                history.push(oldStr);
            }
        }
        
        if (task['original_' + field]) {
            const origStr = task['original_' + field].split('T')[0];
            if (!history.includes(origStr)) {
                history.unshift(origStr);
            }
        }
        
        customFields[historyKey] = history;
        updateData['custom_fields'] = customFields;
        
        const s = field === 'start_date' ? new Date(cleanValue) : new Date(task.start_date);
        const e = field === 'end_date' ? new Date(cleanValue) : new Date(task.end_date);
        if (!isNaN(s) && !isNaN(e)) {
            updateData['duration_days'] = Math.ceil((e - s) / (1000 * 60 * 60 * 24));
        }
    }

    window.supabaseClient.from('gantt_tasks').update(updateData).eq('id', taskId).then(({ error }) => {
        if (error) alert('Failed to save change: ' + error.message);
        else {
            showSaveIndicator();
            if (window.fetchTasks) window.fetchTasks();
        }
    });
}

window.clearSpecificDateHistory = async function(taskId, field, dateToClear) {
    if (!['admin', 'global_admin', 'project_admin'].includes(window.currentRole)) return;
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    const customFields = task.custom_fields || {};
    const historyKey = field + '_history';
    let history = customFields[historyKey] || [];
    
    if (task['original_' + field]) {
        const origStr = task['original_' + field].split('T')[0];
        if (!history.includes(origStr)) history.unshift(origStr);
    }
    
    history = history.filter(d => d !== dateToClear);
    customFields[historyKey] = history;
    
    const updateData = { custom_fields: customFields };
    updateData['original_' + field] = null;
    
    const { error } = await window.supabaseClient.from('gantt_tasks').update(updateData).eq('id', taskId);
    if (error) alert('Failed to clear history: ' + error.message);
    else {
        showSaveIndicator();
        if (window.fetchTasks) window.fetchTasks();
    }
};

window.handleDeleteTask = async function (taskId) {
    if (!['admin', 'global_admin', 'project_admin'].includes(window.currentRole)) return;
    if (!confirm('Are you sure you want to delete this task?')) return;
    const { error } = await window.supabaseClient.from('gantt_tasks').delete().eq('id', taskId);
    if (error) alert('Failed to delete task.');
    else {
        showSaveIndicator();
        if (window.fetchTasks) window.fetchTasks();
    }
};

window.handleStatusChange = async function (taskId, newStatus) {
    if (!['admin', 'global_admin', 'project_admin'].includes(window.currentRole)) return;
    const { error } = await window.supabaseClient.from('gantt_tasks').update({ status: newStatus }).eq('id', taskId);
    if (error) alert('Failed to update status.');
    else showSaveIndicator();
};

window.getStatusClass = function (status) {
    if (status === 'Completed') return 'status-completed';
    if (status === 'In Progress' || status === 'In progress') return 'status-in-progress';
    if (status === 'Pending from Client') return 'status-client-pending';
    return 'status-pending';
};

async function getOrFetchProjectId() {
    if (typeof tasks !== 'undefined' && tasks && tasks.length > 0 && tasks[0].project_id) {
        return tasks[0].project_id;
    }
    if (window.ganttTasks && window.ganttTasks.length > 0 && window.ganttTasks[0].project_id) {
        return window.ganttTasks[0].project_id;
    }
    if (window.currentClientId && window.supabaseClient) {
        const { data: pData } = await window.supabaseClient.from('gantt_projects').select('id').eq('client_id', window.currentClientId).limit(1);
        if (pData && pData.length > 0) return pData[0].id;
    }
    if (window.supabaseClient) {
        const { data: fallbackData } = await window.supabaseClient.from('gantt_projects').select('id').limit(1);
        if (fallbackData && fallbackData.length > 0) return fallbackData[0].id;
    }
    return null;
}

window.handleAddTask = async function (phase) {
    if (!['admin', 'global_admin', 'project_admin'].includes(window.currentRole)) return;
    
    const projectId = await getOrFetchProjectId();

    const newTask = {
        project_id: projectId,
        client_id: window.currentClientId || null,
        phase: phase === 'unmatched' ? '' : phase,
        name: 'New Activity',
        description: 'New Description',
        start_date: new Date().toISOString().split('T')[0],
        end_date: new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0],
        status: 'Pending',
        owner: '-',
        main_outputs: '-',
        duration_days: 7
    };
    const { error } = await window.supabaseClient.from('gantt_tasks').insert([newTask]);
    if (error) alert('Failed to add task: ' + error.message);
    else {
        showSaveIndicator();
        if (collapsedPhases.has(phase)) collapsedPhases.delete(phase);
    }
};

window.openAddTaskModal = function() {
    const customContainer = document.getElementById('dynamic-custom-fields');
    if (customContainer) {
        customContainer.innerHTML = '';
        
        const standardFields = ['sub_phase', 'description', 'owner', 'participants', 'output', 'start_date', 'end_date', 'link'];

        if (window.globalClients && window.currentClientId) {
            const client = window.globalClients.find(c => c.id === window.currentClientId);
            if (client && client.gantt_columns) {
                const standardConfig = client.gantt_columns.standard || {};
                standardFields.forEach(field => {
                    const wrapper = document.getElementById('wrapper-' + field);
                    if (wrapper) {
                        wrapper.style.display = (standardConfig[field] === false) ? 'none' : 'flex';
                    }
                });

                if (client.gantt_columns.custom) {
                    client.gantt_columns.custom.forEach(col => {
                        customContainer.innerHTML += `
                            <div style="display: flex; flex-direction: column; gap: 0.4rem;">
                                <label>${window.esc(col.name)}:</label>
                                <input type="text" id="new-task-custom-${col.id}" placeholder="Enter ${window.esc(col.name)}">
                            </div>
                        `;
                    });
                }
            } else {
                standardFields.forEach(field => {
                    const wrapper = document.getElementById('wrapper-' + field);
                    if (wrapper) wrapper.style.display = 'flex';
                });
            }
        } else {
            standardFields.forEach(field => {
                const wrapper = document.getElementById('wrapper-' + field);
                if (wrapper) wrapper.style.display = 'flex';
            });
        }
    }
    document.getElementById('add-task-modal').style.display = 'flex';
};

document.addEventListener('DOMContentLoaded', () => {
    const saveBtn = document.getElementById('btn-save-task');
    if (saveBtn) {
        saveBtn.addEventListener('click', async () => {
            const phase = document.getElementById('new-task-phase').value.trim();
            const phaseOrderEl = document.getElementById('new-task-phase-order');
            const phaseOrderVal = phaseOrderEl && phaseOrderEl.value ? parseInt(phaseOrderEl.value, 10) : null;
            const subphase = document.getElementById('new-task-subphase').value;
            const name = document.getElementById('new-task-name').value;
            const desc = document.getElementById('new-task-desc').value;
            const owner = document.getElementById('new-task-owner').value;
            const participants = document.getElementById('new-task-participants').value;
            const output = document.getElementById('new-task-output').value;
            const start = document.getElementById('new-task-start').value;
            const end = document.getElementById('new-task-end').value;
            const status = document.getElementById('new-task-status').value;
            const link = document.getElementById('new-task-link').value;

            if (!phase) {
                alert('Please select or enter a Phase for this task.');
                return;
            }
            if (!name) {
                alert('Task Name is required');
                return;
            }

            const projectId = await getOrFetchProjectId();

            const startD = start || new Date().toISOString().split('T')[0];
            const endD = end || new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0];
            const s = new Date(startD);
            const e = new Date(endD);
            const duration = (!isNaN(s) && !isNaN(e)) ? Math.ceil((e - s) / (1000 * 60 * 60 * 24)) : 7;

            const customFields = {};
            
            const taskTypeEl = document.getElementById('new-task-type');
            if (taskTypeEl && taskTypeEl.value === 'addon') {
                customFields.is_addon = true;
            }

            if (window.globalClients && window.currentClientId) {
                const client = window.globalClients.find(c => c.id === window.currentClientId);
                if (client && client.gantt_columns && client.gantt_columns.custom) {
                    client.gantt_columns.custom.forEach(col => {
                        const val = document.getElementById(`new-task-custom-${col.id}`);
                        if (val) {
                            customFields[col.id] = val.value.trim();
                        }
                    });
                }
            }

            const newTask = {
                project_id: projectId,
                client_id: window.currentClientId || null,
                phase: phase,
                sub_phase: subphase || '-',
                name: name,
                description: desc || '-',
                owner: owner || '-',
                key_participants: participants || '-',
                main_outputs: output || '-',
                start_date: startD,
                end_date: endD,
                status: status || 'Pending',
                link_comments: link || '-',
                duration_days: duration,
                phase_order: phaseOrderVal,
                custom_fields: customFields
            };

            saveBtn.disabled = true;
            saveBtn.innerText = 'Creating...';

            const { error } = await window.supabaseClient.from('gantt_tasks').insert([newTask]);

            saveBtn.disabled = false;
            saveBtn.innerText = 'Create Task';

            if (error) {
                alert('Failed to add task: ' + error.message);
            } else {
                document.getElementById('add-task-modal').style.display = 'none';
                document.getElementById('new-task-subphase').value = '';
                document.getElementById('new-task-name').value = '';
                document.getElementById('new-task-desc').value = '';
                document.getElementById('new-task-owner').value = '';
                document.getElementById('new-task-participants').value = '';
                document.getElementById('new-task-output').value = '';
                document.getElementById('new-task-start').value = '';
                document.getElementById('new-task-end').value = '';
                if (document.getElementById('new-task-phase-order')) document.getElementById('new-task-phase-order').value = '';
                document.getElementById('new-task-status').value = 'Pending';
                showSaveIndicator();
                if (typeof fetchTasks === 'function') fetchTasks();
            }
        });
    }
});

let isRealtimeSetup = false;
function setupRealtime() {
    if (isRealtimeSetup || !window.supabaseClient) return;
    // Only subscribe to realtime task changes for admin roles
    const isAdmin = ['admin', 'global_admin', 'project_admin'].includes(window.currentRole);
    if (!isAdmin) return;

    window.supabaseClient
        .channel('tasks_channel')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'gantt_tasks' }, () => {
            fetchTasks();
        })
        .subscribe();
    isRealtimeSetup = true;
}

function initGaugeTooltips() {
    const tooltip = document.getElementById('gauge-tooltip') || (() => {
        const t = document.createElement('div');
        t.id = 'gauge-tooltip';
        t.className = 'gauge-tooltip';
        document.body.appendChild(t);
        return t;
    })();

    document.querySelectorAll('.gauge-item').forEach(item => {
        item.addEventListener('mouseenter', (e) => {
            const content = item.getAttribute('data-tooltip');
            if (content) {
                tooltip.innerHTML = content;
                tooltip.style.display = 'block';
                
                let x = e.pageX + 20;
                let y = e.pageY + 20;
                const tw = tooltip.offsetWidth || 250;
                if (x + tw > window.innerWidth) x = e.pageX - tw - 20;
                tooltip.style.left = x + 'px';
                tooltip.style.top = y + 'px';
            }
        });
        item.addEventListener('mousemove', (e) => {
            let x = e.pageX + 20;
            let y = e.pageY + 20;
            const tw = tooltip.offsetWidth || 250;
            if (x + tw > window.innerWidth) x = e.pageX - tw - 20;
            tooltip.style.left = x + 'px';
            tooltip.style.top = y + 'px';
        });
        item.addEventListener('mouseleave', () => {
            tooltip.style.display = 'none';
        });
    });
}

const originalFetchTasks = window.fetchTasks;
window.fetchTasks = async function () {
    await originalFetchTasks();
    initGaugeTooltips();
};
window.setupRealtime = setupRealtime;
initGaugeTooltips();

window.bulkUploadTasks = [];

window.handleBulkUpload = function(event) {
    const file = event.target.files[0];
    if (!file) return;

    if (!window.Papa) {
        alert("CSV Parser not loaded yet. Please wait a moment and try again.");
        return;
    }

    window.Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: function(results) {
            const data = results.data;
            if (!data || data.length === 0) {
                alert('CSV file is empty or invalid.');
                return;
            }

            const rawHeaders = results.meta.fields || [];
            
            const headerMap = {};
            const expectedHeaders = ['Phase'];
            headerMap['phase'] = 'phase';

            const standardHeaderTitles = {
                sub_phase: 'Sub-phase',
                name: 'Task',
                description: 'Description',
                owner: 'Owner',
                participants: 'Participants',
                output: 'Output',
                start_date: 'Start',
                end_date: 'End',
                duration: 'Days',
                status: 'Status',
                link: 'Link/Comments'
            };

            Object.keys(standardHeaderTitles).forEach(key => {
                headerMap[standardHeaderTitles[key].toLowerCase()] = key;
                expectedHeaders.push(standardHeaderTitles[key]);
            });

            if (window.clientConfig && window.clientConfig.custom) {
                window.clientConfig.custom.forEach(c => {
                    if (c && c.name) {
                        headerMap[c.name.toLowerCase()] = c.id;
                        expectedHeaders.push(c.name);
                    }
                });
            }

            headerMap['task name'] = 'name';
            headerMap['start date'] = 'start_date';
            headerMap['end date'] = 'end_date';
            headerMap['link / comments'] = 'link';
            headerMap['link_comments'] = 'link';
            headerMap['duration_days'] = 'duration';
            headerMap['main_outputs'] = 'output';
            headerMap['key_participants'] = 'participants';

            Object.keys(standardHeaderTitles).forEach(key => {
                headerMap[key.toLowerCase()] = key;
                if (!expectedHeaders.includes(key)) {
                    expectedHeaders.push(key);
                }
            });

            const mappedKeys = {};
            const unmappedHeaders = [];
            rawHeaders.forEach(h => {
                if (!h) return;
                const lower = String(h).trim().toLowerCase();
                if (headerMap[lower]) {
                    mappedKeys[h] = headerMap[lower];
                } else {
                    unmappedHeaders.push(h);
                }
            });

            let warningMsg = '';
            if (unmappedHeaders.length > 0) {
                warningMsg += `WARNING: The following columns in your CSV did not match any expected columns and will be ignored: ${unmappedHeaders.join(', ')}\n\n`;
                warningMsg += `Expected columns are: ${expectedHeaders.join(', ')}`;
            }

            const warningsEl = document.getElementById('bulk-upload-warnings');
            if (warningsEl) {
                warningsEl.innerText = warningMsg;
                warningsEl.style.display = warningMsg ? 'block' : 'none';
            }

            window.bulkUploadTasks = data.map(row => {
                if (!row) return null;
                const taskObj = {};
                Object.keys(row).forEach(h => {
                    if (h && mappedKeys[h]) {
                        taskObj[mappedKeys[h]] = row[h];
                    }
                });
                return taskObj;
            }).filter(t => t && t.name && String(t.name).trim() !== '');

            if (window.bulkUploadTasks.length === 0) {
                alert('No valid tasks found. Please ensure the CSV has a column mapped to "Task" or "Task Name".');
                return;
            }

            const head = document.getElementById('bulk-upload-preview-head');
            const body = document.getElementById('bulk-upload-preview-body');
            
            if (head && body) {
                let showKeys = ['phase'];
                if (window.clientConfig && window.clientConfig.order) {
                    window.clientConfig.order.forEach(col => {
                        if (window.clientConfig.standard[col] !== false) {
                            showKeys.push(col);
                        }
                    });
                } else {
                    showKeys = ['phase', 'sub_phase', 'name', 'owner', 'start_date', 'end_date', 'status'];
                }
                
                let theadHtml = '<tr>';
                showKeys.forEach(k => {
                    let title = k;
                    if (k === 'phase') title = 'Phase';
                    else if (standardHeaderTitles[k]) title = standardHeaderTitles[k];
                    else if (window.clientConfig && window.clientConfig.custom) {
                        const customCol = window.clientConfig.custom.find(c => c.id === k);
                        if (customCol) title = customCol.name;
                    }
                    theadHtml += `<th style="padding: 12px 10px; border-bottom: 2px solid #334155; text-align: left; font-weight: 600;">${esc(title)}</th>`;
                });
                theadHtml += '</tr>';
                head.innerHTML = theadHtml;

                let tbodyHtml = '';
                window.bulkUploadTasks.forEach(t => {
                    tbodyHtml += '<tr style="border-bottom: 1px solid #e2e8f0; background-color: white;">';
                    showKeys.forEach(k => {
                        let val = t[k] || '-';
                        if (k === 'name') {
                            tbodyHtml += `<td style="padding: 10px; max-width: 250px; white-space: normal; overflow: hidden; color: var(--primary-blue); font-weight: 500;">${window.esc(val)}</td>`;
                        } else if (k === 'status') {
                            let statusColor = '#64748b';
                            if (val === 'Completed') statusColor = '#166534';
                            else if (val === 'In Progress' || val === 'In progress') statusColor = '#854d0e';
                            tbodyHtml += `<td style="padding: 10px; max-width: 150px; white-space: nowrap; overflow: hidden;"><span style="color: ${statusColor}; font-weight: 600; font-size: 0.85rem;">${window.esc(val)}</span></td>`;
                        } else {
                            tbodyHtml += `<td style="padding: 10px; max-width: 150px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #475569;">${window.esc(val)}</td>`;
                        }
                    });
                    tbodyHtml += '</tr>';
                });
                body.innerHTML = tbodyHtml;
            }

            const addTaskModal = document.getElementById('add-task-modal');
            const previewModal = document.getElementById('bulk-upload-preview-modal');
            
            if (addTaskModal) addTaskModal.style.display = 'none';
            if (previewModal) previewModal.style.display = 'flex';
        }
    });
};

window.confirmBulkUpload = async function() {
    const btn = document.getElementById('btn-confirm-bulk-upload');
    if (btn) {
        btn.disabled = true;
        btn.innerText = 'Uploading...';
    }

    let projectStartYear = new Date().getFullYear();
    let projectStartMonth = 7;

    if (window.globalClients && window.currentClientId) {
        const client = window.globalClients.find(c => c.id === window.currentClientId);
        if (client && client.project_start_date) {
            const startDateObj = new Date(client.project_start_date);
            if (!isNaN(startDateObj.getTime())) {
                projectStartYear = startDateObj.getFullYear();
                projectStartMonth = startDateObj.getMonth();
            }
        }
    }

    function parseCSVDate(dateStr, isEnd = false) {
        if (!dateStr) return null;
        let s = String(dateStr).trim();
        if (!s) return null;

        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

        const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
        const cleanS = s.toLowerCase();
        
        let matchedMonthIdx = -1;
        for (let i = 0; i < months.length; i++) {
            if (cleanS === months[i] || cleanS.startsWith(months[i])) {
                matchedMonthIdx = i;
                break;
            }
        }
        
        if (matchedMonthIdx !== -1 && !/\d/.test(s)) {
            let year = projectStartYear;
            if (matchedMonthIdx < projectStartMonth) {
                year = projectStartYear + 1;
            }
            
            let day = 1;
            if (isEnd) {
                day = new Date(year, matchedMonthIdx + 1, 0).getDate();
            }
            
            const dateObj = new Date(year, matchedMonthIdx, day);
            if (!isNaN(dateObj.getTime())) {
                const yyyy = dateObj.getFullYear();
                const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
                const dd = String(dateObj.getDate()).padStart(2, '0');
                return `${yyyy}-${mm}-${dd}`;
            }
        }

        const parts = s.split(/[\s\-\/]+/);
        if (parts.length >= 2) {
            let day = parseInt(parts[0], 10);
            let monthName = parts[1].toLowerCase().substring(0, 3);
            let monthIdx = months.indexOf(monthName);
            let year = projectStartYear;

            if (monthIdx === -1) {
                monthName = parts[0].toLowerCase().substring(0, 3);
                monthIdx = months.indexOf(monthName);
                day = parseInt(parts[1], 10);
            }

            if (monthIdx !== -1 && !isNaN(day)) {
                if (parts.length >= 3) {
                    let y = parseInt(parts[2], 10);
                    if (!isNaN(y)) {
                        if (y < 100) year = 2000 + y;
                        else year = y;
                    }
                } else {
                    if (monthIdx < projectStartMonth) {
                        year = projectStartYear + 1;
                    } else {
                        year = projectStartYear;
                    }
                }
                const dateObj = new Date(year, monthIdx, day);
                if (!isNaN(dateObj.getTime())) {
                    const yyyy = dateObj.getFullYear();
                    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
                    const dd = String(dateObj.getDate()).padStart(2, '0');
                    return `${yyyy}-${mm}-${dd}`;
                }
            }
        }

        if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}$/.test(s)) {
            const parts = s.split(/[\/\-]+/);
            let p0 = parseInt(parts[0], 10);
            let p1 = parseInt(parts[1], 10);
            let y = parseInt(parts[2], 10);
            if (y < 100) y = 2000 + y;

            let day = p0;
            let month = p1;
            if (p0 > 12) {
                day = p0;
                month = p1;
            } else if (p1 > 12) {
                day = p1;
                month = p0;
            }

            const dateObj = new Date(y, month - 1, day);
            if (!isNaN(dateObj.getTime())) {
                const yyyy = dateObj.getFullYear();
                const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
                const dd = String(dateObj.getDate()).padStart(2, '0');
                return `${yyyy}-${mm}-${dd}`;
            }
        }

        let d = new Date(s);
        if (!isNaN(d.getTime())) {
            return d.toISOString().split('T')[0];
        }

        return null;
    }

    try {
        const projectId = await getOrFetchProjectId();

        const insertPayload = window.bulkUploadTasks.map(t => {
            const parsedStart = parseCSVDate(t.start_date, false);
            const parsedEnd = parseCSVDate(t.end_date, true);
            
            const startD = parsedStart || new Date().toISOString().split('T')[0];
            const endD = parsedEnd || new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0];
            const s = new Date(startD);
            const e = new Date(endD);
            let duration = (!isNaN(s) && !isNaN(e)) ? Math.ceil((e - s) / (1000 * 60 * 60 * 24)) : 7;
            if (t.duration && !isNaN(parseInt(t.duration))) {
                duration = parseInt(t.duration);
            }

            const customFields = {};
            if (window.clientConfig && window.clientConfig.custom) {
                window.clientConfig.custom.forEach(c => {
                    if (t[c.id]) {
                        customFields[c.id] = t[c.id];
                    }
                });
            }

            return {
                project_id: projectId,
                client_id: window.currentClientId || null,
                phase: t.phase || 'General',
                sub_phase: t.sub_phase || '-',
                name: t.name,
                description: t.description || '-',
                owner: t.owner || '-',
                key_participants: t.participants || '-',
                main_outputs: t.output || '-',
                start_date: startD,
                end_date: endD,
                status: t.status || 'Pending',
                link_comments: t.link || '-',
                duration_days: duration,
                custom_fields: Object.keys(customFields).length > 0 ? customFields : null
            };
        });

        const { error } = await window.supabaseClient.from('gantt_tasks').insert(insertPayload);
        if (error) throw error;

        document.getElementById('bulk-upload-preview-modal').style.display = 'none';
        document.getElementById('csv-upload-input').value = '';
        
        await window.fetchTasks();
        alert(`Successfully imported ${insertPayload.length} tasks!`);
    } catch (err) {
        console.error('Bulk upload error:', err);
        alert('Error uploading tasks: ' + err.message);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerText = 'Confirm & Upload';
        }
    }
};

function renderSingleGauge(targetPhase, gTasks, isAddonGauge, dynamicContainer, addonBoostTasks) {
    const addonBoost = addonBoostTasks || [];

    const baseCompleted    = gTasks.filter(t => (t.status || '').trim().toLowerCase() === 'completed').length;
    const baseInProgress   = gTasks.filter(t => (t.status || '').trim().toLowerCase() === 'in progress').length;
    const baseClientPending = gTasks.filter(t => (t.status || '').trim().toLowerCase() === 'pending from client').length;
    const basePending      = gTasks.filter(t => {
        const s = (t.status || '').trim().toLowerCase();
        return s !== 'completed' && s !== 'in progress' && s !== 'pending from client';
    }).length;

    const addonCompleted    = addonBoost.filter(t => (t.status || '').trim().toLowerCase() === 'completed').length;
    const addonInProgress   = addonBoost.filter(t => (t.status || '').trim().toLowerCase() === 'in progress').length;
    const addonClientPending = addonBoost.filter(t => (t.status || '').trim().toLowerCase() === 'pending from client').length;
    const addonPending      = addonBoost.filter(t => {
        const s = (t.status || '').trim().toLowerCase();
        return s !== 'completed' && s !== 'in progress' && s !== 'pending from client';
    }).length;

    const total = gTasks.length + addonBoost.length;
    const completed = baseCompleted + addonCompleted;
    const inProgress = baseInProgress + addonInProgress;
    const clientPending = baseClientPending + addonClientPending;
    const pending   = basePending + addonPending;

    const drawnTotal = baseCompleted + addonCompleted + baseInProgress + addonInProgress + baseClientPending + addonClientPending;
    
    // For calculation of completion percentage to allow > 100%, we use base tasks as the denominator unless there are none.
    const divisor = gTasks.length > 0 ? gTasks.length : Math.max(1, addonBoost.length);

    const compPercent = Math.round((completed / divisor) * 100);

    const arcBaseComp = (baseCompleted / divisor) * 100;
    const arcAddonComp = (addonCompleted / divisor) * 100;
    const arcBaseProg = (baseInProgress / divisor) * 100;
    const arcAddonProg = (addonInProgress / divisor) * 100;
    const arcBaseClientPending = (baseClientPending / divisor) * 100;
    const arcAddonClientPending = (addonClientPending / divisor) * 100;

    const sum1 = Math.min(100, arcBaseComp);
    const sum2 = Math.min(100, sum1 + arcAddonComp);
    const sum3 = Math.min(100, sum2 + arcBaseProg);
    const sum4 = Math.min(100, sum3 + arcAddonProg);
    const sum5 = Math.min(100, sum4 + arcBaseClientPending);
    const sum6 = Math.min(100, sum5 + arcAddonClientPending);

    let tooltipHTML = '';
    
    if (isAddonGauge) {
        tooltipHTML += '<div class="tooltip-row"><span class="tooltip-label">Add-on Activities:</span><span class="tooltip-value">' + total + '</span></div>';
    } else {
        tooltipHTML += '<div class="tooltip-row"><span class="tooltip-label">Total Activities:</span><span class="tooltip-value">' + total + '</span></div>';
        if (gTasks.length > 0 && addonBoost.length > 0) {
            tooltipHTML += '<div class="tooltip-row"><span class="tooltip-label">Core Activities:</span><span class="tooltip-value">' + gTasks.length + '</span></div>';
            tooltipHTML += '<div class="tooltip-row"><span class="tooltip-label">Add-on Activities:</span><span class="tooltip-value">' + addonBoost.length + '</span></div>';
        }
    }

    tooltipHTML +=
        '<div class="tooltip-row"><span class="tooltip-label">Completed:</span><span class="tooltip-value">' + completed + '</span></div>' +
        '<div class="tooltip-row"><span class="tooltip-label">In Progress:</span><span class="tooltip-value">' + inProgress + '</span></div>' +
        '<div class="tooltip-row"><span class="tooltip-label">Client Pending:</span><span class="tooltip-value">' + clientPending + '</span></div>' +
        '<div class="tooltip-row"><span class="tooltip-label">Pending:</span><span class="tooltip-value">' + pending + '</span></div>';

    let displayTitle = targetPhase === 'unmatched' ? 'Unassigned Phase' : (targetPhase.replace(/^[-\d.]+\s*/, '') || targetPhase);

    const gaugeHtml = 
        '<div class="gauge-item" data-tooltip="' + tooltipHTML.replace(/"/g, '&quot;') + '">' +
            '<p class="gauge-title" title="' + esc(getPhaseDisplayName(targetPhase)) + '">' + esc(displayTitle) + '</p>' +
            '<div class="svg-gauge-container" style="--p: ' + sum1 + '; --p-prog: ' + arcBaseProg + ';">' +
                '<svg class="half-gauge-svg" viewBox="0 0 100 55">' +
                    '<path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="#e6e9ee" stroke-width="12" stroke-linecap="round" />' +
                    '<path class="gauge-addon-client-pending" d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke-width="12" stroke-linecap="round" stroke-dasharray="125.66" ' + (arcAddonClientPending === 0 ? 'style="opacity:0;"' : 'style="stroke-dashoffset:' + (125.66 - (125.66 * sum6 / 100)) + ';"') + ' />' +
                    '<path class="gauge-client-pending" d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke-width="12" stroke-linecap="round" stroke-dasharray="125.66" ' + (arcBaseClientPending === 0 ? 'style="opacity:0;"' : 'style="stroke-dashoffset:' + (125.66 - (125.66 * sum5 / 100)) + ';"') + ' />' +
                    '<path class="gauge-addon-in-progress" d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke-width="12" stroke-linecap="round" stroke-dasharray="125.66" ' + (arcAddonProg === 0 ? 'style="opacity:0;"' : 'style="stroke-dashoffset:' + (125.66 - (125.66 * sum4 / 100)) + ';"') + ' />' +
                    '<path class="gauge-in-progress" d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke-width="12" stroke-linecap="round" stroke-dasharray="125.66" ' + (arcBaseProg === 0 ? 'style="opacity:0;"' : 'style="stroke-dashoffset:' + (125.66 - (125.66 * sum3 / 100)) + ';"') + ' />' +
                    '<path class="gauge-addon-progress" d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke-width="12" stroke-linecap="round" stroke-dasharray="125.66" ' + (arcAddonComp === 0 ? 'style="opacity:0;"' : 'style="stroke-dashoffset:' + (125.66 - (125.66 * sum2 / 100)) + ';"') + ' />' +
                    '<path class="gauge-progress" d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke-width="12" stroke-linecap="round" stroke-dasharray="125.66" ' + (arcBaseComp === 0 ? 'style="opacity:0;"' : 'style="stroke-dashoffset:' + (125.66 - (125.66 * sum1 / 100)) + ';"') + ' />' +
                '</svg>' +
                (compPercent > 100
                    ? '<span class="gauge-percent-exceeded">' + compPercent + '%</span>'
                    : '<span>' + compPercent + '%</span>'
                ) +
            '</div>' +
        '</div>';
    dynamicContainer.innerHTML += gaugeHtml;
}
