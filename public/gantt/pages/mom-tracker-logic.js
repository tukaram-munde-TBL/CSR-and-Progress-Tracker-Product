// mom-tracker-logic.js
// Handles fetching, rendering, and adding MOM action items

window.momTasks = [];
window.momDropdownOptions = [];
window.currentMOMTab = 'Action Points'; // default is all
window.momOwners = [];

window.pieceOfPieOrder = [
    "Raison d’être",
    "Governance",
    "Compliance",
    "Programs & Projects",
    "Monitoring & Evaluation",
    "Operations",
    "Finance",
    "Partnerships",
    "Fundraising",
    "Comms & Perception",
    "People",
    "Technology"
];
// Helper to format dates for MOM table (e.g., 05 Aug '24)
function formatMOMDate(dateStr) {
    if (!dateStr || dateStr === '-') return '-';
    try {
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return dateStr;
        const day = String(d.getDate()).padStart(2, '0');
        const month = d.toLocaleString('default', { month: 'short' });
        const year = String(d.getFullYear()).slice(-2);
        return `${day} ${month} '${year}`;
    } catch (e) {
        return dateStr;
    }
}

// Helper to sort decisions/discussions naturally (e.g. 1, 2, 3... or preserving chronological created_at order)
function sortMOMDecisionsDiscussions(list) {
    if (!Array.isArray(list)) return [];
    return [...list].sort((a, b) => {
        const textA = (a.task_name || '').trim();
        const textB = (b.task_name || '').trim();
        
        // Extract leading numbers like "1.", "1)", "1 -", "[1]", "1 "
        const matchA = textA.match(/^\[?(\d+)[\.\)\:\-\s]/);
        const matchB = textB.match(/^\[?(\d+)[\.\)\:\-\s]/);
        
        if (matchA && matchB) {
            const numA = parseInt(matchA[1], 10);
            const numB = parseInt(matchB[1], 10);
            if (numA !== numB) return numA - numB;
        } else if (matchA) {
            return -1; // Numbered items come before unnumbered
        } else if (matchB) {
            return 1;
        }
        
        // If neither has a leading number or numbers are equal, preserve creation/chronological order
        const timeA = new Date(a.created_at || a.id || 0).getTime();
        const timeB = new Date(b.created_at || b.id || 0).getTime();
        if (!isNaN(timeA) && !isNaN(timeB) && timeA !== timeB) {
            return timeA - timeB;
        }
        return 0;
    });
}

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
    // Wait for Supabase to initialize
    if (window.supabaseClientReady) await window.supabaseClientReady;
    
    // Wait for role to be populated by shared.js (up to 5 seconds)
    let checks = 0;
    while (!window.currentRole && checks < 50) {
        await new Promise(r => setTimeout(r, 100));
        checks++;
    }
    
    const clientId = localStorage.getItem('selectedClientId');
    if (!clientId) {
        // On client.html, selectedClientId is set asynchronously by checkAuthAndRedirect().
        // If it's not ready yet, exit gracefully — the 'clientChanged' event will trigger fetchMOMTasks.
        // Only redirect to admin on the dedicated mom-tracker.html page.
        const isMomTrackerPage = document.querySelector('#mom-tracker-page') !== null ||
            window.location.pathname.includes('mom-tracker');
        if (isMomTrackerPage) {
            alert('No client selected. Please go back and select a client.');
            window.location.href = 'admin.html';
        }
        return;
    }
    
    // Check role and show admin-only buttons
    const isAdmin = ['admin', 'global_admin', 'project_admin'].includes(window.currentRole);
    if (isAdmin) {
        const btn = document.getElementById('btn-manage-dropdowns');
        if (btn) btn.style.display = 'block';
        const addBtn = document.getElementById('btn-add-mom-task');
        if (addBtn) addBtn.style.display = 'inline-flex';
    }

    await fetchMOMTasks(clientId);
});

async function fetchMOMTasks(clientId) {
    // Also update currentClientId so inline callers stay in sync
    if (clientId && !window.currentClientId) window.currentClientId = clientId;


    if (!window.supabaseClient) {
        console.error("Supabase client not initialized.");
        return;
    }

    try {
        const [tasksRes, optionsRes] = await Promise.all([
            window.supabaseClient
                .from('gantt_mom_action_items')
                .select('*')
                .eq('client_id', clientId)
                .order('meeting_date', { ascending: false })
                .order('created_at', { ascending: true }),
            window.supabaseClient
                .from('gantt_mom_dropdown_options')
                .select('*')
                .eq('client_id', clientId)
        ]);


        if (tasksRes.error) throw tasksRes.error;
        if (optionsRes.error) console.warn('Failed to load MOM dropdown options:', optionsRes.error);
        
        window.momTasks = tasksRes.data || [];
        
        // Sort by Piece of Pie order first, then meeting date descending
        window.momTasks.sort((a, b) => {
            let indexA = window.pieceOfPieOrder.indexOf(a.subproject);
            let indexB = window.pieceOfPieOrder.indexOf(b.subproject);
            
            // If not found in the order array, put them at the end
            if (indexA === -1) indexA = 999;
            if (indexB === -1) indexB = 999;
            
            if (indexA !== indexB) {
                return indexA - indexB;
            }
            
            // Fallback to meeting date descending
            const dateA = new Date(a.meeting_date || 0);
            const dateB = new Date(b.meeting_date || 0);
            return dateB - dateA;
        });

        window.momDropdownOptions = optionsRes.data || [];
        
        // Extract unique owners for tabs
        const owners = new Set();
        window.momTasks.forEach(task => {
            if (task.owner_name && task.owner_name.trim() !== '') {
                owners.add(task.owner_name.trim());
            }
        });
        window.momOwners = Array.from(owners).sort();
        
        renderTabs();
        renderMOMDateFilter();
        renderMOMOwnerFilter();
        renderMOMTable();
        
        setupRealtimeSubscription(clientId);
    } catch (error) {
        console.error("Error fetching MOM tasks:", error);
        const errMsg = error.message || JSON.stringify(error);
        document.getElementById('mom-table-body').innerHTML = `<tr><td colspan="14" style="text-align: center; color: red; padding: 20px;">Failed to load tasks: ${window.esc(errMsg)}</td></tr>`;
    }
}
// Export so inline scripts (e.g. clientChanged listener in client.html) can call it cross-scope
window.fetchMOMTasks = fetchMOMTasks;


function setupRealtimeSubscription(clientId) {
    // Realtime requires RLS to pass for the channel filter.
    // Client users with row-level restrictions cause WebSocket teardown errors.
    // Only subscribe for admin roles that have full read access.
    const isAdmin = ['admin', 'global_admin', 'project_admin'].includes(window.currentRole);
    if (!isAdmin) return;

    if (window.momSubscription) {
        window.supabaseClient.removeChannel(window.momSubscription);
    }
    window.momSubscription = window.supabaseClient.channel('custom-mom-channel')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'gantt_mom_action_items', filter: `client_id=eq.${clientId}` }, payload => {
            console.log('MOM table changed!', payload);
            fetchMOMTasks(clientId);
        })
        .subscribe();
}


function renderTabs() {
    const container = document.getElementById('mom-tabs-container');
    if (!container) return;
    
    const tabs = ['Action Points', 'Decisions', 'Discussions'];
    
    let html = '';
    tabs.forEach(tab => {
        const isSelected = window.currentMOMTab === tab;
        html += `<button id="tab-mom-${tab}" onclick="window.switchMOMTab('${tab}')" style="background: none; border: none; border-bottom: 3px solid ${isSelected ? 'var(--primary-blue)' : 'transparent'}; padding: 10px 15px; font-weight: ${isSelected ? '700' : '600'}; color: ${isSelected ? 'var(--primary-blue)' : '#64748b'}; cursor: pointer; font-size: 1rem; white-space: nowrap; font-family: 'Philosopher', sans-serif;">${tab}</button>`;
    });
    
    container.innerHTML = html;
    
    // Dynamically update the Add Task button text
    const addBtn = document.getElementById('btn-add-mom-task');
    if (addBtn) {
        if (window.currentMOMTab === 'Decisions') {
            addBtn.innerHTML = '<i class="fas fa-plus"></i> Add Decision';
        } else if (window.currentMOMTab === 'Discussions') {
            addBtn.innerHTML = '<i class="fas fa-plus"></i> Add Discussion';
        } else {
            addBtn.innerHTML = '<i class="fas fa-plus"></i> Add MOM Task';
        }
    }
}

function renderMOMDateFilter() {
    const container = document.getElementById('mom-date-filter-container');
    if (!container) return;
    
    const dates = new Set();
    window.momTasks.forEach(task => {
        if (task.meeting_date) {
            dates.add(task.meeting_date.split('T')[0]);
        }
    });
    
    const sortedDates = Array.from(dates).sort((a, b) => new Date(b) - new Date(a));
    
    const displayValue = window.momMeetingDateFilter.length === 0 ? "All Dates" : (window.momMeetingDateFilter.length === 1 ? formatMOMDate(window.momMeetingDateFilter[0]) : `${window.momMeetingDateFilter.length} Selected`);
    
    let html = `
        <button class="multi-select-btn" onclick="const d = this.nextElementSibling; const isVisible = d.style.display === 'block'; document.querySelectorAll('.multi-select-dropdown').forEach(el => el.style.display = 'none'); d.style.display = isVisible ? 'none' : 'block';" style="padding: 6px 12px; border: 1px solid #cbd5e1; border-radius: 6px; font-family: inherit; font-size: 0.9rem; outline: none; cursor: pointer; background-color: #fff; min-width: 140px; display: flex; justify-content: space-between; align-items: center; white-space: nowrap;">
            <span>${window.esc(displayValue)}</span>
            <i class="fas fa-chevron-down" style="font-size: 0.7rem; color: #64748b; margin-left: 8px;"></i>
        </button>
        <div class="multi-select-dropdown" style="display: none; position: absolute; top: 100%; left: 0; background: #fff; border: 1px solid #cbd5e1; border-radius: 6px; margin-top: 4px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); z-index: 100; min-width: 180px; max-height: 250px; overflow-y: auto;">
            <label style="display: flex; align-items: center; gap: 8px; padding: 8px 12px; cursor: pointer; border-bottom: 1px solid #f1f5f9; transition: background 0.2s; white-space: nowrap; margin: 0;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='transparent'">
                <input type="checkbox" value="" ${window.momMeetingDateFilter.length === 0 ? 'checked' : ''} onchange="window.handleDateCheckbox(this)" style="cursor: pointer; margin: 0;">
                <span style="font-size: 0.9rem; color: #334155;">All Dates</span>
            </label>
    `;
    
    sortedDates.forEach(dateStr => {
        const formatted = formatMOMDate(dateStr);
        const safeDateStr = window.esc(dateStr);
        const isSelected = window.momMeetingDateFilter.includes(dateStr) ? 'checked' : '';
        html += `
            <label style="display: flex; align-items: center; gap: 8px; padding: 8px 12px; cursor: pointer; transition: background 0.2s; white-space: nowrap; margin: 0;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='transparent'">
                <input type="checkbox" value="${safeDateStr}" ${isSelected} onchange="window.handleDateCheckbox(this)" style="cursor: pointer; margin: 0;">
                <span style="font-size: 0.9rem; color: #334155;">${window.esc(formatted)}</span>
            </label>
        `;
    });
    
    html += `</div>`;
    container.innerHTML = html;
}

function renderMOMOwnerFilter() {
    const container = document.getElementById('mom-owner-filter-container');
    if (!container) return;
    
    const displayValue = window.momOwnerFilter.length === 0 ? "All Owners" : (window.momOwnerFilter.length === 1 ? window.momOwnerFilter[0] : `${window.momOwnerFilter.length} Selected`);
    
    let html = `
        <button class="multi-select-btn" onclick="const d = this.nextElementSibling; const isVisible = d.style.display === 'block'; document.querySelectorAll('.multi-select-dropdown').forEach(el => el.style.display = 'none'); d.style.display = isVisible ? 'none' : 'block';" style="padding: 6px 12px; border: 1px solid #cbd5e1; border-radius: 6px; font-family: inherit; font-size: 0.9rem; outline: none; cursor: pointer; background-color: #fff; min-width: 140px; display: flex; justify-content: space-between; align-items: center; white-space: nowrap;">
            <span style="overflow: hidden; text-overflow: ellipsis; max-width: 100px;">${window.esc(displayValue)}</span>
            <i class="fas fa-chevron-down" style="font-size: 0.7rem; color: #64748b; margin-left: 8px;"></i>
        </button>
        <div class="multi-select-dropdown" style="display: none; position: absolute; top: 100%; left: 0; background: #fff; border: 1px solid #cbd5e1; border-radius: 6px; margin-top: 4px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); z-index: 100; min-width: 180px; max-height: 250px; overflow-y: auto;">
            <label style="display: flex; align-items: center; gap: 8px; padding: 8px 12px; cursor: pointer; border-bottom: 1px solid #f1f5f9; transition: background 0.2s; white-space: nowrap; margin: 0;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='transparent'">
                <input type="checkbox" value="" ${window.momOwnerFilter.length === 0 ? 'checked' : ''} onchange="window.handleOwnerCheckbox(this)" style="cursor: pointer; margin: 0;">
                <span style="font-size: 0.9rem; color: #334155;">All Owners</span>
            </label>
    `;
    
    window.momOwners.forEach(owner => {
        const isSelected = window.momOwnerFilter.includes(owner) ? 'checked' : '';
        html += `
            <label style="display: flex; align-items: center; gap: 8px; padding: 8px 12px; cursor: pointer; transition: background 0.2s; white-space: nowrap; margin: 0;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='transparent'">
                <input type="checkbox" value="${window.esc(owner)}" ${isSelected} onchange="window.handleOwnerCheckbox(this)" style="cursor: pointer; margin: 0;">
                <span style="font-size: 0.9rem; color: #334155;">${window.esc(owner)}</span>
            </label>
        `;
    });
    
    html += `</div>`;
    container.innerHTML = html;
}

window.momShowAll = false;
window.momMeetingDateFilter = [];
window.momOwnerFilter = [];

window.switchMOMTab = function(tab) {
    window.currentMOMTab = tab;
    window.momShowAll = false;
    renderTabs();
    renderMOMTable();
};

window.handleDateCheckbox = function(cb) {
    if (cb.value === "") {
        window.momMeetingDateFilter = [];
    } else {
        if (cb.checked) {
            window.momMeetingDateFilter.push(cb.value);
        } else {
            window.momMeetingDateFilter = window.momMeetingDateFilter.filter(v => v !== cb.value);
        }
    }
    window.momShowAll = false;
    renderMOMDateFilter();
    renderMOMTable();
};

window.handleOwnerCheckbox = function(cb) {
    if (cb.value === "") {
        window.momOwnerFilter = [];
    } else {
        if (cb.checked) {
            window.momOwnerFilter.push(cb.value);
        } else {
            window.momOwnerFilter = window.momOwnerFilter.filter(v => v !== cb.value);
        }
    }
    window.momShowAll = false;
    renderMOMOwnerFilter();
    renderMOMTable();
};

// Global click listener to close dropdowns
document.addEventListener('click', function(e) {
    if (!e.target.closest('#mom-date-filter-container') && !e.target.closest('#mom-owner-filter-container')) {
        document.querySelectorAll('.multi-select-dropdown').forEach(d => d.style.display = 'none');
    }
});

window.toggleMOMShowMore = function() {
    window.momShowAll = !window.momShowAll;
    renderMOMTable();
};

function renderMOMTable() {
    const tbody = document.getElementById('mom-table-body');
    if (!tbody) return;

    const isAdmin = ['admin', 'global_admin', 'project_admin'].includes(window.currentRole);

    let filteredTasks = window.momTasks;
    
    const allDatesSet = new Set();
    window.momTasks.forEach(task => {
        if (task.meeting_date) allDatesSet.add(task.meeting_date.split('T')[0]);
    });
    const allSortedDates = Array.from(allDatesSet).sort((a, b) => new Date(b) - new Date(a));

    if (window.currentMOMTab === 'Decisions') {
        filteredTasks = filteredTasks.filter(t => (t.task_type || '').trim().toLowerCase() === 'decision' || (t.task_type || '').trim().toLowerCase() === 'decisions');
    } else if (window.currentMOMTab === 'Discussions') {
        filteredTasks = filteredTasks.filter(t => (t.task_type || '').trim().toLowerCase() === 'discussion' || (t.task_type || '').trim().toLowerCase() === 'discussions');
    } else if (window.currentMOMTab === 'Action Points') {
        filteredTasks = filteredTasks.filter(t => {
            const type = (t.task_type || '').trim().toLowerCase();
            return type !== 'decision' && type !== 'decisions' && type !== 'discussion' && type !== 'discussions';
        });
    }

    if (window.momMeetingDateFilter && window.momMeetingDateFilter.length > 0) {
        filteredTasks = filteredTasks.filter(t => {
            if (!t.meeting_date) return false;
            return window.momMeetingDateFilter.includes(t.meeting_date.split('T')[0]);
        });
    }

    if (window.momOwnerFilter && window.momOwnerFilter.length > 0) {
        filteredTasks = filteredTasks.filter(t => window.momOwnerFilter.includes((t.owner_name || '').trim()));
    }

    // Sort tasks
    filteredTasks.sort((a, b) => {
        const dateA = a.meeting_date ? new Date(a.meeting_date).getTime() : 0;
        const dateB = b.meeting_date ? new Date(b.meeting_date).getTime() : 0;
        if (dateB !== dateA) {
            return dateB - dateA; // latest meeting date first
        }
        
        // For Decisions and Discussions on the same date: sort sequentially (1, 2, 3...) or preserve creation order
        if (window.currentMOMTab === 'Decisions' || window.currentMOMTab === 'Discussions') {
            const sorted = sortMOMDecisionsDiscussions([a, b]);
            return sorted[0] === a ? -1 : 1;
        }

        return 0;
    });

    const thead = tbody.previousElementSibling;
    if (thead) {
        if (window.currentMOMTab === 'Decisions' || window.currentMOMTab === 'Discussions') {
            thead.innerHTML = `
                <tr>
                    <th style="width: 15%;">Meeting Date</th>
                    <th style="width: ${isAdmin ? '80%' : '85%'};">${window.currentMOMTab === 'Decisions' ? 'Decision Details' : 'Discussion Details'}</th>
                    ${isAdmin ? `<th style="width: 5%; text-align: center;">Action</th>` : ''}
                </tr>
            `;
        } else {
            thead.innerHTML = `
                <tr>
                    <th style="width: 4%;">Sr. No.</th>
                    <th style="width: 8%;">Meeting Date</th>
                    <th style="width: 10%;">Project Name</th>
                    <th style="width: 10%;">Piece of Pie</th>
                    <th style="width: 26%;">Action Point</th>
                    <th style="width: 6%;">Internal Owner</th>
                    <th style="width: 6%;">Start Date</th>
                    <th style="width: 6%;">End Date</th>
                    <th style="width: 8%;">Status</th>
                    <th style="width: 12%;">Comments</th>
                    ${isAdmin ? `<th id="mom-th-action" style="width: 4%;">Action</th>` : ''}
                </tr>
            `;
        }
    }

    if (filteredTasks.length === 0) {
        const noDataMsg = window.currentMOMTab === 'Decisions' ? 'No Decisions found for this view.' : window.currentMOMTab === 'Discussions' ? 'No Discussions found for this view.' : 'No MOM tasks found for this view.';
        tbody.innerHTML = `<tr><td colspan="${isAdmin ? 11 : 10}" style="text-align: center; color: #64748b; padding: 20px;">${noDataMsg}</td></tr>`;
        
        const showMoreContainer = document.getElementById('mom-show-more-container');
        if (showMoreContainer) showMoreContainer.style.display = 'none';
        
        return;
    }

    let html = '';
    const today = new Date();
    today.setHours(0,0,0,0);

    const totalFiltered = filteredTasks.length;
    let tasksToRender = filteredTasks;
    if (!window.momShowAll && filteredTasks.length > 4) {
        tasksToRender = filteredTasks.slice(0, 4);
    }

    tasksToRender.forEach((task, index) => {
        const srNo = index + 1; // 1. Sr. No.
        // Actions for Admin
        let actionsTd = '';
        if (isAdmin) {
            actionsTd = `
                <td style="padding: 12px 15px; text-align: center; white-space: nowrap;">
                    <button onclick="window.openEditMOMModal('${task.id}')" style="background:none;border:none;color:var(--primary-blue,#3b82f6);cursor:pointer;padding:4px;margin-right:8px;" title="Edit Task"><i class="fas fa-edit"></i></button>
                    <button onclick="window.deleteMOMTask('${task.id}')" style="background:none;border:none;color:#ef4444;cursor:pointer;padding:4px;" title="Delete Task"><i class="fas fa-trash"></i></button>
                </td>
            `;
        }

        const statusColor = task.status === 'Completed' ? '#10b981' : task.status === 'In Progress' ? '#f59e0b' : '#64748b';
        
        let isStatusDisabled = false;
        if (!isAdmin) {
            const ownerOpt = window.momDropdownOptions.find(o => o.category === 'Internal Owner' && o.option_value === task.owner_name);
            if (ownerOpt && ownerOpt.option_type === 'admin') {
                isStatusDisabled = true;
            }
        }
        
        const disabledAttr = isStatusDisabled ? 'disabled="disabled"' : '';
        const cursorStyle = isStatusDisabled ? 'not-allowed' : 'pointer';

        const statusSelect = `<select 
            ${disabledAttr}
            onchange="window.updateMOMStatus('${task.id}', this.value, this)"
            style="padding: 4px 8px; border-radius: 8px; border: 1.5px solid ${statusColor}; background: ${statusColor}20; color: ${statusColor}; font-weight: 700; font-size: 0.75rem; cursor: ${cursorStyle}; font-family: inherit; outline: none; min-width: 110px; ${isStatusDisabled ? 'opacity: 0.7;' : ''}"
            title="${isStatusDisabled ? 'Status update disabled for admin tasks' : 'Click to update status'}">
            <option value="Pending" ${task.status === 'Pending' ? 'selected' : ''} style="color:#64748b;">Pending</option>
            <option value="In Progress" ${task.status === 'In Progress' ? 'selected' : ''} style="color:#f59e0b;">In Progress</option>
            <option value="Completed" ${task.status === 'Completed' ? 'selected' : ''} style="color:#10b981;">Completed</option>
        </select>`;
        
        let startContent = formatMOMDate(task.start_date);
        if (isAdmin) {
            const dateVal = task.start_date ? task.start_date.split('T')[0] : '';
            const tooltipHtml = `<div style="display: none; position: absolute; bottom: 100%; left: 0; background: #fff; border: 1px solid #cbd5e1; padding: 8px 12px; border-radius: 6px; box-shadow: 0 4px 20px rgba(0,0,0,0.15); font-family: 'Philosopher', sans-serif; font-size: 0.8rem; font-weight: 600; color: var(--primary-blue); z-index: 50; width: max-content; max-width: 220px; margin-bottom: 8px; line-height: 1.3;">Selecting a new date automatically strikes out the old date.</div>`;
            startContent = `<div style="position: relative; width: 100%;">
                <input type="date" value="${dateVal}" onfocus="this.nextElementSibling.style.display='block'" onblur="this.nextElementSibling.style.display='none'" onchange="handleMOMUpdateField('${task.id}', 'start_date', this.value)" title="Selecting a new date will automatically strike out the old date. Click '×' on any old date to erase it." style="border:none; background:transparent; font-family:inherit; color:inherit; width:100%; cursor:pointer;">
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
                `<span style="text-decoration:line-through; color:#999; font-size:0.9em; display:flex; align-items:center; gap:6px; margin-bottom:2px;">
                    ${formatMOMDate(hDate)}
                    ${isAdmin ? `<i class="fas fa-times" style="cursor:pointer; color:#ef4444;" title="Clear This Date" onclick="clearSpecificMOMDateHistory('${task.id}', 'start_date', '${hDate}')"></i>` : ''}
                </span>`
            ).join('');
            startContent = historyHtml + startContent;
        }

        let endContent = formatMOMDate(task.end_date);
        if (isAdmin) {
            const dateVal = task.end_date ? task.end_date.split('T')[0] : '';
            const tooltipHtml = `<div style="display: none; position: absolute; bottom: 100%; left: 0; background: #fff; border: 1px solid #cbd5e1; padding: 8px 12px; border-radius: 6px; box-shadow: 0 4px 20px rgba(0,0,0,0.15); font-family: 'Philosopher', sans-serif; font-size: 0.8rem; font-weight: 600; color: var(--primary-blue); z-index: 50; width: max-content; max-width: 220px; margin-bottom: 8px; line-height: 1.3;">Selecting a new date automatically strikes out the old date.</div>`;
            endContent = `<div style="position: relative; width: 100%;">
                <input type="date" value="${dateVal}" onfocus="this.nextElementSibling.style.display='block'" onblur="this.nextElementSibling.style.display='none'" onchange="handleMOMUpdateField('${task.id}', 'end_date', this.value)" title="Selecting a new date will automatically strike out the old date. Click '×' on any old date to erase it." style="border:none; background:transparent; font-family:inherit; color:inherit; width:100%; cursor:pointer;">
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
                `<span style="text-decoration:line-through; color:#999; font-size:0.9em; display:flex; align-items:center; gap:6px; margin-bottom:2px;">
                    ${formatMOMDate(hDate)}
                    ${isAdmin ? `<i class="fas fa-times" style="cursor:pointer; color:#ef4444;" title="Clear This Date" onclick="clearSpecificMOMDateHistory('${task.id}', 'end_date', '${hDate}')"></i>` : ''}
                </span>`
            ).join('');
            endContent = historyHtml + endContent;
        }

        // Action Point Logic
        let actionPointContent = window.esc(task.task_name) || '-';
        if (isAdmin) {
            actionPointContent = `<div contenteditable="true" onblur="handleMOMUpdateField('${task.id}', 'task_name', this.innerText)" style="outline: none; padding: 4px; min-width: 150px; width: 100%; border-bottom: 1px dashed #cbd5e1; word-wrap: break-word; white-space: pre-wrap; line-height: 1.4;" title="Click to edit Action Point">${window.esc(task.task_name) || ''}</div>`;
        }

        // Meeting Date Logic (Editable but NO history tracking)
        let meetingDateContent = formatMOMDate(task.meeting_date);
        if (isAdmin) {
            const dateVal = task.meeting_date ? task.meeting_date.split('T')[0] : '';
            
            if (window.currentMOMTab === 'Decisions' || window.currentMOMTab === 'Discussions') {
                let optionsHtml = allSortedDates.map(d => `<option value="${window.esc(d)}" ${d === dateVal ? 'selected' : ''}>${window.esc(formatMOMDate(d))}</option>`).join('');
                if (!allSortedDates.includes(dateVal) && dateVal) {
                    optionsHtml = `<option value="${window.esc(dateVal)}" selected>${window.esc(formatMOMDate(dateVal))}</option>` + optionsHtml;
                }
                meetingDateContent = `<select onchange="handleMOMUpdateField('${window.esc(task.id)}', 'meeting_date', this.value)" style="border: 1px solid transparent; background:transparent; font-family:inherit; color:inherit; width:100%; cursor:pointer; outline: none; padding: 4px; border-radius: 4px;">
                    ${optionsHtml}
                </select>`;
            } else {
                meetingDateContent = `<div style="position: relative; width: 100%;">
                    <input type="date" value="${window.esc(dateVal)}" onchange="handleMOMUpdateField('${window.esc(task.id)}', 'meeting_date', this.value)" style="border:none; background:transparent; font-family:inherit; color:inherit; width:100%; cursor:pointer;">
                </div>`;
            }
        }

        // Project Name
        let projectNameContent = window.esc(task.project_name) || '-';
        if (isAdmin) {
            const options = window.momDropdownOptions.filter(d => d.category === 'Project Name');
            const optsHtml = options.map(o => `<option value="${window.esc(o.option_value)}" ${task.project_name === o.option_value ? 'selected' : ''}>${window.esc(o.option_value)}</option>`).join('');
            projectNameContent = `<select onchange="handleMOMUpdateField('${task.id}', 'project_name', this.value)" style="padding: 0; border: none; font-family: inherit; font-size: 0.9rem; background: transparent; max-width: 150px; cursor: pointer; outline: none; appearance: none; -webkit-appearance: none; -moz-appearance: none; color: inherit;" title="Click to edit"><option value="">Select...</option>${optsHtml}</select>`;
        }

        // Piece of Pie
        let subprojectContent = window.esc(task.subproject) || '-';
        if (isAdmin) {
            const options = window.momDropdownOptions.filter(d => d.category === 'Subproject');
            const optsHtml = options.map(o => `<option value="${window.esc(o.option_value)}" ${task.subproject === o.option_value ? 'selected' : ''}>${window.esc(o.option_value)}</option>`).join('');
            subprojectContent = `<select onchange="handleMOMUpdateField('${task.id}', 'subproject', this.value)" style="padding: 0; border: none; font-family: inherit; font-size: 0.9rem; background: transparent; max-width: 150px; cursor: pointer; outline: none; appearance: none; -webkit-appearance: none; -moz-appearance: none; color: inherit;" title="Click to edit"><option value="">Select...</option>${optsHtml}</select>`;
        }

        // Internal Owner
        let ownerContent = `<span style="background: #f1f5f9; padding: 4px 8px; border-radius: 6px; font-size: 0.85rem; font-weight: 600; font-family: 'Philosopher', sans-serif;">${window.esc(task.owner_name) || '-'}</span>`;
        if (isAdmin) {
            const options = window.momDropdownOptions.filter(d => d.category === 'Internal Owner');
            const optsHtml = options.map(o => `<option value="${window.esc(o.option_value)}" ${task.owner_name === o.option_value ? 'selected' : ''}>${window.esc(o.option_value)}</option>`).join('');
            ownerContent = `<select onchange="handleMOMUpdateField('${task.id}', 'owner_name', this.value)" style="padding: 4px 8px; border: none; border-radius: 6px; font-family: 'Philosopher', sans-serif; font-size: 0.85rem; font-weight: 600; background: #f1f5f9; max-width: 120px; cursor: pointer; outline: none; appearance: none; -webkit-appearance: none; -moz-appearance: none; color: inherit; text-align: center;" title="Click to edit"><option value="">Select...</option>${optsHtml}</select>`;
        }

        // Comments Logic
        let commentsContent = '';
        const canEditComments = isAdmin || ['client', 'Company User'].includes(window.currentRole);
        const rawComment = (task.comments || '').trim();

        if (canEditComments) {
            commentsContent = `<div contenteditable="true" 
                placeholder="Click to add comment..." 
                onblur="window.handleMOMUpdateField('${task.id}', 'comments', this.innerText)" 
                style="outline: none; padding: 4px; min-width: 140px; min-height: 24px; width: 100%; border-bottom: 1px dashed #cbd5e1; word-wrap: break-word; white-space: pre-wrap; line-height: 1.4; color: #334155; font-size: 0.85rem;" 
                title="Click to edit Comments">${window.esc(rawComment)}</div>`;
        } else {
            commentsContent = `<span style="color: #64748b; font-size: 0.85rem;">${window.esc(rawComment) || '-'}</span>`;
        }

        if (window.currentMOMTab === 'Decisions' || window.currentMOMTab === 'Discussions') {
            html += `
                <tr style="border-bottom: 1px solid #f1f5f9; transition: background 0.2s;">
                    <td style="padding: 12px 15px; color: #475569;">${meetingDateContent}</td>
                    <td style="padding: 12px 15px; font-weight: 600; color: #1e3a8a; font-family: 'Philosopher', sans-serif;">${actionPointContent}</td>
                    ${isAdmin ? actionsTd : ''}
                </tr>
            `;
        } else {
            html += `
                <tr style="border-bottom: 1px solid #f1f5f9; transition: background 0.2s;">
                    <td style="padding: 12px 15px; color: #475569; font-weight: 600; text-align: center;">${srNo}</td>
                    <td style="padding: 12px 15px; color: #475569;">${meetingDateContent}</td>
                    <td style="padding: 12px 15px; color: #475569; font-family: 'Philosopher', sans-serif;">${projectNameContent}</td>
                    <td style="padding: 12px 15px; color: #475569; font-family: 'Philosopher', sans-serif;">${subprojectContent}</td>
                    <td style="padding: 12px 15px; font-weight: 600; color: #1e3a8a; font-family: 'Philosopher', sans-serif;">${actionPointContent}</td>
                    <td style="padding: 12px 15px; color: #475569;">
                        ${ownerContent}
                    </td>
                    <td style="padding: 12px 15px; color: #475569; font-size: 0.9rem;">${startContent}</td>
                    <td style="padding: 12px 15px; color: #475569; font-size: 0.9rem;">${endContent}</td>
                    <td style="padding: 12px 15px;">${statusSelect}</td>
                    <td style="padding: 12px 15px; color: #475569; max-width: 250px;">
                        ${commentsContent}
                    </td>
                    ${actionsTd}
                </tr>
            `;
        }
    });

    tbody.innerHTML = html;

    const showMoreContainer = document.getElementById('mom-show-more-container');
    if (showMoreContainer) {
        if (totalFiltered > 4) {
            showMoreContainer.style.display = 'flex';
            const btn = document.getElementById('btn-mom-show-more');
            if (btn) {
                btn.innerHTML = window.momShowAll ? '<i class="fas fa-chevron-up"></i> Show Less' : '<i class="fas fa-chevron-down"></i> Show More';
            }
        } else {
            showMoreContainer.style.display = 'none';
        }
    }
}

window.openAddMOMModal = async function() {
    const modal = document.getElementById('add-mom-modal');
    if (modal) {
        const isDecisions = window.currentMOMTab === 'Decisions';
        const isDiscussions = window.currentMOMTab === 'Discussions';
        const isSimple = isDecisions || isDiscussions;

        // Toggle visibility of fields based on tab
        const toggleField = (id, show) => {
            const el = document.getElementById(id);
            if (el && el.parentElement) {
                el.parentElement.style.display = show ? 'flex' : 'none';
            }
        };

        toggleField('mom-project-name', !isSimple);
        toggleField('mom-subproject', !isSimple);
        toggleField('mom-task-type', !isSimple);
        toggleField('mom-owner', !isSimple);
        toggleField('mom-start-date', !isSimple);
        toggleField('mom-end-date', !isSimple);
        toggleField('mom-status', !isSimple);
        toggleField('mom-comments', !isSimple);

        // Update labels and titles
        const nameLabel = document.getElementById('mom-task-name').previousElementSibling;
        if (nameLabel) {
            nameLabel.innerText = isDecisions ? 'Decision Details:' : isDiscussions ? 'Discussion Details:' : 'Action Point / Task Name:';
        }

        const titleText = isDecisions ? 'Add Decision' : isDiscussions ? 'Add Discussion' : 'Add MOM Task';
        document.getElementById('mom-modal-title').innerText = titleText;
        
        // Auto-fill owner if filtering by owner and it's a regular task
        if (!isSimple && window.momOwnerFilter && window.momOwnerFilter.length === 1) {
            document.getElementById('mom-owner').value = window.momOwnerFilter[0];
        } else {
            document.getElementById('mom-owner').value = '';
        }
        
        // Handle Meeting Date input type
        const dateContainer = document.getElementById('mom-meeting-date-container');
        const today = new Date().toISOString().split('T')[0];
        if (dateContainer) {
            if (isSimple) {
                // Collect existing dates
                const dates = new Set();
                if (window.momTasks) {
                    window.momTasks.forEach(task => {
                        if (task.meeting_date) dates.add(task.meeting_date.split('T')[0]);
                    });
                }
                dates.add(today); // Always include today just in case
                const sortedDates = Array.from(dates).sort((a, b) => new Date(b) - new Date(a));
                
                let selectHtml = `<select id="mom-meeting-date" style="padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px; width: 100%; font-family: inherit;">`;
                sortedDates.forEach(d => {
                    const formatted = window.formatMOMDate ? window.formatMOMDate(d) : d;
                    selectHtml += `<option value="${d}">${formatted}</option>`;
                });
                selectHtml += `</select>`;
                dateContainer.innerHTML = selectHtml;
                
                if (window.momMeetingDateFilter) {
                    document.getElementById('mom-meeting-date').value = window.momMeetingDateFilter;
                } else {
                    document.getElementById('mom-meeting-date').value = today;
                }
            } else {
                dateContainer.innerHTML = `<input type="date" id="mom-meeting-date" style="padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px; width: 100%;">`;
                document.getElementById('mom-meeting-date').value = today;
            }
        } else {
            document.getElementById('mom-meeting-date').value = today;
        }

        document.getElementById('mom-start-date').value = today;
        
        document.getElementById('mom-task-id').value = '';
        document.getElementById('mom-task-name').value = '';
        document.getElementById('mom-end-date').value = '';
        document.getElementById('mom-status').value = 'Pending';
        document.getElementById('mom-comments').value = '';

        // If it's simple, automatically set task_type
        if (isSimple) {
            // Need to set the value, but the dropdown options might not be loaded yet.
            // Wait for dropdown load first.
            window._pendingSimpleTaskType = isDecisions ? 'Decision' : 'Discussion';
        }

        // Fetch dynamic dropdowns
        if (window.supabaseClient && window.currentClientId) {
            const { data } = await window.supabaseClient
                .from('gantt_mom_dropdown_options')
                .select('*')
                .eq('client_id', window.currentClientId)
                .order('option_value', { ascending: true });
                
            if (data) {
                const populateSelect = (id, category) => {
                    const select = document.getElementById(id);
                    if (!select) return;
                    
                    const firstOption = select.options.length > 0 && select.options[0].value === "" ? select.options[0].outerHTML : '';
                    
                    let options = data.filter(d => d.category === category);
                    if (category === 'Subproject') {
                        options.sort((a, b) => {
                            let indexA = window.pieceOfPieOrder.indexOf(a.option_value);
                            let indexB = window.pieceOfPieOrder.indexOf(b.option_value);
                            if (indexA === -1) indexA = 999;
                            if (indexB === -1) indexB = 999;
                            if (indexA !== indexB) return indexA - indexB;
                            return a.option_value.localeCompare(b.option_value);
                        });
                    }
                    
                    select.innerHTML = firstOption + options.map(o => `<option value="${window.esc(o.option_value)}">${window.esc(o.option_value)}</option>`).join('');
                };

                populateSelect('mom-project-name', 'Project Name');
                populateSelect('mom-subproject', 'Subproject');
                
                const taskTypeSelect = document.getElementById('mom-task-type');
                if (taskTypeSelect) {
                    const typeOptions = data.filter(d => d.category === 'Task Type' && d.option_value.toLowerCase() !== 'decision' && d.option_value.toLowerCase() !== 'discussion');
                    if (typeOptions.length > 0) {
                        taskTypeSelect.innerHTML = '<option value="">Select Task Type...</option>' + typeOptions.map(o => `<option value="${window.esc(o.option_value)}">${window.esc(o.option_value)}</option>`).join('');
                    }
                    if (isSimple && window._pendingSimpleTaskType) {
                        taskTypeSelect.value = window._pendingSimpleTaskType;
                    }
                }
                
                populateSelect('mom-owner', 'Internal Owner');
            }
        }
        
        modal.style.display = 'flex';
    }
};

window.saveMOMTask = async function() {
    if (!window.supabaseClient) {
        alert("Database connection not ready.");
        return;
    }

    const clientId = localStorage.getItem('selectedClientId');
    if (!clientId) {
        alert("No client selected.");
        return;
    }

    const taskName = document.getElementById('mom-task-name').value.trim();
    if (!taskName) {
        alert("Task name is required.");
        return;
    }

    const btn = document.getElementById('btn-save-mom-task');
    const originalText = btn.innerText;
    btn.innerText = 'Saving...';
    btn.disabled = true;
    
    const taskId = document.getElementById('mom-task-id').value;
    
    const isDecisions = window.currentMOMTab === 'Decisions';
    const isDiscussions = window.currentMOMTab === 'Discussions';
    const isSimple = isDecisions || isDiscussions;

    let taskType = document.getElementById('mom-task-type').value;
    if (isSimple && !taskType) {
        taskType = isDecisions ? 'Decision' : 'Discussion';
    }

    const commentsEl = document.getElementById('mom-comments');
    const commentsVal = commentsEl ? commentsEl.value.trim() : '';

    const payload = {
        client_id: clientId,
        task_name: taskName,
        meeting_date: document.getElementById('mom-meeting-date').value || null,
        project_name: (document.getElementById('mom-project-name').value || '').trim(),
        subproject: (document.getElementById('mom-subproject').value || '').trim(),
        task_type: taskType,
        owner_name: (document.getElementById('mom-owner').value || '').trim(),
        start_date: document.getElementById('mom-start-date').value || null,
        end_date: document.getElementById('mom-end-date').value || null,
        status: document.getElementById('mom-status').value,
        comments: commentsVal || null
    };

    try {
        if (taskId) {
            const { error } = await window.supabaseClient.from('gantt_mom_action_items').update(payload).eq('id', taskId);
            if (error) throw error;
        } else {
            const { error } = await window.supabaseClient.from('gantt_mom_action_items').insert([payload]);
            if (error) throw error;
        }
        
        document.getElementById('add-mom-modal').style.display = 'none';
        
        // Wait for realtime subscription to trigger or manual fetch
        await fetchMOMTasks(clientId);
    } catch (error) {
        console.error("Error saving MOM task:", error);
        alert("Failed to save task: " + error.message);
    } finally {
        btn.innerText = originalText;
        btn.disabled = false;
    }
};

window.openEditMOMModal = async function(taskOrId) {
    let task = null;
    if (typeof taskOrId === 'object' && taskOrId !== null) {
        task = taskOrId;
    } else if (typeof taskOrId === 'string') {
        task = window.momTasks ? window.momTasks.find(t => t.id === taskOrId) : null;
        if (!task) {
            try { task = JSON.parse(taskOrId); } catch(e) {}
        }
    }
    if (!task) return;

    const modal = document.getElementById('add-mom-modal');
    if (!modal) return;
    
    // Set fields
    document.getElementById('mom-modal-title').innerText = 'Edit MOM Task';
    document.getElementById('mom-task-id').value = task.id;
    document.getElementById('mom-task-name').value = task.task_name || '';
    document.getElementById('mom-meeting-date').value = task.meeting_date ? task.meeting_date.split('T')[0] : '';
    document.getElementById('mom-start-date').value = task.start_date ? task.start_date.split('T')[0] : '';
    document.getElementById('mom-end-date').value = task.end_date ? task.end_date.split('T')[0] : '';
    document.getElementById('mom-status').value = task.status || 'Pending';
    document.getElementById('mom-comments').value = task.comments || '';

    // Need to pre-fetch options so we can select them
    if (window.supabaseClient && window.currentClientId) {
        const { data } = await window.supabaseClient
            .from('gantt_mom_dropdown_options')
            .select('*')
            .eq('client_id', window.currentClientId)
            .order('option_value', { ascending: true });
            
        if (data) {
            const populateSelect = (id, category) => {
                const select = document.getElementById(id);
                if (!select) return;
                const firstOption = select.options.length > 0 && select.options[0].value === "" ? select.options[0].outerHTML : '';
                let options = data.filter(d => d.category === category);
                
                if (category === 'Subproject') {
                    options.sort((a, b) => {
                        let indexA = window.pieceOfPieOrder.indexOf(a.option_value);
                        let indexB = window.pieceOfPieOrder.indexOf(b.option_value);
                        if (indexA === -1) indexA = 999;
                        if (indexB === -1) indexB = 999;
                        if (indexA !== indexB) return indexA - indexB;
                        return a.option_value.localeCompare(b.option_value);
                    });
                }
                
                select.innerHTML = firstOption + options.map(o => `<option value="${window.esc(o.option_value)}">${window.esc(o.option_value)}</option>`).join('');
            };
            populateSelect('mom-project-name', 'Project Name');
            populateSelect('mom-subproject', 'Subproject');
            const taskTypeSelect = document.getElementById('mom-task-type');
            if (taskTypeSelect) {
                const typeOptions = data.filter(d => d.category === 'Task Type' && d.option_value.toLowerCase() !== 'decision' && d.option_value.toLowerCase() !== 'discussion');
                if (typeOptions.length > 0) {
                    taskTypeSelect.innerHTML = '<option value="">Select Task Type...</option>' + typeOptions.map(o => `<option value="${window.esc(o.option_value)}">${window.esc(o.option_value)}</option>`).join('');
                }
            }
            populateSelect('mom-owner', 'Internal Owner');
        }
    }

    const isDecisions = task.task_type && (task.task_type.trim().toLowerCase() === 'decision' || task.task_type.trim().toLowerCase() === 'decisions');
    const isDiscussions = task.task_type && (task.task_type.trim().toLowerCase() === 'discussion' || task.task_type.trim().toLowerCase() === 'discussions');
    const isSimple = isDecisions || isDiscussions;

    // Toggle visibility of fields based on type
    const toggleField = (id, show) => {
        const el = document.getElementById(id);
        if (el && el.parentElement) {
            el.parentElement.style.display = show ? 'flex' : 'none';
        }
    };

    toggleField('mom-project-name', !isSimple);
    toggleField('mom-subproject', !isSimple);
    toggleField('mom-task-type', !isSimple);
    toggleField('mom-owner', !isSimple);
    toggleField('mom-start-date', !isSimple);
    toggleField('mom-end-date', !isSimple);
    toggleField('mom-status', !isSimple);
    toggleField('mom-comments', !isSimple);

    // Update labels and titles
    const nameLabel = document.getElementById('mom-task-name').previousElementSibling;
    if (nameLabel) {
        nameLabel.innerText = isDecisions ? 'Decision Details:' : isDiscussions ? 'Discussion Details:' : 'Action Point / Task Name:';
    }

    const titleText = isDecisions ? 'Edit Decision' : isDiscussions ? 'Edit Discussion' : 'Edit MOM Task';
    document.getElementById('mom-modal-title').innerText = titleText;

    document.getElementById('mom-task-id').value = task.id;
    document.getElementById('mom-task-name').value = task.task_name || '';

    // Handle Meeting Date input type
    const dateContainer = document.getElementById('mom-meeting-date-container');
    if (dateContainer) {
        if (isSimple) {
            // Collect existing dates
            const dates = new Set();
            if (window.momTasks) {
                window.momTasks.forEach(t => {
                    if (t.meeting_date) dates.add(t.meeting_date.split('T')[0]);
                });
            }
            if (task.meeting_date) {
                dates.add(task.meeting_date.split('T')[0]);
            }
            const sortedDates = Array.from(dates).sort((a, b) => new Date(b) - new Date(a));
            
            let selectHtml = `<select id="mom-meeting-date" style="padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px; width: 100%; font-family: inherit;">`;
            sortedDates.forEach(d => {
                const formatted = window.formatMOMDate ? window.formatMOMDate(d) : d;
                selectHtml += `<option value="${d}">${formatted}</option>`;
            });
            selectHtml += `</select>`;
            dateContainer.innerHTML = selectHtml;
            document.getElementById('mom-meeting-date').value = task.meeting_date ? task.meeting_date.split('T')[0] : '';
        } else {
            dateContainer.innerHTML = `<input type="date" id="mom-meeting-date" style="padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px; width: 100%;">`;
            document.getElementById('mom-meeting-date').value = task.meeting_date ? task.meeting_date.split('T')[0] : '';
        }
    } else {
        document.getElementById('mom-meeting-date').value = task.meeting_date ? task.meeting_date.split('T')[0] : '';
    }

    document.getElementById('mom-start-date').value = task.start_date ? task.start_date.split('T')[0] : '';
    document.getElementById('mom-end-date').value = task.end_date ? task.end_date.split('T')[0] : '';
    document.getElementById('mom-project-name').value = task.project_name || '';
    document.getElementById('mom-subproject').value = task.subproject || '';
    document.getElementById('mom-task-type').value = task.task_type || '';
    document.getElementById('mom-owner').value = task.owner_name || '';
    document.getElementById('mom-status').value = task.status || 'Pending';
    document.getElementById('mom-comments').value = task.comments || '';

    modal.style.display = 'flex';
};

window.deleteMOMTask = async function(taskId) {
    if (!confirm('Are you sure you want to delete this task?')) return;
    if (!window.supabaseClient) return;

    try {
        const { error } = await window.supabaseClient.from('gantt_mom_action_items').delete().eq('id', taskId);
        if (error) throw error;
        fetchMOMTasks(window.currentClientId);
    } catch (err) {
        alert("Failed to delete task: " + err.message);
    }
};

window.updateMOMStatus = async function(taskId, newStatus, selectElement) {
    if (!window.supabaseClient) return;
    
    // Server-side / JS validation check to ensure client cannot edit admin tasks
    const isAdmin = ['admin', 'global_admin', 'project_admin'].includes(window.currentRole);
    if (!isAdmin) {
        const task = window.momTasks ? window.momTasks.find(t => t.id === taskId) : null;
        if (task) {
            const ownerOpt = window.momDropdownOptions.find(o => o.category === 'Internal Owner' && o.option_value === task.owner_name);
            if (ownerOpt && ownerOpt.option_type === 'admin') {
                alert("You do not have permission to update the status of this task.");
                if (window.fetchMOMTasks && window.currentClientId) window.fetchMOMTasks(window.currentClientId);
                return;
            }
        }
    }
    
    // Optimistically update the UI color
    const statusColor = newStatus === 'Completed' ? '#10b981' : newStatus === 'In Progress' ? '#f59e0b' : '#64748b';
    if (selectElement) {
        selectElement.style.border = `1.5px solid ${statusColor}`;
        selectElement.style.background = `${statusColor}20`;
        selectElement.style.color = statusColor;
    }
    
    try {
        const { error } = await window.supabaseClient.from('gantt_mom_action_items').update({ status: newStatus }).eq('id', taskId);
        if (error) throw error;
    } catch (err) {
        alert("Failed to update status: " + err.message);
        if (window.fetchMOMTasks && window.currentClientId) {
            window.fetchMOMTasks(window.currentClientId); // revert on error
        }
    }
};

window.handleMOMUpdateField = async function(taskId, field, newValue) {
    const isAdmin = ['admin', 'global_admin', 'project_admin'].includes(window.currentRole);
    // Admins can update any field. Clients can update comments.
    if (!isAdmin && field !== 'comments') return;
    
    const task = window.momTasks ? window.momTasks.find(t => t.id === taskId) : null;
    if (!task) return;

    let originalValue = task[field];
    const trimmedNew = (newValue || '').trim();
    const trimmedOrig = (originalValue || '').trim();

    // No change - avoid redundant network request
    if (trimmedNew === trimmedOrig) return;

    const updateData = { [field]: trimmedNew || null };

    // Manage history for dates and action points (admin only)
    if (isAdmin && (field === 'start_date' || field === 'end_date' || field === 'task_name')) {
        const customFields = task.custom_fields || {};
        const historyKey = field + '_history';
        let history = customFields[historyKey] || [];
        
        // If there's an original value and it's different from the new one, log it
        if (originalValue && originalValue !== newValue) {
            let histVal = originalValue;
            if (field === 'start_date' || field === 'end_date') {
                histVal = originalValue.split('T')[0];
            }
            if (!history.includes(histVal)) {
                history.push(histVal);
            }
        }
        
        customFields[historyKey] = history;
        updateData.custom_fields = customFields;
        
        // Also capture original date if it doesn't exist
        const originalFieldKey = 'original_' + field;
        if (!task[originalFieldKey] && originalValue) {
            updateData[originalFieldKey] = originalValue;
        }
    }

    // Optimistically update local task state
    task[field] = trimmedNew || null;

    try {
        const { error } = await window.supabaseClient.from('gantt_mom_action_items').update(updateData).eq('id', taskId);
        if (error) throw error;
        if (window.fetchMOMTasks && window.currentClientId) {
            window.fetchMOMTasks(window.currentClientId);
        }
    } catch (err) {
        console.error("Error updating " + field + ":", err);
        // Revert local state on error
        task[field] = originalValue;
        const fieldLabel = field === 'task_name' ? 'Action Point' : field.replace('_', ' ');
        alert("Failed to update " + fieldLabel + ": " + err.message);
        if (window.fetchMOMTasks && window.currentClientId) {
            window.fetchMOMTasks(window.currentClientId);
        }
    }
};

window.clearSpecificMOMDateHistory = async function(taskId, field, dateToClear) {
    if (!['admin', 'global_admin', 'project_admin'].includes(window.currentRole)) return;
    const task = window.momTasks ? window.momTasks.find(t => t.id === taskId) : null;
    if (!task) return;

    const customFields = task.custom_fields || {};
    const historyKey = field + '_history';
    let history = customFields[historyKey] || [];
    
    if (task['original_' + field]) {
        let origStr = task['original_' + field];
        if (field === 'start_date' || field === 'end_date') {
            origStr = origStr.split('T')[0];
        }
        if (!history.includes(origStr)) history.unshift(origStr);
    }
    
    history = history.filter(d => d !== dateToClear);
    customFields[historyKey] = history;
    
    const updateData = { custom_fields: customFields };
    updateData['original_' + field] = null;
    
    try {
        const { error } = await window.supabaseClient.from('gantt_mom_action_items').update(updateData).eq('id', taskId);
        if (error) throw error;
        if (window.fetchMOMTasks && window.currentClientId) {
            window.fetchMOMTasks(window.currentClientId);
        }
    } catch (err) {
        alert("Failed to clear date history: " + err.message);
    }
};

window.openMOMPDFModal = function() {
    const modal = document.getElementById('mom-pdf-modal');
    if (!modal) return;
    
    const datesListEl = document.getElementById('mom-pdf-dates-list');
    const selectAllCheckbox = document.getElementById('mom-pdf-select-all');
    
    // Get unique meeting dates from momTasks based on current tab filter
    let filteredTasks = window.momTasks || [];

    if (window.currentMOMTab === 'Decisions') {
        filteredTasks = filteredTasks.filter(t => (t.task_type || '').trim().toLowerCase() === 'decision' || (t.task_type || '').trim().toLowerCase() === 'decisions');
    } else if (window.currentMOMTab === 'Discussions') {
        filteredTasks = filteredTasks.filter(t => (t.task_type || '').trim().toLowerCase() === 'discussion' || (t.task_type || '').trim().toLowerCase() === 'discussions');
    }

    if (window.momOwnerFilter && window.momOwnerFilter.length > 0) {
        filteredTasks = filteredTasks.filter(t => window.momOwnerFilter.includes((t.owner_name || '').trim()));
    }
    
    const datesSet = new Set();
    filteredTasks.forEach(task => {
        if (task.meeting_date) {
            datesSet.add(task.meeting_date.split('T')[0]);
        }
    });
    
    const uniqueDates = Array.from(datesSet).sort((a, b) => new Date(b) - new Date(a));
    
    const formatDate = (d) => {
        if (!d) return '-';
        const date = new Date(d);
        return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' }).replace(/ /g, '-');
    };

    datesListEl.innerHTML = '';
    
    if (uniqueDates.length === 0) {
        datesListEl.innerHTML = '<p style="color: #64748b; font-size: 0.9rem;">No meeting dates found for the current selection.</p>';
        selectAllCheckbox.disabled = true;
    } else {
        selectAllCheckbox.disabled = false;
        selectAllCheckbox.checked = false;
        
        uniqueDates.forEach(date => {
            const container = document.createElement('div');
            container.style.marginBottom = '12px';

            const label = document.createElement('label');
            label.style.display = 'flex';
            label.style.alignItems = 'center';
            label.style.gap = '10px';
            label.style.cursor = 'pointer';
            label.style.color = '#334155';
            
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.className = 'mom-pdf-date-checkbox';
            checkbox.value = date;
            checkbox.style.width = '16px';
            checkbox.style.height = '16px';
            
            // If the UI filter already has a date selected, check it by default
            if (window.momMeetingDateFilter && window.momMeetingDateFilter === date) {
                checkbox.checked = true;
            }
            
            label.appendChild(checkbox);
            label.appendChild(document.createTextNode(formatDate(date)));
            container.appendChild(label);

            // Check if there are decisions or discussions for this date
            const dateDecisions = window.momTasks ? window.momTasks.filter(t => t.meeting_date && t.meeting_date.split('T')[0] === date && ((t.task_type || '').trim().toLowerCase() === 'decision' || (t.task_type || '').trim().toLowerCase() === 'decisions')) : [];
            const dateDiscussions = window.momTasks ? window.momTasks.filter(t => t.meeting_date && t.meeting_date.split('T')[0] === date && ((t.task_type || '').trim().toLowerCase() === 'discussion' || (t.task_type || '').trim().toLowerCase() === 'discussions')) : [];
            
            if (dateDecisions.length > 0 || dateDiscussions.length > 0) {
                const extraLabel = document.createElement('label');
                extraLabel.style.display = 'flex';
                extraLabel.style.alignItems = 'center';
                extraLabel.style.gap = '8px';
                extraLabel.style.marginLeft = '26px';
                extraLabel.style.marginTop = '6px';
                extraLabel.style.cursor = 'pointer';
                extraLabel.style.color = '#475569';
                extraLabel.style.fontSize = '0.9rem';

                const extraCheckbox = document.createElement('input');
                extraCheckbox.type = 'checkbox';
                extraCheckbox.className = 'mom-pdf-include-extras-checkbox';
                extraCheckbox.value = date;
                extraCheckbox.style.width = '14px';
                extraCheckbox.style.height = '14px';
                extraCheckbox.checked = true;

                extraLabel.appendChild(extraCheckbox);
                let txt = 'Include ';
                if (dateDecisions.length > 0 && dateDiscussions.length > 0) txt += 'Decisions & Discussions';
                else if (dateDecisions.length > 0) txt += 'Decisions';
                else txt += 'Discussions';
                
                extraLabel.appendChild(document.createTextNode(txt));
                container.appendChild(extraLabel);
            }
            
            datesListEl.appendChild(container);
        });
    }

    modal.style.display = 'flex';
};

window.toggleAllMOMPDFDates = function(selectAllCheckbox) {
    const checkboxes = document.querySelectorAll('.mom-pdf-date-checkbox');
    checkboxes.forEach(cb => {
        cb.checked = selectAllCheckbox.checked;
    });
};

window.generateMOMPDF = async function() {
    const btn = document.getElementById('btn-confirm-mom-pdf');
    if (!btn) return;
    
    // Gather selected dates
    const checkboxes = document.querySelectorAll('.mom-pdf-date-checkbox');
    const selectedDates = [];
    checkboxes.forEach(cb => {
        if (cb.checked) {
            selectedDates.push(cb.value);
        }
    });

    if (checkboxes.length > 0 && selectedDates.length === 0) {
        alert('Please select at least one meeting date.');
        return;
    }

    const extrasCheckboxes = document.querySelectorAll('.mom-pdf-include-extras-checkbox');
    const datesWithExtras = [];
    extrasCheckboxes.forEach(cb => {
        if (cb.checked) {
            datesWithExtras.push(cb.value);
        }
    });

    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Generating...';
    btn.disabled = true;

    try {
        const projectName = localStorage.getItem('selectedProjectName') || 'Project';
        const clientLogoUrl = localStorage.getItem('selectedClientLogo') || window.clientLogoUrl || '';
        
        let filteredTasks = window.momTasks || [];
        
        // Filter by Tab
        if (window.currentMOMTab === 'Decisions') {
            filteredTasks = filteredTasks.filter(t => (t.task_type || '').trim().toLowerCase() === 'decision' || (t.task_type || '').trim().toLowerCase() === 'decisions');
        } else if (window.currentMOMTab === 'Discussions') {
            filteredTasks = filteredTasks.filter(t => (t.task_type || '').trim().toLowerCase() === 'discussion' || (t.task_type || '').trim().toLowerCase() === 'discussions');
        }
        
        // Filter by Owner
        if (window.momOwnerFilter && window.momOwnerFilter.length > 0) {
            filteredTasks = filteredTasks.filter(t => window.momOwnerFilter.includes((t.owner_name || '').trim()));
        }
        
        // Filter by Selected Dates
        if (selectedDates.length > 0) {
            filteredTasks = filteredTasks.filter(task => {
                if (!task.meeting_date) return false;
                return selectedDates.includes(task.meeting_date.split('T')[0]);
            });
        }
        
        // Exclude Decisions and Discussions from the main table, they will be rendered below if requested
        filteredTasks = filteredTasks.filter(t => {
            const type = (t.task_type || '').trim().toLowerCase();
            return type !== 'decision' && type !== 'decisions' && type !== 'discussion' && type !== 'discussions';
        });
        
        // Filter by Tab
        if (window.currentMOMTab !== 'Action Points') {
            filteredTasks = filteredTasks.filter(t => t.owner_name && t.owner_name.trim() === window.currentMOMTab);
        }

        if (filteredTasks.length === 0) {
            alert('No tasks to generate PDF for the current filter.');
            return;
        }

        const formatDate = (d) => {
            if (!d) return '-';
            const date = new Date(d);
            return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' }).replace(/ /g, '-');
        };

        const esc = (str) => {
            if (str == null) return '';
            return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\n/g, '<br>');
        };

        const taskRows = filteredTasks.map((t, index) => {
            let bg = '#f1f5f9', text = '#64748b', status = t.status || 'Pending';
            if (status === 'Completed') { bg = '#dcfce7'; text = '#166534'; }
            else if (status === 'In Progress' || status === 'In progress') { bg = '#fef9c3'; text = '#854d0e'; }
            const statusHtml = `<span style="background: ${bg}; color: ${text}; padding: 2px 6px; border-radius: 6px; font-size: 0.62rem; font-weight: 700; border: 1px solid currentColor; display: inline-block; white-space: nowrap; line-height: 1.2;">${window.esc(status)}</span>`;
            
            // Start Date with History
            let startHistory = (t.custom_fields && t.custom_fields.start_date_history) ? [...t.custom_fields.start_date_history] : [];
            if (t.original_start_date && !startHistory.includes(t.original_start_date.split('T')[0])) {
                startHistory.unshift(t.original_start_date.split('T')[0]);
            }
            const currStartStr = t.start_date ? t.start_date.split('T')[0] : '';
            startHistory = startHistory.map(d => d.split('T')[0]).filter(d => d !== currStartStr);
            startHistory = [...new Set(startHistory)];
            
            let startContent = '';
            if (startHistory.length > 0) {
                startContent += startHistory.map(hDate => `<div style="text-decoration: line-through; color: #94a3b8; font-size: 0.85em; margin-bottom: 2px;">${formatDate(hDate)}</div>`).join('');
            }
            startContent += `<div>${formatDate(t.start_date)}</div>`;

            // End Date with History
            let endHistory = (t.custom_fields && t.custom_fields.end_date_history) ? [...t.custom_fields.end_date_history] : [];
            if (t.original_end_date && !endHistory.includes(t.original_end_date.split('T')[0])) {
                endHistory.unshift(t.original_end_date.split('T')[0]);
            }
            const currEndStr = t.end_date ? t.end_date.split('T')[0] : '';
            endHistory = endHistory.map(d => d.split('T')[0]).filter(d => d !== currEndStr);
            endHistory = [...new Set(endHistory)];
            
            let endContent = '';
            if (endHistory.length > 0) {
                endContent += endHistory.map(hDate => `<div style="text-decoration: line-through; color: #94a3b8; font-size: 0.85em; margin-bottom: 2px;">${formatDate(hDate)}</div>`).join('');
            }
            endContent += `<div>${formatDate(t.end_date)}</div>`;

            return `
            <tr>
                <td style="text-align: center;">${index + 1}</td>
                <td style="white-space: nowrap;">${formatDate(t.meeting_date)}</td>
                <td>${esc(t.project_name)}</td>
                <td>${esc(t.subproject)}</td>
                <td style="font-weight: 600;">${esc(t.task_name)}</td>
                <td style="white-space: nowrap;">${esc(t.owner_name)}</td>
                <td style="white-space: nowrap;">${startContent}</td>
                <td style="white-space: nowrap;">${endContent}</td>
                <td style="text-align: center;">${statusHtml}</td>
                <td>${esc(t.comments)}</td>
            </tr>`;
        }).join('');

        let subtitle = '';
        if (selectedDates.length > 0) {
            if (selectedDates.length === checkboxes.length && checkboxes.length > 1) {
                subtitle = 'All Meeting Dates';
            } else if (selectedDates.length === 1) {
                subtitle = 'Meeting Date: ' + formatDate(selectedDates[0]);
            } else {
                subtitle = 'Meeting Dates: ' + selectedDates.sort((a,b)=>new Date(a)-new Date(b)).map(d => formatDate(d)).join(', ');
            }
        } else {
            subtitle = '(All Dates)';
        }

        const tblLogoUrl = new URL('../TBL header logo.png', window.location.href).href;

        const reportHtml = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>MOM Tracker - ${esc(projectName)}</title>
            <style>
                @import url('https://fonts.googleapis.com/css2?family=Philosopher:ital,wght@0,400;0,700;1,400;1,700&display=swap');
                body { 
                    font-family: 'Philosopher', sans-serif; 
                    margin: 0; 
                    padding: 40px; 
                    color: #1e293b; 
                    -webkit-print-color-adjust: exact !important; 
                    print-color-adjust: exact !important; 
                    background-color: #f8fafc;
                }
                .report-container {
                    max-width: 1400px;
                    margin: 0 auto;
                    background: white;
                    padding: 40px;
                    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
                    border-radius: 8px;
                }
                .header { text-align: center; margin-bottom: 30px; position: relative; }
                .logos-container { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
                .logo { height: 60px; max-width: 150px; object-fit: contain; }
                .title-box { background: #004D99; color: white; padding: 12px; border-radius: 6px; margin-bottom: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
                .title-box h1 { margin: 0; font-size: 1.4rem; font-weight: 800; letter-spacing: 0.5px; }
                .subtitle { font-size: 1rem; font-weight: 700; color: #475569; margin-bottom: 15px; }
                
                table { 
                    width: 100%; 
                    border-collapse: collapse; 
                    margin-bottom: 24px; 
                }
                th { 
                    background: #004D99; 
                    color: white; 
                    font-size: 0.72rem; 
                    padding: 8px 6px; 
                    text-align: left; 
                    border: 1px solid #003366; 
                    vertical-align: middle; 
                }
                td { 
                    border: 1px solid #cbd5e1; 
                    padding: 7px 6px; 
                    font-size: 0.72rem; 
                    vertical-align: top; 
                    line-height: 1.4; 
                    word-break: break-word; 
                    overflow-wrap: anywhere; 
                    color: #334155; 
                }
                tr:nth-child(even) { background: #f1f5f9; }
                
                .mom-extra-section {
                    margin-top: 24px;
                    border-top: 2px solid #004D99;
                    padding-top: 16px;
                    page-break-inside: avoid;
                }
                .mom-extra-heading {
                    color: #004D99;
                    margin-top: 0;
                    margin-bottom: 8px;
                    font-size: 0.95rem;
                    font-weight: 700;
                }
                .mom-extra-subheading {
                    color: #475569;
                    margin-top: 8px;
                    margin-bottom: 6px;
                    font-size: 0.82rem;
                    font-weight: 700;
                }
                .mom-extra-list {
                    margin-top: 0;
                    padding-left: 18px;
                    margin-bottom: 14px;
                }
                .mom-extra-item {
                    margin-bottom: 5px;
                    line-height: 1.4;
                    color: #334155;
                    font-size: 0.72rem;
                }
    
                @page { 
                    size: A4 portrait;
                    margin: 8mm; 
                }
                @media print {
                    html, body {
                        width: 100% !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        background: #ffffff !important;
                    }
                    .no-print { display: none !important; }
                    .report-container { 
                        width: 100% !important;
                        max-width: 100% !important; 
                        margin: 0 !important;
                        padding: 0 !important; 
                        box-shadow: none !important; 
                        border-radius: 0 !important; 
                    }
                    table { 
                        page-break-inside: auto; 
                        width: 100% !important; 
                    }
                    th { font-size: 0.68rem; padding: 6px 4px; }
                    td { font-size: 0.68rem; padding: 5px 4px; }
                    .mom-extra-item { font-size: 0.68rem !important; }
                    .mom-extra-subheading { font-size: 0.75rem !important; }
                    .mom-extra-heading { font-size: 0.85rem !important; }
                    tr { 
                        page-break-inside: avoid; 
                        page-break-after: auto; 
                    }
                    thead { display: table-header-group; }
                    tfoot { display: table-footer-group; }
                }
            </style>
        </head>
        <body>
            <div class="no-print" style="background: #f1f5f9; padding: 15px; text-align: center; margin-bottom: 20px; border-radius: 8px; border: 1px dashed #cbd5e1; max-width: 800px; margin-left: auto; margin-right: auto;">
                <button onclick="window.print()" style="background: #004D99; color: white; padding: 10px 25px; border: none; border-radius: 5px; cursor: pointer; font-weight: 700; font-size: 1rem; transition: background 0.3s;">
                    <i class="fas fa-print"></i> Click to Print or Save as PDF
                </button>
                <p style="font-size: 0.85rem; margin-top: 10px; color: #475569;">Note: In print settings, select Paper size: <strong>A4</strong>, Layout: <strong>Portrait</strong>, Margins: <strong>Default</strong> or <strong>None</strong>, and enable <strong>Background graphics</strong>.</p>
            </div>
    
            <div class="report-container">
                <div class="header">
                    <div class="logos-container">
                        ${clientLogoUrl ? `<img src="${esc(clientLogoUrl)}" style="height: 50px; max-width: 180px; object-fit: contain;" alt="Client Logo">` : '<div></div>'}
                        <img src="${esc(tblLogoUrl)}" style="height: 40px; max-width: 130px; object-fit: contain;" alt="TBL Logo">
                    </div>
                    <div class="title-box">
                        <h1>${esc(projectName)} | Minutes of Meeting</h1>
                    </div>
                    <div class="subtitle">
                        ${subtitle}
                    </div>
                </div>
    
                <table>
                    <thead>
                        <tr>
                            <th style="width: 4%;">Sr.</th>
                            <th style="white-space: nowrap;">Date</th>
                            <th>Project Name</th>
                            <th>Piece of Pie</th>
                            <th>Action Point</th>
                            <th style="white-space: nowrap;">Owner</th>
                            <th style="white-space: nowrap;">Start Date</th>
                            <th style="white-space: nowrap;">End Date</th>
                            <th style="text-align: center; min-width: 82px;">Status</th>
                            <th>Comments</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${taskRows}
                    </tbody>
                </table>
    
                ${(function() {
                    let extraContentHtml = '';
                    if (datesWithExtras.length > 0) {
                        datesWithExtras.forEach(date => {
                            if (selectedDates.includes(date) || selectedDates.length === 0) {
                                const rawDecisions = window.momTasks ? window.momTasks.filter(t => t.meeting_date && t.meeting_date.split('T')[0] === date && ((t.task_type || '').trim().toLowerCase() === 'decision' || (t.task_type || '').trim().toLowerCase() === 'decisions')) : [];
                                const rawDiscussions = window.momTasks ? window.momTasks.filter(t => t.meeting_date && t.meeting_date.split('T')[0] === date && ((t.task_type || '').trim().toLowerCase() === 'discussion' || (t.task_type || '').trim().toLowerCase() === 'discussions')) : [];
                                
                                const dateDecisions = sortMOMDecisionsDiscussions(rawDecisions);
                                const dateDiscussions = sortMOMDecisionsDiscussions(rawDiscussions);
                                
                                if (dateDecisions.length > 0 || dateDiscussions.length > 0) {
                                    extraContentHtml += `<div class="mom-extra-section">`;
                                    
                                    // Only show meeting date subheader if multiple dates were selected to avoid redundancy
                                    if (selectedDates.length > 1 || (selectedDates.length === 0 && datesWithExtras.length > 1)) {
                                        extraContentHtml += `<h3 class="mom-extra-heading">Meeting: ${formatDate(date)}</h3>`;
                                    }
                                    
                                    if (dateDecisions.length > 0) {
                                        extraContentHtml += `<h4 class="mom-extra-subheading">Decisions</h4>
                                        <ul class="mom-extra-list">
                                            ${dateDecisions.map(d => `<li class="mom-extra-item">${esc(d.task_name)}</li>`).join('')}
                                        </ul>`;
                                    }
                                    
                                    if (dateDiscussions.length > 0) {
                                        extraContentHtml += `<h4 class="mom-extra-subheading">Discussions</h4>
                                        <ul class="mom-extra-list">
                                            ${dateDiscussions.map(d => `<li class="mom-extra-item">${esc(d.task_name)}</li>`).join('')}
                                        </ul>`;
                                    }
                                    
                                    extraContentHtml += `</div>`;
                                }
                            }
                        });
                    }
                    return extraContentHtml;
                })()}
    
                <div style="margin-top: 30px; font-size: 0.75rem; color: #64748b; font-style: italic; text-align: center;">
                    Strictly Confidential | Generated on ${new Date().toLocaleString()} | ${esc(projectName)} - TBL Impact Anchor
                </div>
            </div>
        </body>
        </html>
        `;

        const printWindow = window.open('', '_blank');
        printWindow.document.write(reportHtml);
        printWindow.document.close();
        
        // Hide modal
        document.getElementById('mom-pdf-modal').style.display = 'none';

    } catch (err) {
        console.error('PDF Generation Error:', err);
        alert('Failed to generate PDF. Check console for details.');
    } finally {
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
};
