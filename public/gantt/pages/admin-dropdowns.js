// --- Manage DB Dropdowns Logic ---
window.openDropdownsModal = function() {
    if (!window.currentClientId) {
        alert('Please select a client first.');
        return;
    }
    document.getElementById('manage-dropdowns-modal').style.display = 'flex';
    window.loadDropdownOptions();
};

window.loadDropdownOptions = async function() {
    const category = document.getElementById('db-category-select').value;
    const typeSelect = document.getElementById('new-dropdown-option-type');
    if (typeSelect) {
        if (category === 'Internal Owner') {
            typeSelect.style.display = 'inline-block';
        } else {
            typeSelect.style.display = 'none';
        }
    }
    const thead = document.querySelector('#manage-dropdowns-modal thead tr');
    if (thead) {
        if (category === 'Internal Owner') {
            thead.innerHTML = `
                <th style="padding: 12px; text-align: left; color: #475569;">Current Options</th>
                <th style="padding: 12px; text-align: center; color: #475569; width: 100px;">Role</th>
                <th style="padding: 12px; text-align: right; color: #475569; width: 100px;">Action</th>
            `;
        } else {
            thead.innerHTML = `
                <th style="padding: 12px; text-align: left; color: #475569;">Current Options</th>
                <th style="padding: 12px; text-align: right; color: #475569; width: 100px;">Action</th>
            `;
        }
    }

    const tbody = document.getElementById('db-options-list');
    tbody.innerHTML = `<tr><td colspan="${category === 'Internal Owner' ? 3 : 2}" style="text-align:center;color:#64748b;padding: 15px;">Loading...</td></tr>`;

    const { data, error } = await window.supabaseClient
        .from('gantt_mom_dropdown_options')
        .select('*')
        .eq('client_id', window.currentClientId)
        .eq('category', category)
        .order('option_value', { ascending: true });

    if (error) {
        console.error('Error fetching dropdowns:', error);
        const errMsg = error.message || JSON.stringify(error);
        tbody.innerHTML = `<tr><td colspan="${category === 'Internal Owner' ? 3 : 2}" style="text-align:center;color:#ef4444;padding: 15px;">Error loading options: ${window.esc(errMsg)}</td></tr>`;
        return;
    }

    if (!data || data.length === 0) {
        tbody.innerHTML = `<tr><td colspan="${category === 'Internal Owner' ? 3 : 2}" style="text-align:center;color:#64748b;padding: 15px;">No options found. Add one above.</td></tr>`;
        return;
    }

    if (category === 'Subproject' && window.pieceOfPieOrder) {
        data.sort((a, b) => {
            let indexA = window.pieceOfPieOrder.indexOf(a.option_value);
            let indexB = window.pieceOfPieOrder.indexOf(b.option_value);
            if (indexA === -1) indexA = 999;
            if (indexB === -1) indexB = 999;
            if (indexA !== indexB) return indexA - indexB;
            return a.option_value.localeCompare(b.option_value);
        });
    }

    let html = '';
    data.forEach(item => {
        const escFn = window.esc || ((s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'));
        const safeId = escFn(item.id);
        const safeCategory = escFn(item.category);
        const displayValue = escFn(item.option_value);
        
        let typeColumn = '';
        let editTypeSelect = '';
        
        if (item.category === 'Internal Owner') {
            typeColumn = `<td style="padding: 12px; border-bottom: 1px solid #f1f5f9; text-align: center;">
                <span id="display-type-${safeId}" style="font-size: 0.85rem; padding: 4px 8px; border-radius: 4px; background: ${item.option_type === 'admin' ? '#fee2e2' : '#e0e7ff'}; color: ${item.option_type === 'admin' ? '#ef4444' : '#4f46e5'}; font-weight: 600;">
                    ${item.option_type === 'admin' ? 'Admin' : 'Client'}
                </span>
                <select id="edit-type-${safeId}" style="display:none; padding: 6px; border: 1px solid #cbd5e1; border-radius: 4px; width: 100%;">
                    <option value="admin" ${item.option_type === 'admin' ? 'selected' : ''}>Admin</option>
                    <option value="client" ${item.option_type === 'client' ? 'selected' : ''}>Client</option>
                </select>
            </td>`;
        }

        const isUserClient = ['client', 'Company User', 'Viewer', 'viewer'].includes(window.currentRole);
        const isAdminType = item.option_type === 'admin';
        const canEdit = !(isUserClient && isAdminType);

        let actionHtml = '';
        if (canEdit) {
            actionHtml = `
                <button id="btn-edit-${safeId}" onclick="window.startEditDropdown('${safeId}')" style="background:none; border:none; color:#3b82f6; cursor:pointer; margin-right: 12px;" title="Edit">
                    <i class="fas fa-edit"></i>
                </button>
                <button id="btn-save-${safeId}" onclick="window.saveEditDropdown('${safeId}', '${safeCategory}')" style="display:none; background:none; border:none; color:#10b981; cursor:pointer; margin-right: 12px;" title="Save">
                    <i class="fas fa-check"></i>
                </button>
                <button id="btn-cancel-${safeId}" onclick="window.cancelEditDropdown('${safeId}')" style="display:none; background:none; border:none; color:#94a3b8; cursor:pointer; margin-right: 12px;" title="Cancel">
                    <i class="fas fa-times"></i>
                </button>
                <button id="btn-delete-${safeId}" onclick="window.deleteDropdownOption('${safeId}')" style="background:none; border:none; color:#ef4444; cursor:pointer;" title="Delete">
                    <i class="fas fa-trash-alt"></i>
                </button>
            `;
        } else {
            actionHtml = `<span style="color: #94a3b8; font-size: 0.8rem; font-style: italic;">Restricted</span>`;
        }
        
        html += `<tr>
            <td style="padding: 12px; border-bottom: 1px solid #f1f5f9; color: #1e293b; font-weight: 500;">
                <div id="display-container-${safeId}">
                    ${displayValue}
                </div>
                <div id="edit-container-${safeId}" style="display:none; align-items:center;">
                    <input type="text" id="edit-input-${safeId}" value="${displayValue}" style="padding: 6px; border: 1px solid #cbd5e1; border-radius: 4px; flex: 1; min-width: 100px;">
                </div>
            </td>
            ${typeColumn}
            <td style="padding: 12px; border-bottom: 1px solid #f1f5f9; text-align: right; white-space: nowrap;">
                ${actionHtml}
            </td>
        </tr>`;
    });
    tbody.innerHTML = html;
};

window.addDropdownOption = async function() {
    const input = document.getElementById('new-dropdown-option');
    const value = input.value.trim();
    if (!value) return;

    const category = document.getElementById('db-category-select').value;
    
    let optionType = null;
    if (category === 'Internal Owner') {
        const typeSelect = document.getElementById('new-dropdown-option-type');
        if (typeSelect) {
            optionType = typeSelect.value;
        }
    }

    const { error } = await window.supabaseClient
        .from('gantt_mom_dropdown_options')
        .insert([{
            client_id: window.currentClientId,
            category: category,
            option_value: value,
            option_type: optionType
        }]);

    if (error) {
        console.error('Error adding option:', error);
        alert('Failed to add option: ' + (error.message || JSON.stringify(error)));
    } else {
        input.value = '';
        window.loadDropdownOptions();
    }
};

window.deleteDropdownOption = async function(id) {
    if (!confirm('Are you sure you want to delete this option?')) return;

    const { error } = await window.supabaseClient
        .from('gantt_mom_dropdown_options')
        .delete()
        .eq('id', id);

    if (error) {
        console.error('Error deleting option:', error);
        alert('Failed to delete option.');
    } else {
        window.loadDropdownOptions();
    }
};

window.startEditDropdown = function(id) {
    document.getElementById(`display-container-${id}`).style.display = 'none';
    document.getElementById(`edit-container-${id}`).style.display = 'flex';
    const displayType = document.getElementById(`display-type-${id}`);
    const editType = document.getElementById(`edit-type-${id}`);
    if (displayType) displayType.style.display = 'none';
    if (editType) editType.style.display = 'inline-block';
    document.getElementById(`btn-edit-${id}`).style.display = 'none';
    document.getElementById(`btn-delete-${id}`).style.display = 'none';
    document.getElementById(`btn-save-${id}`).style.display = 'inline-block';
    document.getElementById(`btn-cancel-${id}`).style.display = 'inline-block';
};

window.cancelEditDropdown = function(id) {
    document.getElementById(`display-container-${id}`).style.display = 'block';
    document.getElementById(`edit-container-${id}`).style.display = 'none';
    const displayType = document.getElementById(`display-type-${id}`);
    const editType = document.getElementById(`edit-type-${id}`);
    if (displayType) displayType.style.display = 'inline-block';
    if (editType) editType.style.display = 'none';
    document.getElementById(`btn-edit-${id}`).style.display = 'inline-block';
    document.getElementById(`btn-delete-${id}`).style.display = 'inline-block';
    document.getElementById(`btn-save-${id}`).style.display = 'none';
    document.getElementById(`btn-cancel-${id}`).style.display = 'none';
};

window.saveEditDropdown = async function(id, category) {
    const input = document.getElementById(`edit-input-${id}`);
    if (!input) return;
    const value = input.value.trim();
    if (!value) {
        alert('Value cannot be empty');
        return;
    }

    let optionType = null;
    if (category === 'Internal Owner') {
        const typeSelect = document.getElementById(`edit-type-${id}`);
        if (typeSelect) {
            optionType = typeSelect.value;
        }
    }

    const { error } = await window.supabaseClient
        .from('gantt_mom_dropdown_options')
        .update({
            option_value: value,
            option_type: optionType
        })
        .eq('id', id);

    if (error) {
        console.error('Error updating option:', error);
        alert('Failed to update option: ' + (error.message || JSON.stringify(error)));
    } else {
        window.loadDropdownOptions();
    }
};
