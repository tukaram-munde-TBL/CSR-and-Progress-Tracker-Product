const esc = window.esc;
let expEditingId = null;
let expLimit = 3;

// SECURITY: Only allow http/https URLs for receipt links.
// Blocks javascript: URI XSS attacks (stored via API, rendered for all admins).
function isValidReceiptUrl(url) {
    if (!url || url.trim() === '') return true; // empty is fine
    try {
        const parsed = new URL(url.trim());
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
        // Basic check to ensure it's not some strange data payload
        if (url.toLowerCase().includes('javascript:') || url.toLowerCase().includes('data:')) return false;
        return true;
    } catch (e) {
        return false; // malformed URL
    }
}

async function expFetchExpenses(limit = null) {
    if (!window.supabaseClient) return;

    const ownerFilter = document.getElementById('owner-filter');
    const selectedOwner = ownerFilter ? ownerFilter.value : '';

    let query = window.supabaseClient
        .from('gantt_expenses')
        .select('*');

    if (selectedOwner) {
        query = query.eq('owner', selectedOwner);
    }
    
    if (window.currentClientId) {
        query = query.eq('client_id', window.currentClientId);
    }

    query = query.order('expense_date', { ascending: false });

    if (limit) {
        query = query.limit(limit);
    } else {
        query = query.limit(50);
    }

    const { data, error } = await query;

    if (error) {
        console.error('Error fetching expenses:', error);
        return;
    }

    const tbody = document.getElementById('expenses-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    data.forEach(exp => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${esc(exp.expense_date)}</td>
            <td>${esc(exp.project_name)}</td>
            <td>${esc(exp.title)}</td>
            <td>${esc(exp.category)}</td>
            <td style="font-weight: 600;">₹${parseFloat(exp.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
            <td>${esc(exp.owner)}</td>
            <td>${exp.is_reimbursable ? '<i class="fas fa-check-circle" style="color: #2AB8A3;"></i>' : '<i class="fas fa-times-circle" style="color: #cbd5e1;"></i>'}</td>
            <td style="max-width: 250px; font-size: 0.8rem; color: #64748b; line-height: 1.5;">${esc(exp.description) || '-'}</td>
            <td>${exp.receipt_url && isValidReceiptUrl(exp.receipt_url) ? `<a href="${esc(exp.receipt_url)}" target="_blank" rel="noopener noreferrer" class="receipt-link"><i class="fas fa-external-link-alt"></i></a>` : '-'}</td>
            <td>
                <div style="display: flex; gap: 8px;">
                    <button class="btn-delete" style="background: #6366f1;" onclick="expEditExpense('${esc(exp.id)}')">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-delete" onclick="expDeleteExpense('${esc(exp.id)}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });

    // Update Show More button visibility
    const showMoreBtn = document.getElementById('btn-show-more-expenses');
    if (showMoreBtn) {
        showMoreBtn.style.display = (limit && data.length >= limit) ? 'block' : 'none';
    }
}

window.expShowAllExpenses = function () {
    expFetchExpenses(null);
};

window.initExpenseTrackerModule = async () => {
    await window.supabaseClientReady; // wait for async Supabase init

    // 2. Default Date
    const expDateInput = document.getElementById('exp-date');
    const today = new Date().toISOString().split('T')[0];
    if (expDateInput) expDateInput.value = today;

    // 3. Category Search Functionality
    const catSearch = document.getElementById('cat-search');
    
    // Fetch and populate projects
    await window.expPopulateProjects();
    const catSelect = document.getElementById('exp-category');
    if (catSearch && catSelect) {
        catSearch.addEventListener('input', (e) => {
            const term = e.target.value.toLowerCase();
            const options = catSelect.options;
            for (let i = 1; i < options.length; i++) {
                const text = options[i].text.toLowerCase();
                options[i].style.display = text.includes(term) ? '' : 'none';
            }
        });
    }

    // 4. Fetch Existing Expenses & Admins with limit
    const isDashboard = window.location.pathname.includes('admin');
    await expFetchExpenses(isDashboard ? expLimit : null);
    await expPopulateAdmins('exp-owner');

    const ownerFilter = document.getElementById('owner-filter');
    if (ownerFilter) {
        ownerFilter.addEventListener('change', () => {
            expFetchExpenses(isDashboard ? expLimit : null);
        });
    }

    // 5. Form Submission
    const form = document.getElementById('expense-tracker-form');
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            const project = document.getElementById('exp-project-select').value;
            const title = document.getElementById('exp-title').value;
            const description = document.getElementById('exp-description').value;
            const amount = parseFloat(document.getElementById('exp-amount').value);
            const date = document.getElementById('exp-date').value;
            const category = document.getElementById('exp-category').value;
            const owner = document.getElementById('exp-owner').value;
            const reimbursable = document.getElementById('exp-reimbursable').checked;
            const url = document.getElementById('exp-url').value.trim();

            // SECURITY: Validate receipt URL before saving
            if (url && !isValidReceiptUrl(url)) {
                alert('Receipt URL must start with https:// or http://. Other URL types are not allowed.');
                return;
            }

            const newExpense = {
                project_name: project,
                client_id: window.currentClientId || null,
                title: title,
                description: description,
                amount: amount,
                expense_date: date,
                category: category,
                owner: owner,
                is_reimbursable: reimbursable,
                receipt_url: url
            };

            // PREVENT DUPLICATES: Disable button and show status
            const submitBtn = form.querySelector('button[type="submit"]');
            const originalBtnText = submitBtn ? submitBtn.innerText : 'Save Expense Record';
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerText = 'Saving...';
            }

            if (expEditingId) {
                const { data: updateData, error: updateError } = await window.supabaseClient
                    .from('gantt_expenses')
                    .update(newExpense)
                    .eq('id', expEditingId);

                if (updateError) {
                    alert('Error updating expense: ' + updateError.message);
                    if (submitBtn) {
                        submitBtn.disabled = false;
                        submitBtn.innerText = originalBtnText;
                    }
                    return;
                }
                expEditingId = null;
                const saveBtn = document.querySelector('#expense-tracker-form .btn-save-log');
                if (saveBtn) saveBtn.innerText = 'Save Expense Record';
                expShowSaveIndicator('Expense Updated!');
            } else {
                const { data, error } = await window.supabaseClient
                    .from('gantt_expenses')
                    .insert([newExpense]);

                if (error) {
                    alert('Error saving expense: ' + error.message);
                    if (submitBtn) {
                        submitBtn.disabled = false;
                        submitBtn.innerText = originalBtnText;
                    }
                    return;
                }
                expShowSaveIndicator('Expense Saved!');
            }

            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.innerText = originalBtnText;
            }

            form.reset();
            if (expDateInput) expDateInput.value = today;
            if (document.getElementById('expense-form-card').style.display !== 'none') {
                expToggleExpenseForm();
            }
            expFetchExpenses(isDashboard ? expLimit : null);
        });
    }
};

window.expPopulateProjects = async function() {
    if (!window.supabaseClient) return;
    const projectSelect = document.getElementById('exp-project-select');
    if (!projectSelect) return;

    let query = window.supabaseClient
        .from('gantt_projects')
        .select('name')
        .order('created_at', { ascending: true });

    if (window.currentClientId) {
        query = query.eq('client_id', window.currentClientId);
    }

    const { data, error } = await query;
    if (error) {
        console.error('Error fetching projects:', error);
        return;
    }

    projectSelect.innerHTML = '';
    if (data && data.length > 0) {
        data.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p.name;
            opt.innerText = p.name;
            projectSelect.appendChild(opt);
        });
    } else {
        const opt = document.createElement('option');
        opt.value = 'General Project';
        opt.innerText = 'General Project';
        projectSelect.appendChild(opt);
    }
};


async function expPopulateAdmins(selectId) {
    if (!window.supabaseClient) return;
    const { data, error } = await window.supabaseClient
        .from('profiles')
        .select('email, role, full_name')
        .in('role', ['admin', 'global_admin', 'project_admin']);

    if (error) {
        console.error('Error fetching admins:', error);
        return;
    }

    const select = document.getElementById(selectId);
    if (!select) return;

    select.innerHTML = '';
    data.forEach(profile => {
        const name = profile.full_name || (profile.email ? profile.email.split('@')[0] : 'Admin');
        const opt = document.createElement('option');
        opt.value = name;
        opt.innerText = name;
        select.appendChild(opt);
    });

    // Also populate filter if it exists
    const filterSelect = document.getElementById('owner-filter');
    if (filterSelect) {
        const currentFilter = filterSelect.value;
        filterSelect.innerHTML = '<option value="">All Owners</option>';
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

window.expEditExpense = async function (id) {
    const { data, error } = await window.supabaseClient
        .from('gantt_expenses')
        .select('*')
        .eq('id', id)
        .single();

    if (error) {
        alert('Error fetching expense details: ' + error.message);
        return;
    }

    // Populate form
    document.getElementById('exp-project-select').value = data.project_name;
    document.getElementById('exp-title').value = data.title;
    document.getElementById('exp-description').value = data.description;
    document.getElementById('exp-amount').value = data.amount;
    document.getElementById('exp-date').value = data.expense_date;
    document.getElementById('exp-category').value = data.category;
    document.getElementById('exp-owner').value = data.owner;
    document.getElementById('exp-reimbursable').checked = data.is_reimbursable;
    document.getElementById('exp-url').value = data.receipt_url;

    // Set editing state
    expEditingId = id;
    const saveBtn = document.querySelector('#expense-tracker-form .btn-save-log');
    if (saveBtn) saveBtn.innerText = 'Update Expense Record';

    // Show form
    const card = document.getElementById('expense-form-card');
    card.style.display = 'block';
    card.scrollIntoView({ behavior: 'smooth' });
};

window.expDeleteExpense = async function (id) {
    if (!confirm('Are you sure you want to delete this expense record?')) return;
    const { error } = await window.supabaseClient
        .from('gantt_expenses')
        .delete()
        .eq('id', id);

    if (error) {
        alert('Error deleting expense: ' + error.message);
    } else {
        expFetchExpenses();
    }
};

window.expToggleExpenseForm = function () {
    const card = document.getElementById('expense-form-card');
    if (card.style.display === 'none') {
        card.style.display = 'block';
        card.scrollIntoView({ behavior: 'smooth' });
    } else {
        card.style.display = 'none';
    }
};

function expShowSaveIndicator(msg = 'Expense Saved!') {
    const indicator = document.getElementById('save-indicator');
    if (indicator) {
        indicator.innerText = msg;
        indicator.style.display = 'block';
        setTimeout(() => { indicator.style.display = 'none'; }, 2000);
    }
}

// --- Auto-initialization for standalone page ---
let expIsInitialized = false;
if (!window.location.pathname.includes('admin')) {
    const runExpInit = async () => {
        if (expIsInitialized) return;
        expIsInitialized = true;
        if (typeof checkAuthAndRedirect === 'function') {
            await checkAuthAndRedirect('admin');
        }
        if (typeof window.initExpenseTrackerModule === 'function') {
            await window.initExpenseTrackerModule();
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', runExpInit);
    } else {
        runExpInit();
    }
}

