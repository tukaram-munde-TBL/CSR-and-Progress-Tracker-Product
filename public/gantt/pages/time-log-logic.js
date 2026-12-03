// --- TIME LOG LOGIC ---
const esc = window.esc;

let tlPhaseOrder = [];


let tlAllTasks = [];
let tlEditingId = null;
let tlLogsLimit = 3; // Default limit for dashboard view

function tlGetMatchedPhase(task) {
    if (!task) return null;
    const tp = (task.phase || '').toLowerCase().trim();
    const tn = (task.name || '').toLowerCase().trim();
    for (const op of tlPhaseOrder) {
        const opl = op.toLowerCase().trim();
        const prefix = opl.split('.')[0].trim();
        if (tp === opl || (tp && opl.includes(tp)) || (tp && tp.includes(opl))) return op;
        if (tn.startsWith(prefix.toLowerCase() + '.') || tn.startsWith(prefix.toLowerCase() + ' ')) return op;
    }
    // Fallback: If it's a new phase not in canonical list, we'll still use its own phase name
    if (tp) {
        const rawPhase = task.phase.trim();
        if (!tlPhaseOrder.includes(rawPhase)) return rawPhase;
    }
    return null;
}

function tlUpdatePhaseOrder() {
    if (!tlAllTasks || tlAllTasks.length === 0) return;

    const rawPhases = [...new Set(tlAllTasks.map(t => t.phase).filter(p => p))];
    const phaseInfo = rawPhases.map(phaseName => {
        const pTasks = tlAllTasks.filter(t => t.phase === phaseName);
        const start = new Date(Math.min(...pTasks.map(t => new Date(t.start_date))));
        const end = new Date(Math.max(...pTasks.map(t => new Date(t.end_date))));
        return { name: phaseName, start, end };
    });

    const admfOrder = [
        'Governance',
        'Compliance',
        'Finance',
        'Programs',
        'Monitoring',
        'Operations',
        'Communications',
        'External Representation'
    ];

    phaseInfo.sort((a, b) => {
        const indexA = admfOrder.indexOf(a.name);
        const indexB = admfOrder.indexOf(b.name);
        
        if (indexA !== -1 && indexB !== -1) return indexA - indexB;
        if (indexA !== -1) return -1;
        if (indexB !== -1) return 1;

        if (a.start < b.start) return -1;
        if (a.start > b.start) return 1;
        return a.end - b.end;
    });

    tlPhaseOrder = phaseInfo.map(pi => pi.name);
    tlPopulatePhaseSelect();
}

function tlPopulatePhaseSelect() {
    const select = document.getElementById('project-select');
    if (!select) return;
    const currentValue = select.value;
    select.innerHTML = '<option value="">-- Select Phase --</option>';
    tlPhaseOrder.forEach(phase => {
        const opt = document.createElement('option');
        opt.value = phase;
        opt.innerText = phase;
        select.appendChild(opt);
    });
    if (tlPhaseOrder.includes(currentValue)) select.value = currentValue;
}

window.initTimeLogModule = async () => {
    await window.supabaseClientReady; // wait for async Supabase init
    // 1. Initialize Auth & Profile (Shared logic will handle this)

    // 2. Default Date
    const logDateInput = document.getElementById('log-date');
    const today = new Date().toISOString().split('T')[0];
    if (logDateInput) logDateInput.value = today;

    // 3. Fetch Tasks and Setup Filtering
    await tlPopulateTasks();
    await tlPopulateAdmins('user-options-container');

    // Custom Multiselect Toggle
    const trigger = document.getElementById('multiselect-trigger');
    const optionsContainer = document.getElementById('user-options-container');
    if (trigger && optionsContainer) {
        trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            optionsContainer.classList.toggle('show');
        });
        document.addEventListener('click', (e) => {
            if (!trigger.contains(e.target) && !optionsContainer.contains(e.target)) {
                optionsContainer.classList.remove('show');
            }
        });
    }

    const phaseSelect = document.getElementById('project-select');
    if (phaseSelect) {
        phaseSelect.addEventListener('change', () => {
            tlRenderTaskOptions(phaseSelect.value);
        });
    }

    const userFilter = document.getElementById('user-filter');
    if (userFilter) {
        userFilter.addEventListener('change', () => {
            tlFetchLogs(isDashboard ? tlLogsLimit : null);
        });
    }

    // 4. Fetch Existing Logs with limit
    const isDashboard = window.location.pathname.includes('admin');
    await tlFetchLogs(isDashboard ? tlLogsLimit : null);

    // 5. Handle General Log Toggle
    const btnGeneral = document.getElementById('btn-general-log');
    const taskSelectContainer = document.querySelector('.searchable-dropdown');
    let isGeneralLog = false;

    if (btnGeneral) {
        btnGeneral.addEventListener('click', () => {
            isGeneralLog = !isGeneralLog;
            const container = document.getElementById('task-input-container');
            if (isGeneralLog) {
                if (container) container.innerHTML = '<input type="text" id="manual-activity" placeholder="Enter activity name..." required style="width: 100%;">';
                btnGeneral.innerText = 'Back to Task List';
            } else {
                if (container) container.innerHTML = `
                    <select id="task-select" required style="width: 100%;">
                        <option value="">-- Select Task --</option>
                    </select>
                `;
                btnGeneral.innerText = 'Enter General Log';
                tlPopulateTasks();
            }
        });
    }

    // 6. Form Submission
    const form = document.getElementById('time-log-form');
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            const project = document.getElementById('project-select').value;
            const logDate = document.getElementById('log-date').value;
            
            // Get selected members from checkboxes
            const checkboxes = document.querySelectorAll('#user-options-container input[type="checkbox"]:checked');
            const selectedUsers = Array.from(checkboxes).map(cb => cb.value);
            const userName = selectedUsers.join(', ');
            
            if (selectedUsers.length === 0) {
                alert('Please select at least one user.');
                return;
            }

            const hours = parseFloat(document.getElementById('log-hours').value);
            const billingType = document.getElementById('billing-type').value;
            const notes = document.getElementById('log-notes').value;

            let taskId = null;
            let activityName = '';

            if (isGeneralLog) {
                const manualInput = document.getElementById('manual-activity');
                activityName = manualInput ? manualInput.value : '';
            } else {
                const taskSelect = document.getElementById('task-select');
                taskId = taskSelect ? taskSelect.value : null;
                const taskOption = document.querySelector(`#task-select option[value="${taskId}"]`);
                activityName = taskOption ? taskOption.text : 'Unknown Task';
            }

            const newLog = {
                project_name: project,
                client_id: window.currentClientId || null,
                task_id: taskId || null,
                activity_name: activityName,
                log_date: logDate,
                user_name: userName, // Comma separated string
                hours: hours,
                billing_type: billingType,
                notes: notes
            };

            // PREVENT DUPLICATES: Disable button and show status
            const submitBtn = form.querySelector('button[type="submit"]');
            const originalBtnText = submitBtn.innerText;
            submitBtn.disabled = true;
            submitBtn.innerText = 'Saving...';

            if (tlEditingId) {
                const { data, error } = await window.supabaseClient
                    .from('gantt_time_logs')
                    .update(newLog)
                    .eq('id', tlEditingId);

                if (error) {
                    alert('Error updating log: ' + error.message);
                    submitBtn.disabled = false;
                    submitBtn.innerText = originalBtnText;
                    return;
                }
                tlEditingId = null;
                const saveBtn = document.querySelector('.btn-save-log');
                if (saveBtn) saveBtn.innerText = 'Save Time Log';
                tlShowSaveIndicator('Log Updated!');
            } else {
                const { data, error } = await window.supabaseClient
                    .from('gantt_time_logs')
                    .insert([newLog]);

                if (error) {
                    alert('Error saving log: ' + error.message);
                    submitBtn.disabled = false;
                    submitBtn.innerText = originalBtnText;
                    return;
                }
                tlShowSaveIndicator('Log Saved!');
            }

            submitBtn.disabled = false;
            submitBtn.innerText = originalBtnText;

            form.reset();
            // Clear custom checkboxes
            document.querySelectorAll('#user-options-container input[type="checkbox"]').forEach(cb => cb.checked = false);
            tlUpdateSelectedText();

            if (logDateInput) logDateInput.value = today;
            if (document.getElementById('time-log-form-card').style.display !== 'none') {
                tlToggleTimeLogForm();
            }
            tlFetchLogs(isDashboard ? tlLogsLimit : null);
        });
    }
};

async function tlPopulateTasks() {
    if (!window.supabaseClient) return;
    
    let query = window.supabaseClient
        .from('gantt_tasks')
        .select('*')
        .order('start_date', { ascending: true });

    if (window.currentClientId) {
        query = query.eq('client_id', window.currentClientId);
    }

    const { data, error } = await query;

    if (error) {
        console.error('Error fetching tasks:', error);
        return;
    }

    tlAllTasks = data || [];
    tlUpdatePhaseOrder();
    tlRenderTaskOptions(''); // Initially empty or all
}

function tlRenderTaskOptions(selectedPhase) {
    const select = document.getElementById('task-select');
    if (!select) return;

    select.innerHTML = '<option value="">-- Select Task --</option>';

    const filtered = selectedPhase
        ? tlAllTasks.filter(t => tlGetMatchedPhase(t) === selectedPhase)
        : tlAllTasks;

    // Group tasks by sub_phase to avoid "all in one" flat list
    const groups = {};
    const groupOrder = [];

    filtered.forEach(task => {
        let groupName = task.sub_phase || 'General Tasks';

        if (!selectedPhase) {
            const phase = tlGetMatchedPhase(task) || 'General';
            groupName = `${phase} — ${groupName}`;
        }

        if (!groups[groupName]) {
            groups[groupName] = [];
            groupOrder.push(groupName);
        }
        groups[groupName].push(task);
    });

    groupOrder.forEach(groupName => {
        const optgroup = document.createElement('optgroup');
        optgroup.label = groupName;

        groups[groupName].forEach(task => {
            const opt = document.createElement('option');
            opt.value = task.id;
            opt.innerText = task.name;
            optgroup.appendChild(opt);
        });

        select.appendChild(optgroup);
    });
}

async function tlPopulateAdmins(containerId) {
    if (!window.supabaseClient) return;
    const { data, error } = await window.supabaseClient
        .from('profiles')
        .select('email, role, full_name')
        .in('role', ['admin', 'global_admin', 'project_admin']);

    if (error) {
        console.error('Error fetching admins:', error);
        return;
    }

    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = '';
    data.forEach((profile, index) => {
        const name = profile.full_name || (profile.email ? profile.email.split('@')[0] : 'Admin');
        const optionDiv = document.createElement('div');
        optionDiv.className = 'multiselect-option';
        optionDiv.innerHTML = `
            <label class="multiselect-label" style="display: flex; align-items: center; gap: 12px; width: 100%; cursor: pointer; padding: 10px 12px;">
                <input type="checkbox" id="user-${index}" value="${name}" onchange="tlUpdateSelectedText()" style="width: 18px; height: 18px; cursor: pointer; accent-color: var(--primary-blue);">
                <span style="font-size: 0.95rem; color: #1e293b; font-weight: 500;">${name}</span>
            </label>
        `;
        container.appendChild(optionDiv);
    });

    // Also populate filter if it exists
    const filterSelect = document.getElementById('user-filter');
    if (filterSelect) {
        const currentFilter = filterSelect.value;
        filterSelect.innerHTML = '<option value="">All Users</option>';
        data.forEach(profile => {
            const name = profile.full_name || (profile.email ? profile.email.split('@')[0] : 'Admin');
            const opt = document.createElement('option');
            opt.value = name;
            opt.innerText = name;
            filterSelect.appendChild(opt);
        });
        filterSelect.value = currentFilter;
    }
}

window.tlUpdateSelectedText = function() {
    const checkboxes = document.querySelectorAll('#user-options-container input[type="checkbox"]:checked');
    const textSpan = document.getElementById('selected-users-text');
    if (!textSpan) return;
    
    if (checkboxes.length === 0) {
        textSpan.innerText = 'Select User(s)';
        textSpan.style.color = '#94a3b8';
    } else if (checkboxes.length === 1) {
        textSpan.innerText = checkboxes[0].value;
        textSpan.style.color = 'inherit';
    } else {
        textSpan.innerText = `${checkboxes.length} users selected`;
        textSpan.style.color = 'inherit';
    }
};

async function tlFetchLogs(limit = null) {
    if (!window.supabaseClient) return;

    const userFilter = document.getElementById('user-filter');
    const selectedUser = userFilter ? userFilter.value : '';

    let query = window.supabaseClient
        .from('gantt_time_logs')
        .select('*');

    if (selectedUser) {
        query = query.ilike('user_name', `%${selectedUser}%`);
    }

    if (window.currentClientId) {
        query = query.eq('client_id', window.currentClientId);
    }

    query = query.order('log_date', { ascending: false });

    if (limit) {
        query = query.limit(limit);
    } else {
        query = query.limit(1000); // Full view loads up to 1000 logs cleanly
    }

    const { data, error } = await query;

    if (error) {
        console.error('Error fetching logs:', error);
        return;
    }

    const tbody = document.getElementById('logs-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    data.forEach(log => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${esc(log.log_date)}</td>
            <td>${esc(log.user_name)}</td>
            <td>${esc(log.project_name) || 'Phase 2.0'}</td>
            <td style="min-width: 200px; line-height: 1.5; padding: 12px 8px;">${esc(log.activity_name)}</td>
            <td>${esc(log.hours)}</td>
            <td><span class="status-pill ${log.billing_type === 'Billable' ? 'completed' : 'pending'}">${esc(log.billing_type)}</span></td>
            <td style="font-size:0.85rem; max-width:300px; line-height: 1.5; padding: 12px 8px;">${esc(log.notes) || '-'}</td>
            <td>
                <div style="display: flex; gap: 8px;">
                    <button class="btn-delete" style="background: #6366f1;" onclick="tlEditTimeLog('${log.id}')">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-delete" onclick="tlDeleteLog('${log.id}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });

    // Update Show More button visibility
    const showMoreBtn = document.getElementById('btn-show-more-logs');
    if (showMoreBtn) {
        showMoreBtn.style.display = (limit && data.length >= limit) ? 'block' : 'none';
    }
}

window.tlShowAllLogs = function () {
    tlFetchLogs(null);
};

window.tlDeleteLog = async function (id) {
    if (!confirm('Are you sure you want to delete this log entry?')) return;
    const { error } = await window.supabaseClient
        .from('gantt_time_logs')
        .delete()
        .eq('id', id);

    if (error) {
        alert('Error deleting log: ' + error.message);
    } else {
        tlFetchLogs(window.location.pathname.includes('admin') ? tlLogsLimit : null);
    }
};

window.tlEditTimeLog = async function (id) {
    const { data, error } = await window.supabaseClient
        .from('gantt_time_logs')
        .select('*')
        .eq('id', id)
        .single();

    if (error) {
        alert('Error fetching log details: ' + error.message);
        return;
    }

    // Populate form
    document.getElementById('project-select').value = data.project_name;
    document.getElementById('log-date').value = data.log_date;
    
    // Multi-select for users (Custom Checkboxes)
    const checkboxes = document.querySelectorAll('#user-options-container input[type="checkbox"]');
    if (data.user_name) {
        const names = data.user_name.split(',').map(n => n.trim());
        checkboxes.forEach(cb => {
            cb.checked = names.includes(cb.value);
        });
    } else {
        checkboxes.forEach(cb => cb.checked = false);
    }
    tlUpdateSelectedText();

    document.getElementById('log-hours').value = data.hours;
    document.getElementById('billing-type').value = data.billing_type;
    document.getElementById('log-notes').value = data.notes;

    // Handle Task vs General
    if (data.task_id) {
        const select = document.getElementById('task-select');
        if (select) select.value = data.task_id;
    } else {
        document.getElementById('btn-general-log').click(); // Toggle to general
        setTimeout(() => {
            const manualInput = document.getElementById('manual-activity');
            if (manualInput) manualInput.value = data.activity_name;
        }, 100);
    }

    // Set editing state
    tlEditingId = id;
    document.querySelector('.btn-save-log').innerText = 'Update Time Log';

    // Show form
    const card = document.getElementById('time-log-form-card');
    card.style.display = 'block';
    card.scrollIntoView({ behavior: 'smooth' });
};

window.tlToggleTimeLogForm = function () {
    const card = document.getElementById('time-log-form-card');
    if (card.style.display === 'none') {
        card.style.display = 'block';
        card.scrollIntoView({ behavior: 'smooth' });
    } else {
        card.style.display = 'none';
    }
};

function tlShowSaveIndicator(msg = 'Log Saved!') {
    const indicator = document.getElementById('save-indicator');
    if (indicator) {
        indicator.innerText = msg;
        indicator.style.display = 'block';
        setTimeout(() => { indicator.style.display = 'none'; }, 2000);
    }
}

// --- Auto-initialization for standalone page ---
let tlIsInitialized = false;
if (!window.location.pathname.includes('admin')) {
    const runTLInit = async () => {
        if (tlIsInitialized) return;
        tlIsInitialized = true;
        if (typeof checkAuthAndRedirect === 'function') {
            await checkAuthAndRedirect('admin');
        }
        await window.initTimeLogModule();
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', runTLInit);
    } else {
        runTLInit();
    }
}
