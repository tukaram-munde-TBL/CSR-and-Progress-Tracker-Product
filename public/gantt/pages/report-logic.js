/**
 * Report Generation Logic for Veerayatan 2.0
 * Matches the 'Service Log' design provided by the user.
 */

window.openReportModal = async function() {
    const modal = document.getElementById('report-modal');
    if (!modal) return;

    if (!window.currentClientId) {
        window.currentClientId = localStorage.getItem('selectedClientId');
    }

    // Leave dates empty by default as requested
    const startEl = document.getElementById('report-start-date');
    const endEl = document.getElementById('report-end-date');
    if (startEl) startEl.value = '';
    if (endEl) endEl.value = '';

    modal.style.display = 'flex';

    // Show custom entry fields only for admin roles
    const isAdmin = ['admin', 'global_admin', 'project_admin'].includes(window.currentRole);
    const customSection = document.getElementById('report-custom-entry-container');
    if (customSection) {
        customSection.style.display = isAdmin ? 'flex' : 'none';
    }

    // Dynamically populate phase filter
    try {
        const cid = window.currentClientId || localStorage.getItem('selectedClientId');
        let query = window.supabaseClient.from('gantt_tasks').select('phase, start_date');
        if (cid) {
            query = query.eq('client_id', cid);
        }
        const { data } = await query;
        if (data) {
            let uniquePhases = [...new Set(data.map(t => t.phase).filter(Boolean))];
            const phaseInfo = uniquePhases.map(phaseName => {
                const pTasks = data.filter(t => t.phase === phaseName);
                const validStarts = pTasks.map(t => new Date(t.start_date)).filter(d => !isNaN(d.getTime()));
                const start = validStarts.length > 0 ? new Date(Math.min(...validStarts)) : new Date(8640000000000000);
                return { name: phaseName, start };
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

                if (a.start.getTime() !== b.start.getTime()) {
                    return a.start - b.start;
                }
                const numA = parseInt(a.name);
                const numB = parseInt(b.name);
                if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
                return a.name.localeCompare(b.name);
            });
            uniquePhases = phaseInfo.map(pi => pi.name);
            const filterSelect = document.getElementById('report-phase-filter');
            if (filterSelect) {
                filterSelect.innerHTML = '<option value="all">-- All Project Phases --</option>';
                uniquePhases.forEach(p => {
                    const opt = document.createElement('option');
                    opt.value = p;
                    opt.innerText = p;
                    filterSelect.appendChild(opt);
                });
            }
        }
    } catch (e) {
        console.error("Failed to load phases for filter", e);
    }
};

window.generatePDFReport = async function() {
    const startDate = document.getElementById('report-start-date').value;
    const endDate = document.getElementById('report-end-date').value;
    const phaseFilter = document.getElementById('report-phase-filter').value;
    const customTitleEl = document.getElementById('report-custom-title');
    const customDetailsEl = document.getElementById('report-custom-details');
    const customTitle = customTitleEl ? customTitleEl.value.trim() : '';
    const customDetails = customDetailsEl ? customDetailsEl.value.trim() : '';

    if (!startDate && !endDate && phaseFilter === 'all') {
        alert("Please select a Date Range or a Phase to generate the report.");
        return;
    }

    const projectName = localStorage.getItem('selectedProjectName') || 'Project';

    const btn = event.target;
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Preparing...';
    btn.disabled = true;

    try {
        const cid = window.currentClientId || localStorage.getItem('selectedClientId');

        // Fetch client data fresh so saved gantt_columns settings are always honored
        let clientConfig = {
            standard: { sub_phase: true, owner: true, participants: true, output: true, start_date: true, end_date: true, duration: false, description: false, link: true },
            custom: [],
            order: ['sub_phase', 'name', 'owner', 'participants', 'output', 'start_date', 'end_date', 'status', 'link']
        };

        if (cid) {
            try {
                let clientObj = null;
                const { data: comp } = await window.supabaseClient
                    .from('companies')
                    .select('gantt_columns')
                    .eq('id', cid)
                    .maybeSingle();
                if (comp) {
                    clientObj = comp;
                } else if (window.globalClients) {
                    clientObj = window.globalClients.find(c => c.id === cid) || null;
                }

                if (clientObj && clientObj.gantt_columns) {
                    const savedOrder = Array.isArray(clientObj.gantt_columns.order) && clientObj.gantt_columns.order.length > 0
                        ? clientObj.gantt_columns.order
                        : null;
                    clientConfig = {
                        order: savedOrder,
                        standard: { ...clientConfig.standard, ...(clientObj.gantt_columns.standard || {}) },
                        custom: clientObj.gantt_columns.custom || []
                    };
                    if (!clientConfig.order) {
                        clientConfig.order = ['sub_phase', 'name', 'description', 'owner', 'participants', 'output', 'start_date', 'end_date', 'duration'];
                        if (clientConfig.custom) {
                            clientConfig.custom.forEach(c => clientConfig.order.push(c.id));
                        }
                        clientConfig.order.push('status', 'link');
                    }
                }
            } catch (cfgErr) {
                console.warn('Could not load client gantt_columns:', cfgErr);
            }
        }
        window.clientConfig = clientConfig;

        // 1. Fetch Tasks (Always needed for Phase mapping)
        let taskQuery = window.supabaseClient
            .from('gantt_tasks')
            .select('*');
        
        if (cid) {
            taskQuery = taskQuery.eq('client_id', cid);
        }

        let { data: allTasks, error: taskError } = await taskQuery;

        if (taskError) throw taskError;

        // Filter tasks for the main Gantt table
        let phaseOrder = [...new Set(allTasks.map(t => t.phase).filter(Boolean))];
        const phaseInfo = phaseOrder.map(phaseName => {
            const pTasks = allTasks.filter(t => t.phase === phaseName);
            const validStarts = pTasks.map(t => new Date(t.start_date)).filter(d => !isNaN(d.getTime()));
            const start = validStarts.length > 0 ? new Date(Math.min(...validStarts)) : new Date(8640000000000000);
            
            const orderTasks = pTasks.filter(t => t.phase_order !== null && t.phase_order !== undefined);
            let phase_order = 9999;
            if (orderTasks.length > 0) {
                phase_order = Math.min(...orderTasks.map(t => parseInt(t.phase_order, 10)));
            }
            return { name: phaseName, start, phase_order };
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
            if (a.phase_order !== b.phase_order) return a.phase_order - b.phase_order;

            const indexA = admfOrder.indexOf(a.name);
            const indexB = admfOrder.indexOf(b.name);
            
            if (indexA !== -1 && indexB !== -1) return indexA - indexB;
            if (indexA !== -1) return -1;
            if (indexB !== -1) return 1;

            const matchA = a.name.match(/^(\d+)/);
            const matchB = b.name.match(/^(\d+)/);
            
            if (matchA && matchB) {
                const numA = parseInt(matchA[1], 10);
                const numB = parseInt(matchB[1], 10);
                if (numA !== numB) return numA - numB;
            }

            if (a.start.getTime() !== b.start.getTime()) {
                return a.start - b.start;
            }
            return a.name.localeCompare(b.name);
        });
        phaseOrder = phaseInfo.map(pi => pi.name);

        const filteredTasks = allTasks.filter(t => {
            const matchesPhase = phaseFilter === 'all' || 
                (t.phase && t.phase.trim().toLowerCase() === phaseFilter.trim().toLowerCase());
            if (!matchesPhase) return false;

            if (startDate && endDate) {
                if (t.start_date && t.end_date) {
                    return (t.start_date <= endDate && t.end_date >= startDate);
                } else if (t.start_date) {
                    return t.start_date <= endDate && t.start_date >= startDate;
                } else if (t.end_date) {
                    return t.end_date <= endDate && t.end_date >= startDate;
                }
                return false;
            } else if (startDate) {
                return (t.end_date ? t.end_date >= startDate : (t.start_date ? t.start_date >= startDate : true));
            } else if (endDate) {
                return (t.start_date ? t.start_date <= endDate : (t.end_date ? t.end_date <= endDate : true));
            }
            return true; 
        }).sort((a, b) => {
            const indexA = phaseOrder.indexOf(a.phase);
            const indexB = phaseOrder.indexOf(b.phase);
            if (indexA !== indexB) return indexA - indexB;
            const d = new Date(a.start_date) - new Date(b.start_date);
            if (d !== 0 && !isNaN(d)) return d;
            const dEnd = new Date(a.end_date) - new Date(b.end_date);
            if (dEnd !== 0 && !isNaN(dEnd)) return dEnd;
            return new Date(a.created_at || 0) - new Date(b.created_at || 0);
        });

        // 2. Fetch Staff Designations via secure RPC (falls back to profiles for admins)
        let profiles = null;
        let profileError = null;
        const rpcRes = await window.supabaseClient.rpc('get_staff_designations');
        if (!rpcRes.error && Array.isArray(rpcRes.data)) {
            profiles = rpcRes.data;
        } else {
            const profRes = await window.supabaseClient
                .from('profiles')
                .select('full_name, designation');
            profiles = profRes.data;
            profileError = profRes.error;
        }

        if (profileError) {
            console.warn('Could not fetch profiles for designations, using defaults.');
        }

        const designationMap = {};
        if (profiles) {
            profiles.forEach(p => {
                if (p.full_name) designationMap[p.full_name.trim().toLowerCase()] = p.designation;
            });
        }

        // 3. Fetch and Filter Time Logs
        let logQuery = window.supabaseClient.from('gantt_time_logs').select('*');
        if (cid) logQuery = logQuery.eq('client_id', cid);
        if (startDate) logQuery = logQuery.gte('log_date', startDate);
        if (endDate) logQuery = logQuery.lte('log_date', endDate);
        
        const { data: allLogs, error: logError } = await logQuery;
        if (logError) throw logError;

        // Filter logs by phase if needed
        let filteredLogs = allLogs;
        if (phaseFilter !== 'all') {
            const phaseTaskIds = allTasks
                .filter(t => t.phase === phaseFilter)
                .map(t => String(t.id));

            filteredLogs = allLogs.filter(log => {
                // 1. If it has a task ID, check if that task is in the phase
                if (log.task_id && phaseTaskIds.includes(String(log.task_id))) return true;
                
                // 2. Fallback: If it's a general log, check if the project_name (stored as phase) matches
                if (log.project_name && log.project_name.trim().toLowerCase() === phaseFilter.toLowerCase()) return true;
                
                return false;
            });
        }

        // Aggregate by Designation with Strict Sequence
        const summaryData = {};
        
        // Dynamically extract all unique designations from the database
        const uniqueRoles = new Set(['Impact Associate']); // Default fallback
        Object.values(designationMap).forEach(role => {
            if (role && typeof role === 'string' && role.trim() !== '') {
                uniqueRoles.add(role.trim());
            }
        });
        
        const customOrder = ['Chief Impact Catalyst', 'Impact Catalyst', 'Impact Associate'];
        
        // Sort dynamically: prioritize custom order, then 'Chief', then alphabetical
        const roleOrder = Array.from(uniqueRoles).sort((a, b) => {
            const indexA = customOrder.findIndex(r => r.toLowerCase() === a.toLowerCase());
            const indexB = customOrder.findIndex(r => r.toLowerCase() === b.toLowerCase());
            
            if (indexA !== -1 && indexB !== -1) return indexA - indexB;
            if (indexA !== -1) return -1;
            if (indexB !== -1) return 1;
            
            if (a.toLowerCase().includes('chief') && !b.toLowerCase().includes('chief')) return -1;
            if (!a.toLowerCase().includes('chief') && b.toLowerCase().includes('chief')) return 1;
            return a.localeCompare(b);
        });
        
        filteredLogs.forEach(log => {
            const hours = parseFloat(log.hours || 0);
            if (log.user_name) {
                // Split by comma in case of multiple users
                const names = log.user_name.split(',').map(n => n.trim().toLowerCase());
                names.forEach(userName => {
                    let rawDesignation = designationMap[userName];
                    if (!rawDesignation || typeof rawDesignation !== 'string') {
                        rawDesignation = 'Impact Associate';
                    }
                    
                    // Match to canonical role name (case-insensitive and trimmed to handle trailing spaces)
                    const matchedRole = roleOrder.find(r => r.toLowerCase() === rawDesignation.trim().toLowerCase()) || 'Impact Associate';
                    summaryData[matchedRole] = (summaryData[matchedRole] || 0) + hours;
                });
            } else {
                const defaultRole = 'Impact Associate';
                summaryData[defaultRole] = (summaryData[defaultRole] || 0) + hours;
            }
        });

        const summaryArray = roleOrder.map(role => {
            const hrs = (summaryData[role] || 0);
            return {
                designation: role,
                hours: hrs.toFixed(1),
                days: (hrs / 8).toFixed(1)
            };
        });

        const totalHours = summaryArray.reduce((acc, curr) => acc + parseFloat(curr.hours), 0).toFixed(1);
        const totalDays = summaryArray.reduce((acc, curr) => acc + parseFloat(curr.days), 0).toFixed(1);

        // Calculate Project Start/End from tasks if no dates were selected
        let finalStart = startDate;
        let finalEnd = endDate;
        if (!finalStart || !finalEnd) {
            const taskDates = filteredTasks
                .map(t => t.start_date || t.end_date)
                .filter(d => d)
                .sort();
            
            if (taskDates.length > 0) {
                if (!finalStart) finalStart = taskDates[0];
                if (!finalEnd) finalEnd = taskDates[taskDates.length - 1];
            }
        }

        // 4. Generate Report HTML
        const reportHtml = generateReportTemplate(filteredTasks, summaryArray, totalHours, totalDays, finalStart, finalEnd, startDate, endDate, customTitle, customDetails, projectName, clientConfig);

        // 4. Open in new window and print
        const printWindow = window.open('', '_blank');
        printWindow.document.write(reportHtml);
        printWindow.document.close();

        // Close modal
        document.getElementById('report-modal').style.display = 'none';

    } catch (err) {
        console.error('Report Generation Error:', err);
        alert('Failed to generate report. Check console for details.');
    } finally {
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
};

function generateReportTemplate(tasks, summary, totalHours, totalDays, start, end, requestedStart, requestedEnd, customTitle, customDetails, projectName, customClientConfig) {
    const formatDate = (d) => {
        if (!d) return '-';
        const date = new Date(d);
        return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' }).replace(/ /g, '-');
    };

    const esc = (str) => {
        if (str == null) return '';
        return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\n/g, '<br>');
    };

    // Use global standard headers and client config just like dashboard-logic
    const standardHeaderTitles = {
        'sub_phase': 'Sub-phase',
        'description': 'Description',
        'owner': 'Owner',
        'participants': 'Key Participants',
        'output': 'Output',
        'start_date': 'Start',
        'end_date': 'End',
        'duration': 'Duration',
        'link': 'Link / Comments'
    };
    
    const clientConfig = customClientConfig || window.clientConfig || {
        standard: { sub_phase:true, owner:true, participants:true, output:true, start_date:true, end_date:true, link:true },
        custom: [],
        order: ['sub_phase', 'name', 'owner', 'participants', 'output', 'start_date', 'end_date', 'status', 'link']
    };

    // Calculate columns
    const colKeys = [];
    clientConfig.order.forEach(col => {
        if (col === 'duration' || col === 'description') return; // Explicitly remove from report
        if (col === 'name' || col === 'status') { colKeys.push(col); }
        else if (standardHeaderTitles[col]) {
            if (clientConfig.standard && clientConfig.standard[col] !== false) colKeys.push(col);
        } else {
            const customCol = clientConfig.custom && clientConfig.custom.find(c => c.id === col);
            if (customCol) colKeys.push(col);
        }
    });

    const colWeights = {
        'phase': 1.0,
        'sub_phase': 1.2,
        'name': 2.0,
        'description': 3.0,
        'owner': 0.8,
        'participants': 1.4,
        'output': 1.4,
        'start_date': 0.9,
        'end_date': 0.9,
        'duration': 0.8,
        'status': 1.0,
        'link': 1.2
    };

    let totalWeight = 1.0; // Base weight for Phase column
    colKeys.forEach(col => {
        totalWeight += (colWeights[col] || 1.3);
    });
    
    let theadHtml = `<th style="width: ${(1.0 / totalWeight * 100).toFixed(1)}%;">Phase</th>`;
    
    colKeys.forEach(col => {
        const w = ((colWeights[col] || 1.3) / totalWeight * 100).toFixed(1);
        if (col === 'name') theadHtml += `<th style="width: ${w}%;">Task</th>`;
        else if (col === 'status') theadHtml += `<th style="text-align: center; width: ${w}%;">Status</th>`;
        else if (col === 'link') theadHtml += `<th style="width: ${w}%; min-width: 120px;">${standardHeaderTitles[col]}</th>`;
        else if (standardHeaderTitles[col]) theadHtml += `<th style="width: ${w}%;">${standardHeaderTitles[col]}</th>`;
        else {
            const customCol = clientConfig.custom && clientConfig.custom.find(c => c.id === col);
            if (customCol) theadHtml += `<th style="width: ${w}%;">${esc(customCol.name)}</th>`;
        }
    });

    const taskRows = tasks.map(t => {
        let rowHtml = `<tr><td><strong>${esc(t.phase)}</strong></td>`;
        
        colKeys.forEach(col => {
            if (col === 'name') {
                const isAddon = t.custom_fields && t.custom_fields.is_addon === true;
                const addonBadgeHtml = isAddon ? `<br><span style="background-color: #16a34a; color: white; padding: 2px 6px; border-radius: 12px; font-size: 0.65rem; font-weight: 700; display: inline-block; margin-top: 4px; text-transform: uppercase; letter-spacing: 0.5px; white-space: nowrap;">Add-on</span>` : '';
                rowHtml += `<td><strong>${esc(t.name)}</strong>${addonBadgeHtml}</td>`;
            } else if (col === 'status') {
                let bg = '#f1f5f9', text = '#64748b', status = t.status || 'Pending';
                if (status === 'Completed') { bg = '#dcfce7'; text = '#166534'; }
                else if (status === 'In Progress' || status === 'In progress') { bg = '#fef9c3'; text = '#854d0e'; }
                rowHtml += `<td style="text-align: center; white-space: nowrap;"><span style="background: ${bg}; color: ${text}; padding: 2px 4px; border-radius: 8px; font-size: 0.65rem; font-weight: 700; border: 1px solid currentColor; display: inline-block;">${esc(status)}</span></td>`;
            } else if (standardHeaderTitles[col]) {
                let val = '';
                let isHtml = false;
                let tdStyle = '';
                if (col === 'start_date' || col === 'end_date') {
                    tdStyle = ' style="white-space: nowrap;"';
                } else if (col === 'link') {
                    tdStyle = ' style="white-space: normal; word-break: break-word; max-width: 150px;"';
                }
                switch(col) {
                    case 'sub_phase': val = t.sub_phase || ''; break;
                    case 'description': val = t.description || ''; break;
                    case 'owner': val = t.owner || ''; break;
                    case 'participants': val = t.key_participants || ''; break;
                    case 'output': val = t.main_outputs || ''; break;
                    case 'start_date': 
                        let sh = (t.custom_fields && t.custom_fields.start_date_history) ? [...t.custom_fields.start_date_history] : [];
                        if (t.original_start_date && !sh.includes(t.original_start_date.split('T')[0])) sh.unshift(t.original_start_date.split('T')[0]);
                        const cSh = t.start_date ? t.start_date.split('T')[0] : '';
                        sh = [...new Set(sh.map(d => d.split('T')[0]).filter(d => d !== cSh))];
                        if (sh.length > 0) {
                            val = sh.map(d => `<span style="text-decoration:line-through; color:#999; font-size:1em; display:block; margin-bottom:2px;">${formatDate(d)}</span>`).join('') + formatDate(t.start_date);
                            isHtml = true;
                        } else {
                            val = formatDate(t.start_date);
                        }
                        break;
                    case 'end_date': 
                        let eh = (t.custom_fields && t.custom_fields.end_date_history) ? [...t.custom_fields.end_date_history] : [];
                        if (t.original_end_date && !eh.includes(t.original_end_date.split('T')[0])) eh.unshift(t.original_end_date.split('T')[0]);
                        const cEh = t.end_date ? t.end_date.split('T')[0] : '';
                        eh = [...new Set(eh.map(d => d.split('T')[0]).filter(d => d !== cEh))];
                        if (eh.length > 0) {
                            val = eh.map(d => `<span style="text-decoration:line-through; color:#999; font-size:1em; display:block; margin-bottom:2px;">${formatDate(d)}</span>`).join('') + formatDate(t.end_date);
                            isHtml = true;
                        } else {
                            val = formatDate(t.end_date);
                        }
                        break;
                    case 'duration': val = t.duration_days || ''; break;
                    case 'link':
                        // Preserve HTML if present, otherwise escape and wrap for word break
                        val = t.link_comments || '';
                        // If the value may contain HTML, we let it render; otherwise escape below
                        break;
                }
                if (isHtml) {
                    rowHtml += `<td${tdStyle}>${val}</td>`;
                } else {
                    if (col === 'link') {
                        // Allow HTML content for links/comments, apply escaping only if needed
                        const safeVal = typeof val === 'string' ? esc(val) : val;
                        rowHtml += `<td${tdStyle}>${safeVal}</td>`;
                    } else {
                        rowHtml += `<td${tdStyle}>${esc(val)}</td>`;
                    }
                }
            } else {
                const customCol = clientConfig.custom && clientConfig.custom.find(c => c.id === col);
                if (customCol) {
                    const cfs = t.custom_fields || {};
                    rowHtml += `<td>${esc(cfs[col] || '')}</td>`;
                }
            }
        });
        rowHtml += `</tr>`;
        return rowHtml;
    }).join('');

    const summaryRows = summary.map((s, i) => `
        <tr>
            <td style="text-align: center; border: 1px solid #1e293b; padding: 6px;">${i + 1}</td>
            <td style="border: 1px solid #1e293b; padding: 6px; padding-left: 10px;">${esc(s.designation)}</td>
            <td style="text-align: center; border: 1px solid #1e293b; padding: 6px; font-weight: 700;">${s.hours} hrs</td>
            <td style="text-align: center; border: 1px solid #1e293b; padding: 6px;">${s.days} days</td>
        </tr>
    `).join('');

        const tblLogoUrl = new URL('../TBL header logo.png', window.location.href).href;
        return `
    <!DOCTYPE html>
    <html>
    <head>
        <title>&#8203;</title>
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
            .logo { height: 60px; margin-bottom: 15px; }
            .title-box { background: #004D99; color: white; padding: 12px; border-radius: 6px; margin-bottom: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
            .title-box h1 { margin: 0; font-size: 1.4rem; font-weight: 800; letter-spacing: 0.5px; }
            .subtitle { font-size: 1rem; font-weight: 700; color: #475569; margin-bottom: 15px; }
            
            table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
            th { background: #004D99; color: white; font-size: 0.8rem; padding: 10px 8px; text-align: left; border: 1px solid #003366; vertical-align: middle; }
            td { border: 1px solid #cbd5e1; padding: 8px 6px; font-size: 0.8rem; vertical-align: top; line-height: 1.5; overflow-wrap: break-word; word-wrap: break-word; color: #334155; }
            tr:nth-child(even) { background: #f1f5f9; }

            .summary-table { width: auto; margin-top: 30px; table-layout: auto; white-space: nowrap; border: 1px solid #1e293b; }
            .summary-table th { text-align: center; }
            .summary-table .total-row td { font-weight: 800; background: #f1f5f9; }

            @media print {
                .no-print { display: none; }
                body { padding: 0 !important; background: white; }
                .report-container { padding: 0; box-shadow: none; max-width: 100%; border-radius: 0; }
                @page { 
                    size: A4 portrait;
                    margin: 15mm; 
                }
                table { page-break-inside: auto; width: 100% !important; }
                .summary-table { width: 50% !important; }
                tr { page-break-inside: avoid; page-break-after: auto; }
                thead { display: table-header-group; }
                tfoot { display: table-footer-group; }
                .print-corner-header {
                    display: block !important;
                    position: fixed;
                    top: -10mm;
                    right: 0;
                    font-size: 11px;
                    font-family: Arial, sans-serif;
                    color: black;
                }
            }
        </style>
    </head>
    <body>
        <div class="print-corner-header" style="display:none;">Service Report - ${esc(projectName)}</div>
        <div class="no-print" style="background: #f1f5f9; padding: 15px; text-align: center; margin-bottom: 20px; border-radius: 8px; border: 1px dashed #cbd5e1; max-width: 800px; margin-left: auto; margin-right: auto;">
            <button onclick="window.print()" style="background: #004D99; color: white; padding: 10px 25px; border: none; border-radius: 5px; cursor: pointer; font-weight: 700; font-size: 1rem; transition: background 0.3s;">
                <i class="fas fa-print"></i> Click to Print or Save as PDF
            </button>
            <p style="font-size: 0.85rem; margin-top: 10px; color: #475569;">Note: Ensure "Background Graphics" is enabled and Layout is set to "Landscape" in print settings for the best result.</p>
        </div>

        <div class="report-container">
            <div class="header">
            <img src="${esc(tblLogoUrl)}" class="logo">
            <div class="title-box">
                <h1>${esc(projectName)} | Service Log</h1>
            </div>
            <div class="subtitle">
                ${(start && end) ? `(${formatDate(start)} - ${formatDate(end)})` : '(All Project Data)'}
            </div>
        </div>

        <table>
            <thead>
                <tr>
                    ${theadHtml}
                </tr>
            </thead>
            <tbody>
                ${taskRows}
                ${(customTitle || customDetails) ? `
                <tr style="background: #f1f5f9;">
                    <td style="font-size: 0.75rem; font-weight: 700; border: 1px solid #e2e8f0; color: #1e293b;">${esc(customTitle)}</td>
                    <td colspan="${colKeys.length}" style="font-size: 0.75rem; border: 1px solid #e2e8f0; white-space: pre-wrap; line-height: 1.5; color: #1e293b;">${esc(customDetails)}</td>
                </tr>
                ` : ''}
            </tbody>
        </table>

        <div style="margin-top: 35px; page-break-inside: avoid;">
            <table class="summary-table">
                <thead>
                    <tr><th colspan="4" style="text-align: center; font-size: 0.95rem; letter-spacing: 0.5px;">Time Log Summary</th></tr>
                    <tr>
                        <th style="text-align: center; width: 50px;">S. No.</th>
                        <th>Designation</th>
                        <th style="text-align: center; width: 140px;">Hours Invested</th>
                        <th style="text-align: center; width: 140px;">Days Invested (approx.)</th>
                    </tr>
                </thead>
                <tbody>
                    ${summaryRows}
                    <tr class="total-row">
                        <td colspan="2" style="text-align: right; padding-right: 15px; border: 1px solid #1e293b;">Total</td>
                        <td style="text-align: center; border: 1px solid #1e293b; font-weight: 800;">${totalHours} hrs</td>
                        <td style="text-align: center; border: 1px solid #1e293b; font-weight: 800;">${totalDays} days</td>
                    </tr>
                </tbody>
            </table>
            <div style="margin-top: 8px; font-size: 0.8rem; color: #475569; font-style: italic; text-align: left;">
                * Note: Time log hours are updated by the 30th of every month.
            </div>
        </div>

        <div style="margin-top: 30px; font-size: 0.75rem; color: #64748b; font-style: italic; text-align: center;">
            Generated on ${new Date().toLocaleString()} | ${esc(projectName)} - TBL Impact Anchor
        </div>
        </div>
    </body>
    </html>
    `;
}
