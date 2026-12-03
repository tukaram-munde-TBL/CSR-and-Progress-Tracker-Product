// --- CLIENT ANALYTICS LOGIC ---

document.addEventListener('DOMContentLoaded', async () => {
    // 1. Initial Load
    await updateClientAnalytics();
    await fetchClientLogs();

    // 2. Realtime updates for logs
    if (window.supabaseClient) {
        window.supabaseClient
            .channel('public:time_logs')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'gantt_time_logs' }, payload => {
                updateClientAnalytics();
                fetchClientLogs();
            })
            .subscribe();
    }
});

async function updateClientAnalytics() {
    if (!window.supabaseClient) return;

    // Fetch Total Hours
    const { data, error } = await window.supabaseClient
        .from('gantt_time_logs')
        .select('hours, user_name');

    let totalHours = 0;
    if (!error && data) {
        totalHours = data.reduce((sum, item) => {
            const userCount = item.user_name ? item.user_name.split(',').length : 1;
            return sum + ((item.hours || 0) * userCount);
        }, 0);
    }

    // Update UI
    const hoursVal = document.getElementById('total-hours-val');
    if (hoursVal) {
        animateValue(hoursVal, 0, totalHours, 1000);
    }
}

async function fetchClientLogs() {
    if (!window.supabaseClient) return;

    const { data, error } = await window.supabaseClient
        .from('gantt_time_logs')
        .select('*')
        .order('log_date', { ascending: false })
        .limit(15); // Show more logs for client

    if (error) {
        console.error('Error fetching logs:', error);
        return;
    }

    const tbody = document.getElementById('client-logs-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    data.forEach(log => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${window.esc(log.log_date)}</td>
            <td>${window.esc(log.user_name)}</td>
            <td>${window.esc(log.project_name) || 'Phase 2.0'}</td>
            <td>${window.esc(log.activity_name)}</td>
            <td>${window.esc(log.hours)}</td>
            <td style="font-size:0.85rem; max-width:300px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${window.esc(log.notes) || ''}">${window.esc(log.notes) || '-'}</td>
        `;
        tbody.appendChild(tr);
    });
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
