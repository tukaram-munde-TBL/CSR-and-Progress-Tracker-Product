// select-client.js

window.initSelectClientPage = async function() {
    await window.supabaseClientReady;
    
    const isAdminRole = ['admin', 'global_admin', 'project_admin'].includes(window.currentRole);
    if (window.currentRole && !isAdminRole) {
        window.location.href = 'client.html';
        return;
    }

    renderClientGrid();

    if (window.currentRole === 'admin') {
        document.getElementById('user-management-section').style.display = 'block';
        loadUserManagement();
    }
};

let editingClientId = null;
let editingProjectId = null;

async function renderClientGrid() {
    const grid = document.getElementById('clients-grid');
    if (!grid) return;

    if (!window.supabaseClient) {
        grid.innerHTML = '<p style="color:red; text-align:center; grid-column: 1/-1;">Database connection failed.</p>';
        return;
    }

    let query = window.supabaseClient
        .from('companies')
        .select('*')
        .in('app_access', ['gantt', 'both']);

    const { data: clients, error } = await query.order('name');

    if (error) {
        grid.innerHTML = `<p style="color:red; text-align:center; grid-column: 1/-1;">Error loading clients: ${window.esc(error.message)}</p>`;
        return;
    }

    grid.innerHTML = ''; // Clear loading

    let finalClients = clients || [];

    if (window.currentRole === 'project_admin') {
        const { data: { session } } = await window.supabaseClient.auth.getSession();
        if (session) {
            const { data: profile } = await window.supabaseClient
                .from('profiles')
                .select('assigned_projects')
                .eq('id', session.user.id)
                .single();
            
            if (profile && profile.assigned_projects && profile.assigned_projects.length > 0) {
                const { data: assignedProjects } = await window.supabaseClient
                    .from('gantt_projects')
                    .select('client_id')
                    .in('id', profile.assigned_projects);
                
                if (assignedProjects) {
                    const validClientIds = assignedProjects.map(p => p.client_id);
                    finalClients = finalClients.filter(c => validClientIds.includes(c.id));
                } else {
                    finalClients = [];
                }
            } else {
                finalClients = [];
            }
        } else {
            finalClients = [];
        }
    }

    if (finalClients.length === 0 && window.currentRole === 'project_admin') {
        grid.innerHTML = '<p style="color:#64748b; text-align:center; grid-column: 1/-1;">You have not been assigned to any projects yet.</p>';
        return;
    }

    if (finalClients.length > 0) {
        finalClients.forEach(client => {
            const card = document.createElement('div');
            card.className = 'client-card';
            card.style.position = 'relative';
            
            const createLogoFallback = () => {
                const fallback = document.createElement('div');
                fallback.className = 'client-logo';
                fallback.style.display = 'flex';
                fallback.style.justifyContent = 'center';
                fallback.style.alignItems = 'center';
                fallback.style.background = '#f1f5f9';
                fallback.style.color = '#94a3b8';
                fallback.style.fontSize = '2rem';
                fallback.innerHTML = '<i class="fas fa-building"></i>';
                return fallback;
            };

            const titleEl = document.createElement('h3');
            titleEl.className = 'client-name';
            titleEl.textContent = client.name || '';

            if (client.logo_url) {
                const imgEl = document.createElement('img');
                imgEl.alt = `${client.name || ''} Logo`;
                imgEl.className = 'client-logo';
                imgEl.onerror = () => {
                    imgEl.replaceWith(createLogoFallback());
                };
                if (typeof window.resolveClientAssetUrl === 'function') {
                    window.resolveClientAssetUrl(client.logo_url).then((resolved) => {
                        imgEl.src = resolved || client.logo_url;
                    }).catch(() => {
                        imgEl.replaceWith(createLogoFallback());
                    });
                } else {
                    imgEl.src = client.logo_url;
                }
                card.appendChild(imgEl);
            } else {
                card.appendChild(createLogoFallback());
            }

            card.appendChild(titleEl);
            
            const editBtn = document.createElement('button');
            editBtn.innerHTML = '<i class="fas fa-pencil-alt"></i>';
            editBtn.style.position = 'absolute';
            editBtn.style.top = '10px';
            editBtn.style.right = '10px';
            editBtn.style.background = 'none';
            editBtn.style.border = 'none';
            editBtn.style.color = '#94a3b8';
            editBtn.style.cursor = 'pointer';
            editBtn.style.padding = '8px';
            editBtn.style.borderRadius = '50%';
            editBtn.style.transition = 'background 0.2s, color 0.2s';
            editBtn.onmouseenter = () => { editBtn.style.background = '#f1f5f9'; editBtn.style.color = 'var(--primary-blue)'; };
            editBtn.onmouseleave = () => { editBtn.style.background = 'none'; editBtn.style.color = '#94a3b8'; };
            editBtn.onclick = (e) => {
                e.stopPropagation(); // prevent card click
                openEditClientModal(client);
            };
            const deleteBtn = document.createElement('button');
            deleteBtn.innerHTML = '<i class="fas fa-trash-alt"></i>';
            deleteBtn.style.position = 'absolute';
            deleteBtn.style.top = '10px';
            deleteBtn.style.right = '45px';
            deleteBtn.style.background = 'none';
            deleteBtn.style.border = 'none';
            deleteBtn.style.color = '#ef4444';
            deleteBtn.style.cursor = 'pointer';
            deleteBtn.style.padding = '8px';
            deleteBtn.style.borderRadius = '50%';
            deleteBtn.style.transition = 'background 0.2s, color 0.2s';
            deleteBtn.title = 'Delete Client';
            deleteBtn.onmouseenter = () => { deleteBtn.style.background = '#fee2e2'; deleteBtn.style.color = '#dc2626'; };
            deleteBtn.onmouseleave = () => { deleteBtn.style.background = 'none'; deleteBtn.style.color = '#ef4444'; };
            deleteBtn.onclick = async (e) => {
                e.stopPropagation(); // prevent card click
                const confirmName = prompt(`⚠️ WARNING: Deleting ${client.name} will permanently delete ALL their tasks, expenses, and time logs. Type "${client.name}" to confirm:`);
                if (confirmName === client.name) {
                    await deleteClient(client.id);
                } else if (confirmName !== null) {
                    alert('Client name did not match. Deletion cancelled.');
                }
            };
            if (window.currentRole === 'admin') {
                card.appendChild(deleteBtn);
                card.appendChild(editBtn);
            }

            card.onclick = () => selectClientAndRedirect(client.id);
            grid.appendChild(card);
        });
    }

    // Add "New Client" card only for super admin
    if (window.currentRole === 'admin') {
        const addCard = document.createElement('div');
        addCard.className = 'client-card add-new';
        addCard.innerHTML = `
            <i class="fas fa-plus-circle"></i>
            <h3 class="client-name">Add New Client</h3>
        `;
        addCard.onclick = () => {
            editingClientId = null;
            editingProjectId = null;
            document.getElementById('new-client-name').value = '';
            document.getElementById('new-client-project').value = '';
            document.getElementById('new-client-project').parentElement.style.display = 'block'; // Ensure it's visible for new client
            document.getElementById('new-client-intent').value = '';
            document.getElementById('new-client-intent-title').value = '';
            document.getElementById('client-show-intent').checked = true;
            document.getElementById('new-client-outcomes').value = '';
            document.getElementById('new-client-outcomes-title').value = '';
            document.getElementById('client-show-outcomes').checked = true;
            document.getElementById('client-show-map').checked = true;
            document.getElementById('client-show-evolution').checked = true;
            document.getElementById('client-show-scope-flow').checked = true;
            document.getElementById('client-show-expense').checked = true;
            document.getElementById('client-show-time').checked = true;
            document.getElementById('client-show-mom').checked = true;
            document.getElementById('new-client-start-date').value = '';
            document.getElementById('new-client-end-date').value = '';
            document.getElementById('new-client-map-subtitle').value = '';
            currentGanttColumns = JSON.parse(JSON.stringify(DEFAULT_GANTT_COLUMNS));
            renderGanttColumnsUI();
            
            document.getElementById('new-client-logo').value = '';
            document.getElementById('new-client-bg-images').value = '';
            document.getElementById('current-logo-container').style.display = 'none';
            document.getElementById('current-bg-images-container').style.display = 'none';
            document.getElementById('new-bg-thumbnails').innerHTML = '';
            document.querySelector('#add-client-modal-title').innerHTML = '<i class="fas fa-building" style="margin-right: 10px;"></i> Add New Client';
            document.getElementById('btn-save-client').innerText = 'Create Client';
            document.getElementById('add-client-modal').style.display = 'flex';
        };
        grid.appendChild(addCard);
    }
}

window.deleteExistingBgImage = async function(imageId, btnElement) {
    if (!window.supabaseClient) return;
    if (!confirm('Are you sure you want to delete this background image?')) return;
    
    btnElement.disabled = true;
    const { error } = await window.supabaseClient
        .from('gantt_client_bg_images')
        .delete()
        .eq('id', imageId);
        
    if (error) {
        alert('Failed to delete background image: ' + error.message);
        btnElement.disabled = false;
    } else {
        const container = btnElement.parentElement;
        container.remove();
        const thumbsDiv = document.getElementById('existing-bg-thumbnails');
        if (thumbsDiv && thumbsDiv.children.length === 0) {
            document.getElementById('current-bg-images-container').style.display = 'none';
        }
    }
};

async function openEditClientModal(client) {
    editingClientId = client.id;
    document.getElementById('new-client-name').value = client.name;
    document.getElementById('new-client-intent').value = client.project_intent || '';
    document.getElementById('new-client-intent-title').value = client.project_intent_title || '';
    document.getElementById('client-show-intent').checked = client.show_intent !== false;
    document.getElementById('new-client-outcomes').value = client.expected_outcomes || '';
    document.getElementById('new-client-outcomes-title').value = client.expected_outcomes_title || '';
    document.getElementById('client-show-outcomes').checked = client.show_outcomes !== false;
    document.getElementById('client-show-map').checked = client.show_map !== false;
    document.getElementById('client-show-evolution').checked = client.show_evolution !== false;
    document.getElementById('client-show-scope-flow').checked = client.show_scope_flow !== false;
    document.getElementById('client-show-expense').checked = client.show_expense_tracker !== false;
    document.getElementById('client-show-time').checked = client.show_time_log !== false;
    document.getElementById('client-show-mom').checked = client.show_mom !== false;
    document.getElementById('new-client-start-date').value = client.project_start_date || '';
    document.getElementById('new-client-end-date').value = client.project_end_date || '';
    document.getElementById('new-client-map-subtitle').value = client.map_subtitle || '';
    
    // Parse Gantt columns or use default
    if (client.gantt_columns) {
        currentGanttColumns = JSON.parse(JSON.stringify(client.gantt_columns));
    } else {
        currentGanttColumns = JSON.parse(JSON.stringify(DEFAULT_GANTT_COLUMNS));
    }
    renderGanttColumnsUI();
    
    document.getElementById('new-client-logo').value = ''; // can't pre-fill file input
    document.getElementById('new-client-bg-images').value = '';
    document.getElementById('new-bg-thumbnails').innerHTML = '';
    
    if (client.logo_url) {
        const previewEl = document.getElementById('current-logo-preview');
        document.getElementById('current-logo-container').style.display = 'block';
        if (typeof window.resolveClientAssetUrl === 'function') {
            window.resolveClientAssetUrl(client.logo_url).then((resolved) => {
                previewEl.src = resolved || client.logo_url;
            });
        } else {
            previewEl.src = client.logo_url;
        }
    } else {
        document.getElementById('current-logo-container').style.display = 'none';
    }

    // Fetch existing backgrounds
    const thumbsDiv = document.getElementById('existing-bg-thumbnails');
    thumbsDiv.innerHTML = '';
    
    const { data: bgImages } = await window.supabaseClient
        .from('gantt_client_bg_images')
        .select('*')
        .eq('client_id', client.id)
        .order('created_at', { ascending: true });
        
    if (bgImages && bgImages.length > 0) {
        document.getElementById('current-bg-images-container').style.display = 'block';
        bgImages.forEach(imgRecord => {
            const container = document.createElement('div');
            container.style.position = 'relative';
            container.style.width = '60px';
            container.style.height = '60px';
            container.innerHTML = `
                <img src="${window.esc(imgRecord.image_url)}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 4px; border: 1px solid #cbd5e1;">
                <button type="button" onclick="deleteExistingBgImage('${window.esc(imgRecord.id)}', this)" style="position: absolute; top: -5px; right: -5px; background: #ef4444; color: #fff; border: none; border-radius: 50%; width: 18px; height: 18px; display: flex; align-items: center; justify-content: center; font-size: 0.7rem; cursor: pointer; padding: 0;">
                    <i class="fas fa-times"></i>
                </button>
            `;
            thumbsDiv.appendChild(container);
        });
    } else {
        document.getElementById('current-bg-images-container').style.display = 'none';
    }

    document.getElementById('new-client-project').value = 'Loading...';
    document.getElementById('new-client-project').parentElement.style.display = 'block'; 
    
    const { data: project } = await window.supabaseClient
        .from('gantt_projects')
        .select('id, name')
        .eq('client_id', client.id)
        .order('created_at', { ascending: true })
        .limit(1)
        .single();
        
    editingProjectId = project ? project.id : null;
    document.getElementById('new-client-project').value = project ? project.name : '';

    document.querySelector('#add-client-modal-title').innerHTML = '<i class="fas fa-building" style="margin-right: 10px;"></i> Edit Client';
    document.getElementById('btn-save-client').innerText = 'Update Client';
    document.getElementById('add-client-modal').style.display = 'flex';
}

function selectClientAndRedirect(clientId) {
    // Clear cached bg images so the new client's images are fetched fresh (no old-client flash)
    localStorage.removeItem('selectedClientBgImages');
    if (typeof window.setClient === 'function') {
        window.setClient(clientId);
    } else {
        localStorage.setItem('selectedClientId', clientId);
    }
    window.location.href = 'admin.html';
}

// Set up file change preview listener
document.addEventListener('DOMContentLoaded', () => {
    const bgInput = document.getElementById('new-client-bg-images');
    if (bgInput) {
        bgInput.addEventListener('change', function() {
            const previewDiv = document.getElementById('new-bg-thumbnails');
            if (previewDiv) {
                previewDiv.innerHTML = '';
                const files = Array.from(this.files);
                
                if (files.length > 0) {
                    const countSpan = document.createElement('div');
                    countSpan.style.width = '100%';
                    countSpan.style.fontSize = '0.8rem';
                    countSpan.style.color = 'var(--primary-blue)';
                    countSpan.style.fontWeight = '700';
                    countSpan.style.marginBottom = '5px';
                    countSpan.innerText = `Selected ${files.length} images for background:`;
                    previewDiv.appendChild(countSpan);
                }
                
                files.forEach(file => {
                    const reader = new FileReader();
                    reader.onload = function(e) {
                        const container = document.createElement('div');
                        container.style.position = 'relative';
                        container.style.width = '60px';
                        container.style.height = '60px';
                        container.innerHTML = `
                            <img src="${e.target.result}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 4px; border: 1px solid #cbd5e1;">
                        `;
                        previewDiv.appendChild(container);
                    };
                    reader.readAsDataURL(file);
                });
            }
        });
    }
});

window.submitNewClient = async function() {
    const nameInput = document.getElementById('new-client-name').value.trim();
    const projInput = document.getElementById('new-client-project').value.trim();
    const intentInput = document.getElementById('new-client-intent').value.trim();
    const intentTitleInput = document.getElementById('new-client-intent-title').value.trim();
    const outcomesInput = document.getElementById('new-client-outcomes').value.trim();
    const outcomesTitleInput = document.getElementById('new-client-outcomes-title').value.trim();
    const startDateInput = document.getElementById('new-client-start-date').value;
    const endDateInput = document.getElementById('new-client-end-date').value;
    const mapSubtitleInput = document.getElementById('new-client-map-subtitle').value.trim();
    const logoFile = document.getElementById('new-client-logo').files[0];
    const bgFiles = document.getElementById('new-client-bg-images').files;
    const errorMsg = document.getElementById('add-client-error');
    const btn = document.getElementById('btn-save-client');

    errorMsg.style.display = 'none';

    if (!nameInput) {
        showError('Client Name is required.');
        return;
    }
    if (!projInput) {
        showError('Default Project Name is required.');
        return;
    }

    btn.innerText = 'Saving...';
    btn.disabled = true;

    try {
        let logoUrl = null;

        // 1. Upload Logo if provided
        if (logoFile) {
            btn.innerText = 'Uploading Logo...';
            const fileExt = logoFile.name.split('.').pop();
            const fileName = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}.${fileExt}`;
            const filePath = `logos/${fileName}`;

            const { data: uploadData, error: uploadError } = await window.supabaseClient.storage
                .from('public-assets')
                .upload(filePath, logoFile);

            if (uploadError) {
                throw new Error(`Logo upload failed: ${uploadError.message}.`);
            }

            const { data: { publicUrl } } = window.supabaseClient.storage
                .from('public-assets')
                .getPublicUrl(filePath);
                
            logoUrl = publicUrl;
        }

        btn.innerText = 'Saving Client...';

        const updateData = { 
            name: nameInput,
            project_intent: intentInput,
            project_intent_title: intentTitleInput || null,
            show_intent: document.getElementById('client-show-intent').checked,
            expected_outcomes: outcomesInput,
            expected_outcomes_title: outcomesTitleInput || null,
            show_outcomes: document.getElementById('client-show-outcomes').checked,
            show_map: document.getElementById('client-show-map').checked,
            show_evolution: document.getElementById('client-show-evolution').checked,
            show_scope_flow: document.getElementById('client-show-scope-flow').checked,
            show_expense_tracker: document.getElementById('client-show-expense').checked,
            show_time_log: document.getElementById('client-show-time').checked,
            show_mom: document.getElementById('client-show-mom').checked,
            gantt_columns: currentGanttColumns,
            project_start_date: document.getElementById('new-client-start-date').value || null,
            project_end_date: document.getElementById('new-client-end-date').value || null,
            map_subtitle: mapSubtitleInput || null,
            app_access: 'gantt',
            has_gantt_access: true
        };
        if (logoUrl) updateData.logo_url = logoUrl;

        let clientData;

        if (editingClientId) {
            // Update existing client
            const { data, error } = await window.supabaseClient
                .from('companies')
                .update(updateData)
                .eq('id', editingClientId)
                .select()
                .single();
            if (error) throw new Error(error.message);
            clientData = data;

            // Update project if needed
            if (projInput) {
                if (editingProjectId) {
                    const { error: projError } = await window.supabaseClient
                        .from('gantt_projects')
                        .update({ name: projInput })
                        .eq('id', editingProjectId);
                    if (projError) console.error('Project update error:', projError);
                } else {
                    const { error: projError } = await window.supabaseClient
                        .from('gantt_projects')
                        .insert([{ name: projInput, client_id: editingClientId }]);
                    if (projError) console.error('Project creation error:', projError);
                }
            }
        } else {
            // Insert new Client
            const { data, error } = await window.supabaseClient
                .from('companies')
                .insert([updateData])
                .select()
                .single();
            if (error) throw new Error(error.message);
            clientData = data;

            btn.innerText = 'Creating Project...';

            // Create default project
            const { error: projError } = await window.supabaseClient
                .from('gantt_projects')
                .insert([{ 
                    name: projInput, 
                    client_id: clientData.id 
                }]);
                
            if (projError) console.error('Project creation error (non-fatal):', projError);
        }

        // 2. Upload Background collage images if provided
        if (bgFiles && bgFiles.length > 0) {
            const targetClientId = editingClientId || clientData.id;
            
            for (let i = 0; i < bgFiles.length; i++) {
                const bgFile = bgFiles[i];
                btn.innerText = `Uploading Bg Image ${i + 1}/${bgFiles.length}...`;
                
                const fileExt = bgFile.name.split('.').pop();
                const fileName = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}.${fileExt}`;
                const filePath = `bg-images/${targetClientId}/${fileName}`;

                const { data: uploadData, error: uploadError } = await window.supabaseClient.storage
                    .from('public-assets')
                    .upload(filePath, bgFile);

                if (uploadError) {
                    console.error('Background upload failed (non-fatal):', uploadError.message);
                    continue;
                }

                const { data: { publicUrl } } = window.supabaseClient.storage
                    .from('public-assets')
                    .getPublicUrl(filePath);

                // Insert into gantt_client_bg_images
                const { error: insertError } = await window.supabaseClient
                    .from('gantt_client_bg_images')
                    .insert([{
                        client_id: targetClientId,
                        image_url: publicUrl
                    }]);

                if (insertError) {
                    console.error('DB save for background failed (non-fatal):', insertError.message);
                }
            }
        }

        // Success! Reset form and reload grid
        document.getElementById('add-client-modal').style.display = 'none';
        
        btn.innerText = editingClientId ? 'Update Client' : 'Create Client';
        btn.disabled = false;
        
        renderClientGrid();

    } catch (err) {
        showError(err.message);
        btn.innerText = editingClientId ? 'Update Client' : 'Create Client';
        btn.disabled = false;
    }
};

function showError(msg) {
    const errorMsg = document.getElementById('add-client-error');
    errorMsg.innerText = msg;
    errorMsg.style.display = 'block';
}

async function deleteClient(clientId) {
    if (!window.supabaseClient) return;

    try {
        // Delete all dependent records first
        await window.supabaseClient.from('gantt_time_logs').delete().eq('client_id', clientId);
        await window.supabaseClient.from('gantt_expenses').delete().eq('client_id', clientId);
        await window.supabaseClient.from('gantt_tasks').delete().eq('client_id', clientId);
        await window.supabaseClient.from('gantt_projects').delete().eq('client_id', clientId);
        
        // Unlink any profiles (Admins or Clients) attached to this client so we don't hit foreign key errors
        await window.supabaseClient.from('profiles').update({ client_id: null }).eq('client_id', clientId);
        
        // Finally, delete the client
        const { error } = await window.supabaseClient.from('companies').delete().eq('id', clientId);

        if (error) {
            alert('Failed to delete client: ' + error.message);
        } else {
            if (window.currentClientId === clientId) {
                localStorage.removeItem('selectedClientId');
                window.currentClientId = null;
            }
            renderClientGrid(); // refresh grid
        }
    } catch (err) {
        alert('An unexpected error occurred: ' + err.message);
    }
}

// --- USER MANAGEMENT LOGIC ---

// Initialization moved to initSelectClientPage() at the top

let umUsers = [];
let umProjects = [];

async function loadUserManagement() {
    const tbody = document.getElementById('um-table-body');
    if (!tbody || !window.supabaseClient) return;

    // Load Gantt projects & Gantt-enabled companies for filtering
    const [{ data: projectsData }, { data: ganttCompaniesData }] = await Promise.all([
        window.supabaseClient.from('gantt_projects').select('id, name, client_id, companies(name)'),
        window.supabaseClient.from('companies').select('id').or('app_access.in.(gantt,both),has_gantt_access.eq.true')
    ]);
    umProjects = projectsData || [];
    const ganttClientIds = new Set((ganttCompaniesData || []).map(c => c.id));

    // Load users
    const { data: usersData, error } = await window.supabaseClient
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        tbody.innerHTML = `<tr><td colspan="4" style="color:red;">Error loading users: ${window.esc(error.message)}</td></tr>`;
        return;
    }

    // Filter to only users related to the progress tracker (Gantt)
    // Exclude CSR NGO users and pure CSR corporate users without Gantt linkage
    const ganttRoles = ['admin', 'super_admin', 'global_admin', 'project_admin', 'viewer'];
    umUsers = (usersData || []).filter(u => {
        const rawRole = (u.role || '').toLowerCase().trim();
        if (rawRole === 'ngo user') return false;
        const isGanttRole = ganttRoles.includes(rawRole);
        const hasGanttProjects = Array.isArray(u.assigned_projects) && u.assigned_projects.length > 0;
        const hasGanttClientId = Boolean(u.client_id) && ganttClientIds.has(u.client_id);
        const isClientRole = rawRole === 'client';

        // Keep user if they have a Gantt admin/viewer role, assigned Gantt projects, or a Gantt client_id
        return isGanttRole || hasGanttProjects || hasGanttClientId || isClientRole;
    });

    renderUserManagementTable();
}

function isClientLikeRole(role) {
    const normalized = (role || '').toLowerCase().trim();
    return normalized === 'client' || normalized === 'company user' || normalized === 'viewer';
}

const STANDARD_DESIGNATIONS = [
    'Chief Impact Catalyst',
    'Impact Catalyst',
    'Impact Associate'
];

function isAdminStaffRole(role) {
    return ['admin', 'global_admin', 'project_admin', 'super_admin'].includes((role || '').toLowerCase().trim());
}

function renderDesignationCell(desigTd, user) {
    if (!desigTd || !user) return;
    desigTd.innerHTML = '';

    if (!isAdminStaffRole(user.role)) {
        desigTd.innerHTML = '<span style="color:#94a3b8; font-size:0.85rem;">—</span>';
        return;
    }

    const desigSelect = document.createElement('select');
    desigSelect.className = 'um-select';
    desigSelect.style.minWidth = '175px';

    const currentDesig = (user.designation || '').trim();
    const desigOptions = ['', ...STANDARD_DESIGNATIONS];
    if (currentDesig && !STANDARD_DESIGNATIONS.includes(currentDesig)) {
        desigOptions.push(currentDesig);
    }
    desigOptions.forEach(optVal => {
        const opt = document.createElement('option');
        opt.value = optVal;
        opt.textContent = optVal || 'Not Set';
        if (optVal === currentDesig) opt.selected = true;
        desigSelect.appendChild(opt);
    });

    const desigSavedMsg = createSavedBadge();
    desigSelect.onchange = () => updateUserDesignation(user.id, desigSelect.value, desigSelect, desigSavedMsg);
    desigTd.appendChild(desigSelect);
    desigTd.appendChild(desigSavedMsg);
}

function createSavedBadge() {
    const badge = document.createElement('span');
    badge.className = 'um-saved-msg';
    badge.innerHTML = '<i class="fas fa-check"></i> Saved';
    return badge;
}

async function saveProfilePatch(userId, patch, controlElems, savedBadge, onSuccess) {
    controlElems.forEach(el => { if (el) el.disabled = true; });
    const { error } = await window.supabaseClient
        .from('profiles')
        .update(patch)
        .eq('id', userId);
    controlElems.forEach(el => { if (el) el.disabled = false; });

    if (error) {
        alert('Failed to update user: ' + error.message);
        return false;
    }

    const user = umUsers.find(u => u.id === userId);
    if (user) Object.assign(user, patch);

    if (savedBadge) {
        savedBadge.classList.add('show');
        setTimeout(() => savedBadge.classList.remove('show'), 2000);
    }
    if (onSuccess) await onSuccess(user);
    return true;
}

function renderUserManagementTable() {
    const tbody = document.getElementById('um-table-body');
    tbody.innerHTML = '';
    
    if (umUsers.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5">No users found.</td></tr>';
        return;
    }

    umUsers.forEach(user => {
        const tr = document.createElement('tr');
        
        // Editable Name + Email
        const nameTd = document.createElement('td');
        const nameRow = document.createElement('div');
        nameRow.className = 'um-name-edit-row';

        const nameInput = document.createElement('input');
        nameInput.type = 'text';
        nameInput.className = 'um-name-input';
        nameInput.value = user.full_name || '';
        nameInput.placeholder = 'Enter full name...';

        const nameSaveBtn = document.createElement('button');
        nameSaveBtn.type = 'button';
        nameSaveBtn.className = 'um-save-btn um-name-save-btn';
        nameSaveBtn.textContent = 'Save';

        const nameSavedMsg = createSavedBadge();
        const triggerNameSave = () => updateUserFullName(user.id, nameInput, nameSaveBtn, nameSavedMsg);
        nameSaveBtn.onclick = triggerNameSave;
        nameInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                triggerNameSave();
            }
        });

        nameRow.appendChild(nameInput);
        nameRow.appendChild(nameSaveBtn);
        nameRow.appendChild(nameSavedMsg);

        const emailSpan = document.createElement('span');
        emailSpan.style.cssText = 'color:#64748b; font-size:0.8rem; display:block;';
        emailSpan.textContent = user.email || '';

        nameTd.appendChild(nameRow);
        nameTd.appendChild(emailSpan);

        // Designation Select (Admins only)
        const desigTd = document.createElement('td');
        desigTd.id = `desig-cell-${user.id}`;
        renderDesignationCell(desigTd, user);
        
        // Role Select
        const roleTd = document.createElement('td');
        const roleSelect = document.createElement('select');
        roleSelect.className = 'um-select';
        roleSelect.innerHTML = `
            <option value="Company User" ${user.role === 'Company User' || user.role === 'client' ? 'selected' : ''}>Client (Company User)</option>
            <option value="Viewer" ${user.role === 'Viewer' || user.role === 'viewer' ? 'selected' : ''}>Viewer (Read-Only)</option>
            <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Super Admin</option>
            <option value="global_admin" ${user.role === 'global_admin' ? 'selected' : ''}>Global Admin</option>
            <option value="project_admin" ${user.role === 'project_admin' ? 'selected' : ''}>Project Admin</option>
        `;
        const saveMsg = createSavedBadge();
        roleSelect.onchange = () => updateUserRole(user.id, roleSelect.value, roleSelect, saveMsg);
        roleTd.appendChild(roleSelect);
        roleTd.appendChild(saveMsg);

        // Assigned Projects
        const projTd = document.createElement('td');
        let projText = '<span style="color:#94a3b8; font-size:0.85rem;">None</span>';
        if (user.assigned_projects && user.assigned_projects.length > 0) {
            const names = user.assigned_projects.map(pid => {
                const p = umProjects.find(up => up.id === pid);
                return p ? p.name : 'Unknown';
            });
            projText = names.map(n => `<span style="background:#e0e7ff; color:#4338ca; padding:2px 8px; border-radius:12px; font-size:0.75rem; font-weight:700; display:inline-block; margin:2px;">${window.esc(n)}</span>`).join('');
        }
        projTd.innerHTML = projText;

        // Actions
        const actionTd = document.createElement('td');
        const assignBtn = document.createElement('button');
        assignBtn.id = `assign-btn-${user.id}`;
        assignBtn.className = 'btn-primary-gantt';
        assignBtn.style.padding = '6px 12px';
        assignBtn.style.fontSize = '0.75rem';
        assignBtn.innerHTML = '<i class="fas fa-list-check"></i> Assign Projects';
        
        const isEligible = user.role === 'project_admin' || isClientLikeRole(user.role);
        if (!isEligible) {
            assignBtn.style.background = '#cbd5e1';
            assignBtn.style.color = '#64748b';
            assignBtn.style.cursor = 'not-allowed';
            assignBtn.title = 'Change role to Project Admin or Client first to assign projects';
            assignBtn.disabled = true;
        } else {
            assignBtn.onclick = () => openAssignProjectsModal(user);
        }

        actionTd.appendChild(assignBtn);

        tr.appendChild(nameTd);
        tr.appendChild(desigTd);
        tr.appendChild(roleTd);
        tr.appendChild(projTd);
        tr.appendChild(actionTd);
        tbody.appendChild(tr);
    });
}

async function updateUserFullName(userId, inputElem, saveBtn, savedMsg) {
    const newName = inputElem.value.trim();
    await saveProfilePatch(
        userId,
        { full_name: newName || null },
        [inputElem, saveBtn],
        savedMsg,
        async (updatedUser) => {
            const { data: { session } } = await window.supabaseClient.auth.getSession();
            if (session?.user?.id === userId) {
                const emailEl = document.getElementById('user-email');
                if (emailEl) {
                    emailEl.innerText = newName || updatedUser?.email || session.user.email || '';
                }
            }
        }
    );
}

async function updateUserDesignation(userId, newDesignation, selectElem, savedMsg) {
    await saveProfilePatch(
        userId,
        { designation: newDesignation || null },
        [selectElem],
        savedMsg
    );
}

async function updateUserRole(userId, newRole, selectElem, savedMsg) {
    const patch = isAdminStaffRole(newRole) ? { role: newRole } : { role: newRole, designation: null };
    await saveProfilePatch(
        userId,
        patch,
        [selectElem],
        savedMsg || selectElem.nextElementSibling,
        (user) => {
            const desigTd = document.getElementById(`desig-cell-${userId}`);
            if (desigTd && user) {
                renderDesignationCell(desigTd, user);
            }

            // Dynamically update button state
            const assignBtn = document.getElementById(`assign-btn-${userId}`);
            const isEligible = newRole === 'project_admin' || isClientLikeRole(newRole);
            if (assignBtn && user) {
                if (isEligible) {
                    assignBtn.style.background = ''; // Reverts to class default
                    assignBtn.style.color = '';
                    assignBtn.style.cursor = 'pointer';
                    assignBtn.title = '';
                    assignBtn.disabled = false;
                    assignBtn.onclick = () => openAssignProjectsModal(user);
                } else {
                    assignBtn.style.background = '#cbd5e1';
                    assignBtn.style.color = '#64748b';
                    assignBtn.style.cursor = 'not-allowed';
                    assignBtn.title = 'Change role to Project Admin or Client first to assign projects';
                    assignBtn.disabled = true;
                    assignBtn.onclick = null;
                }
            }
        }
    );
}

let assigningUserId = null;

function openAssignProjectsModal(user) {
    assigningUserId = user.id;
    document.getElementById('assign-user-name').innerText = user.full_name || user.email;
    
    const listDiv = document.getElementById('projects-checkbox-list');
    listDiv.innerHTML = '';
    
    if (umProjects.length === 0) {
        listDiv.innerHTML = '<p style="color:#64748b; font-style:italic;">No projects available in the system.</p>';
    } else {
        const userProjects = user.assigned_projects || [];
        const isClientRole = isClientLikeRole(user.role);
        const inputType = isClientRole ? 'radio' : 'checkbox';
        const nameAttr = isClientRole ? `name="proj-radio-${user.id}"` : '';
        
        umProjects.forEach(proj => {
            const clientName = (proj.companies && proj.companies.name) || (proj.clients && proj.clients.name) || 'Unknown Client';
            const label = document.createElement('label');
            label.style.display = 'flex';
            label.style.alignItems = 'center';
            label.style.gap = '8px';
            label.style.cursor = 'pointer';
            
            const isChecked = userProjects.includes(proj.id) ? 'checked' : '';
            
            label.innerHTML = `
                <input type="${inputType}" ${nameAttr} value="${proj.id}" class="proj-checkbox" ${isChecked} style="width: 18px; height: 18px; margin: 0; padding: 0; flex: none; cursor: pointer; accent-color: var(--primary-blue);">
                <span style="font-weight:600; color:#334155;">${window.esc(proj.name)}</span>
                <span style="font-size:0.75rem; color:#94a3b8; background:#f1f5f9; padding:2px 6px; border-radius:4px;">${window.esc(clientName)}</span>
            `;
            listDiv.appendChild(label);
        });
    }
    
    document.getElementById('assign-projects-modal').style.display = 'flex';
}

window.saveProjectAssignments = async function() {
    if (!assigningUserId) return;
    
    const btn = document.getElementById('btn-save-projects');
    btn.innerText = 'Saving...';
    btn.disabled = true;
    
    const checkboxes = document.querySelectorAll('.proj-checkbox');
    const selectedProjectIds = Array.from(checkboxes).filter(cb => cb.checked).map(cb => cb.value);
    
    const user = umUsers.find(u => u.id === assigningUserId);
    let updatePayload = { assigned_projects: selectedProjectIds };
    
    // If user is a Client/Viewer, their profile client_id must match the assigned project's client_id
    if (user && isClientLikeRole(user.role)) {
        if (selectedProjectIds.length > 0) {
            const selectedProj = umProjects.find(p => p.id === selectedProjectIds[0]);
            if (selectedProj && selectedProj.client_id) {
                updatePayload.client_id = selectedProj.client_id;
            }
        } else {
            updatePayload.client_id = null;
        }
    }
    
    const { error } = await window.supabaseClient
        .from('profiles')
        .update(updatePayload)
        .eq('id', assigningUserId);
        
    btn.innerText = 'Save Assignments';
    btn.disabled = false;
    
    if (error) {
        alert('Failed to save assignments: ' + error.message);
    } else {
        if (user) {
            user.assigned_projects = selectedProjectIds;
            if (updatePayload.client_id !== undefined) {
                user.client_id = updatePayload.client_id;
            }
        }
        
        document.getElementById('assign-projects-modal').style.display = 'none';
        renderUserManagementTable(); // Refresh table
    }
};

// --- GANTT COLUMNS UI LOGIC ---

let currentGanttColumns = null;

const DEFAULT_GANTT_COLUMNS = {
    order: ['sub_phase', 'name', 'description', 'owner', 'participants', 'output', 'start_date', 'end_date', 'duration', 'status', 'link'],
    standard: {
        sub_phase: true,
        description: true,
        owner: true,
        participants: true,
        output: true,
        start_date: true,
        end_date: true,
        duration: true,
        link: true
    },
    custom: []
};

let draggedIndex = null;

window.handleDragStart = function(e, index) {
    draggedIndex = index;
    e.dataTransfer.effectAllowed = 'move';
};

window.handleDragOver = function(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
};

window.handleDrop = function(e, targetIndex) {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === targetIndex) return;
    
    const item = currentGanttColumns.order.splice(draggedIndex, 1)[0];
    currentGanttColumns.order.splice(targetIndex, 0, item);
    
    draggedIndex = null;
    window.renderGanttColumnsUI();
};

window.renderGanttColumnsUI = function() {
    const container = document.getElementById('gantt-columns-container');
    if (!container) return;
    container.innerHTML = '';
    if (!currentGanttColumns) {
        currentGanttColumns = JSON.parse(JSON.stringify(DEFAULT_GANTT_COLUMNS));
    }
    
    // Backward compatibility for existing clients missing 'order' array
    if (!currentGanttColumns.order) {
        currentGanttColumns.order = ['sub_phase', 'name', 'description', 'owner', 'participants', 'output', 'start_date', 'end_date', 'duration'];
        if (currentGanttColumns.custom) {
            currentGanttColumns.custom.forEach(c => currentGanttColumns.order.push(c.id));
        }
        currentGanttColumns.order.push('status', 'link');
    }
    
    const standardLabels = {
        sub_phase: 'Sub-phase',
        name: 'Task Name (Fixed)',
        description: 'Description',
        owner: 'Owner',
        participants: 'Participants',
        output: 'Output',
        start_date: 'Start Date',
        end_date: 'End Date',
        duration: 'Days',
        status: 'Status (Fixed)',
        link: 'Link/Comments'
    };
    
    currentGanttColumns.order.forEach((key, index) => {
        if (standardLabels[key]) {
            const isFixed = key === 'name' || key === 'status';
            const isChecked = isFixed ? true : (currentGanttColumns.standard[key] !== false);
            container.innerHTML += `
                <label draggable="true" ondragstart="window.handleDragStart(event, ${index})" ondragover="window.handleDragOver(event)" ondrop="window.handleDrop(event, ${index})" style="display: flex; align-items: center; gap: 10px; font-size: 0.9rem; color: #334155; background: #fff; padding: 10px 15px; border: 1px solid #cbd5e1; border-radius: 6px; cursor: grab;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='#fff'">
                    <i class="fas fa-grip-vertical" style="color:#cbd5e1; cursor:grab; margin-right: 5px;"></i>
                    <input type="checkbox" id="gantt-col-${key}" ${isChecked ? 'checked' : ''} ${isFixed ? 'disabled' : ''} onchange="updateGanttColState('standard', '${key}', this.checked)" style="width: 16px; height: 16px; accent-color: var(--primary-blue); cursor: pointer;"> 
                    <span style="flex: 1;">${standardLabels[key]}</span>
                </label>
            `;
        } else {
            const customCol = currentGanttColumns.custom.find(c => c.id === key);
            if (customCol) {
                container.innerHTML += `
                    <div draggable="true" ondragstart="window.handleDragStart(event, ${index})" ondragover="window.handleDragOver(event)" ondrop="window.handleDrop(event, ${index})" style="display: flex; align-items: center; gap: 10px; font-size: 0.9rem; color: #334155; background: #e0e7ff; padding: 10px 15px; border: 1px solid #c7d2fe; border-radius: 6px; cursor: grab;" onmouseover="this.style.background='#c7d2fe'" onmouseout="this.style.background='#e0e7ff'">
                        <i class="fas fa-grip-vertical" style="color:#a5b4fc; cursor:grab; margin-right: 5px;"></i>
                        <span style="font-weight: 600; color: #4338ca; flex: 1;">${window.esc(customCol.name)}</span>
                        <button type="button" onclick="window.removeCustomColumn('${key}')" style="background: none; border: none; color: #ef4444; cursor: pointer; padding: 0 4px; font-size: 1rem;"><i class="fas fa-times"></i></button>
                    </div>
                `;
            }
        }
    });
};

window.updateGanttColState = function(type, key, isChecked) {
    if (type === 'standard') {
        currentGanttColumns.standard[key] = isChecked;
    }
};

window.addCustomColumn = function() {
    const input = document.getElementById('new-custom-column-name');
    const name = input.value.trim();
    if (!name) return;
    
    if (!currentGanttColumns.custom) {
        currentGanttColumns.custom = [];
    }
    
    const id = 'custom_' + Date.now();
    currentGanttColumns.custom.push({ id, name });
    if (!currentGanttColumns.order) {
        currentGanttColumns.order = ['sub_phase', 'name', 'description', 'owner', 'participants', 'output', 'start_date', 'end_date', 'duration', 'status', 'link'];
    }
    const statusIndex = currentGanttColumns.order.indexOf('status');
    if (statusIndex !== -1) {
        currentGanttColumns.order.splice(statusIndex, 0, id);
    } else {
        currentGanttColumns.order.push(id);
    }
    
    input.value = '';
    window.renderGanttColumnsUI();
};

window.removeCustomColumn = function(colId) {
    if (!confirm("Remove this custom column? Any data in tasks for this column will be hidden.")) return;
    
    currentGanttColumns.custom = currentGanttColumns.custom.filter(c => c.id !== colId);
    if (currentGanttColumns.order) {
        currentGanttColumns.order = currentGanttColumns.order.filter(key => key !== colId);
    }
    window.renderGanttColumnsUI();
};
