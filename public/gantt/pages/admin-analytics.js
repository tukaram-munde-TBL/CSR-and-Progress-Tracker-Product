// --- ADMIN ANALYTICS LOGIC ---

window.initAdminAnalytics = async () => {
    await window.supabaseClientReady; // wait for async Supabase init
    // 1. Initial Load
    await updateAnalytics('all');
    await anaPopulateAdmins('admin-user-filter', true);

    // 2. Handle Filter Change
    const userFilter = document.getElementById('admin-user-filter');
    if (userFilter) {
        userFilter.addEventListener('change', async (e) => {
            const selectedUser = e.target.value;
            await updateAnalytics(selectedUser);
        });
    }
};

async function updateAnalytics(userFilter) {
    await window.supabaseClientReady; // wait for async Supabase init
    if (!window.supabaseClient) return;

    // --- 1. Fetch Total Hours ---
    let hoursQuery = window.supabaseClient.from('gantt_time_logs').select('hours, user_name');
    if (userFilter !== 'all') {
        hoursQuery = hoursQuery.ilike('user_name', '%' + userFilter + '%');
    }
    if (window.currentClientId) {
        hoursQuery = hoursQuery.eq('client_id', window.currentClientId);
    }
    const { data: hoursData, error: hoursError } = await hoursQuery;

    let totalHours = 0;
    if (!hoursError && hoursData) {
        if (userFilter === 'all') {
            // Multiply hours by the number of people on the log for total man-hours
            totalHours = hoursData.reduce((sum, item) => {
                const userCount = item.user_name ? item.user_name.split(',').length : 1;
                return sum + ((item.hours || 0) * userCount);
            }, 0);
        } else {
            // For a specific user, just add the log hours (they spent those hours)
            totalHours = hoursData.reduce((sum, item) => sum + (item.hours || 0), 0);
        }
    }

    // --- 2. Fetch Total Expenses ---
    let expensesQuery = window.supabaseClient.from('gantt_expenses').select('amount');
    if (userFilter !== 'all') {
        expensesQuery = expensesQuery.eq('owner', userFilter);
    }
    if (window.currentClientId) {
        expensesQuery = expensesQuery.eq('client_id', window.currentClientId);
    }
    const { data: expensesData, error: expensesError } = await expensesQuery;

    let totalExpenses = 0;
    if (!expensesError && expensesData) {
        totalExpenses = expensesData.reduce((sum, item) => sum + (parseFloat(item.amount) || 0), 0);
    }

    // --- 3. Update UI ---
    const hoursVal = document.getElementById('total-hours-val');
    const expensesVal = document.getElementById('total-expenses-val');

    if (hoursVal) {
        hoursVal.innerText = totalHours.toFixed(1);
        animateValue(hoursVal, 0, totalHours, 1000);
    }

    if (expensesVal) {
        const formattedExpense = new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2
        }).format(totalExpenses);
        expensesVal.innerText = formattedExpense;
    }
}

// Subtle counter animation for a premium feel
function animateValue(obj, start, end, duration) {
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        const currentVal = (progress * (end - start)).toFixed(1);
        obj.innerText = currentVal;
        if (progress < 1) {
            window.requestAnimationFrame(step);
        } else {
            obj.innerText = end.toFixed(1);
        }
    };
    window.requestAnimationFrame(step);
}

async function anaPopulateAdmins(selectId, hasAllOption = false) {
    if (!window.supabaseClient) return;
    const { data, error } = await window.supabaseClient
        .from('profiles')
        .select('email, role, full_name')
        .in('role', ['admin', 'global_admin', 'project_admin']);

    if (error) {
        console.error('Error fetching admins for filter:', error);
        return;
    }

    const select = document.getElementById(selectId);
    if (!select) return;

    select.innerHTML = hasAllOption ? '<option value="all">All Users</option>' : '';
    data.forEach(profile => {
        const name = profile.full_name || (profile.email ? profile.email.split('@')[0] : 'Admin');
        const opt = document.createElement('option');
        opt.value = name;
        opt.innerText = name;
        select.appendChild(opt);
    });
}
