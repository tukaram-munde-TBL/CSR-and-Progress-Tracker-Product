import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { User } from '@supabase/supabase-js';
import '../../table.css';
import { useAuth } from '../../contexts/AuthContext';

// --- INTERFACES ---
interface Project {
    id: string;
    title: string;
    goal: string;
}
interface Metric {
    id: string;
    project_id: string;
    metric_name: string;
    target_value: number;
    unit: string;
    baseline_value: number;
}
interface ProgressRecord {
    id: string;
    project_id: string;
    metric_id: string;
    quarter: string;
    year: number;
    achieved_value: number;
    notes?: string;
}
interface NGOProgressProps {
    user: User;
}

// --- HELPER COMPONENT ---
const ProgressBar = ({ value, max }: { value: number; max: number }) => {
    const rawPercentage = max > 0 ? (value / max) * 100 : 0;
    const displayPercentage = rawPercentage.toFixed(1);
    const fillPercentage = Math.min(rawPercentage, 100);
    const isOverTarget = rawPercentage > 100;

    return (
        <div className="flex items-center space-x-2">
            <div className="w-full bg-gray-200 rounded-full h-2-5">
                <div
                    className="h-2-5 rounded-full"
                    style={{
                        width: `${fillPercentage}%`,
                        backgroundColor: isOverTarget ? '#ef4444' : '#22c55e'
                    }}
                />
            </div>
            <span className={`text-sm font-medium ${isOverTarget ? 'text-red-600' : 'text-gray-600'}`}>
                {displayPercentage}%
            </span>
        </div>
    );
};

// --- MAIN COMPONENT ---
const NGOProgress: React.FC<NGOProgressProps> = ({ user }) => {
    const [projects, setProjects] = useState<Project[]>([]);
    const [metrics, setMetrics] = useState<Metric[]>([]);
    const [progressRecords, setProgressRecords] = useState<ProgressRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [feedback, setFeedback] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [showProgressModal, setShowProgressModal] = useState(false);
    const [editingMetric, setEditingMetric] = useState<Metric | null>(null);
    const [progressForm, setProgressForm] = useState({ achieved_value: '', notes: '', quarter: 'Q1' });
    const [selectedProject, setSelectedProject] = useState<string>('');

    const getFinancialYearInfo = (date = new Date()): { quarter: string, year: number } => {
        const month = date.getMonth();
        const currentYear = date.getFullYear();
        let financialYear: number;
        let quarter: string;

        if (month >= 3) {
            financialYear = currentYear;
            if (month <= 5) quarter = 'Q1';
            else if (month <= 8) quarter = 'Q2';
            else quarter = 'Q3';
        } else {
            financialYear = currentYear - 1;
            quarter = 'Q4';
        }
        return { quarter, year: financialYear };
    };

    const fetchData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const { data: ngoUserLink, error: linkError } = await supabase.from('ngo_users').select('ngo_id').eq('user_id', user.id).single();
            if (linkError || !ngoUserLink) throw new Error('Your NGO account is not properly configured.');

            const ngoId = ngoUserLink.ngo_id;

            // Fetch projects assigned to this NGO through project_ngos junction table
            const { data: projectNgos, error: projectNgosError } = await supabase
                .from('project_ngos')
                .select(`
                    project_id,
                    projects (
                        id, name, summary
                    )
                `)
                .eq('ngo_id', ngoId)
                .in('status', ['accepted', 'pending', 'changes_requested', 'pre_start', 'active']);

            if (projectNgosError) throw new Error('Failed to fetch projects.');

            const safeProjects = (projectNgos || [])
                .filter((pn: any) => pn.projects !== null && pn.projects !== undefined)
                .map((pn: any) => ({
                    id: pn.projects.id,
                    title: pn.projects.name || 'Untitled Project',
                    goal: pn.projects.summary || ''
                }));

            setProjects(safeProjects);
            const projectIds = safeProjects.map((p: any) => p.id);

            if (projectIds.length > 0) {
                // Fetch metrics for all projects from project_metrics_progress (for current values)
                const { data: metricsData, error: metricsError } = await supabase
                    .from('project_metrics_progress')
                    .select('*')
                    .in('project_id', projectIds);
                if (metricsError) throw new Error('Failed to load project metrics.');

                // Also fetch project_metrics to get IDs for quarterly_progress foreign key
                const { data: metricsDefData } = await supabase
                    .from('project_metrics')
                    .select('id, project_id, metric_name')
                    .in('project_id', projectIds);

                // Merge: add project_metrics.id to each metric
                const mergedMetrics = (metricsData || []).map((progressMetric: any) => {
                    const metricDef = metricsDefData?.find(
                        (m: any) => m.project_id === progressMetric.project_id &&
                            m.metric_name === progressMetric.metric_name
                    );
                    return {
                        ...progressMetric,
                        metric_definition_id: metricDef?.id || null // ID from project_metrics
                    };
                });
                setMetrics(mergedMetrics);

                // Fetch progress records
                const { data: progressData, error: progressError } = await supabase
                    .from('quarterly_progress')
                    .select('*')
                    .in('project_id', projectIds);
                if (progressError) throw new Error('Failed to load progress records.');
                setProgressRecords(progressData || []);
            }
        } catch (err: any) {
            setError(err.message || 'An unexpected error occurred.');
        } finally {
            setLoading(false);
        }
    }, [user.id]);

    useEffect(() => {
        if (user?.id) fetchData();
    }, [user.id, fetchData]);

    const getProgressForQuarter = (metricId: string, quarter: string) => {
        const { year } = getFinancialYearInfo();
        return progressRecords.find(p => p.metric_id === metricId && p.quarter === quarter && p.year === year);
    };

    const handleOpenProgressModal = (metric: Metric) => {
        setEditingMetric(metric);
        const { quarter } = getFinancialYearInfo();
        const existingRecord = getProgressForQuarter(metric.id, quarter);
        setProgressForm({
            quarter: quarter,
            achieved_value: String(existingRecord?.achieved_value || ''),
            notes: existingRecord?.notes || ''
        });
        setShowProgressModal(true);
    };

    const handleCloseModals = () => {
        setShowProgressModal(false);
        setEditingMetric(null);
        setFeedback('');
    };

    const handleProgressFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        if (name === 'quarter' && editingMetric) {
            const existingRecord = getProgressForQuarter(editingMetric.id, value);
            setProgressForm({
                quarter: value,
                achieved_value: String(existingRecord?.achieved_value || ''),
                notes: existingRecord?.notes || ''
            });
        } else {
            setProgressForm(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleProgressUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingMetric) return;
        setSubmitting(true);
        const { year } = getFinancialYearInfo();

        // Use metric_definition_id (from project_metrics) for quarterly_progress.metric_id foreign key
        const metricId = (editingMetric as any).metric_definition_id || editingMetric.id;
        if (!metricId) {
            setFeedback('Error: Metric does not have a corresponding project_metrics.id');
            setSubmitting(false);
            return;
        }

        const { error } = await supabase.from('quarterly_progress').upsert({
            project_id: editingMetric.project_id,
            metric_id: metricId, // Use ID from project_metrics (foreign key requirement)
            quarter: progressForm.quarter,
            year: year,
            achieved_value: Number(progressForm.achieved_value),
            notes: progressForm.notes,
            submitted_by: user.id,
        }, { onConflict: 'project_id,metric_id,quarter,year' });

        if (error) {
            setFeedback(`Error: ${error.message}`);
        } else {
            setFeedback('Progress updated successfully!');
            await fetchData();
            setTimeout(handleCloseModals, 1500);
        }
        setSubmitting(false);
    };

    if (loading) return <div className="loading-container"><div className="spinner"></div></div>;
    if (error) return <div className="error-container">Error: {error}</div>;

    const { quarter: currentQuarter, year: currentFY } = getFinancialYearInfo();
    const quarters = ['Q1', 'Q2', 'Q3', 'Q4'];

    // Group metrics by project for display
    const projectsWithMetrics = projects.map(project => ({
        ...project,
        metrics: metrics.filter(m => m.project_id === project.id)
    })).filter(p => p.metrics.length > 0);

    return (
        <div className="page-content">
            <div className="table-card">
                <div className="table-card-header">
                    <div>
                        <h3>Project Progress Tracking</h3>
                        <p style={{ fontSize: '14px', color: '#6b7280', marginTop: '4px' }}>
                            Track quarterly progress for each project metric
                        </p>
                    </div>
                    {projects.length > 1 && (
                        <div className="filter-group">
                            <label>Filter by Project:</label>
                            <select
                                value={selectedProject}
                                onChange={(e) => setSelectedProject(e.target.value)}
                                style={{ minWidth: '200px' }}
                            >
                                <option value="">All Projects</option>
                                {projects.map(p => (
                                    <option key={p.id} value={p.id}>{p.title}</option>
                                ))}
                            </select>
                        </div>
                    )}
                </div>
                <div className="table-card-body">
                    {projectsWithMetrics.length === 0 ? (
                        <div className="empty-state">
                            <div className="empty-state-illustration">📊</div>
                            <div className="mb-2 font-bold">No Metrics Defined</div>
                            <div>Contact the company to add metrics to your projects.</div>
                        </div>
                    ) : (
                        <>
                            {projectsWithMetrics.map(project => {
                                // Only show project if it matches the filter (or no filter is set)
                                if (selectedProject && project.id !== selectedProject) return null;

                                return (
                                    <div key={project.id} className="project-section">
                                        <div className="project-header">
                                            <h4>{project.title}</h4>
                                            <p>{project.goal}</p>
                                        </div>
                                        <div className="table-container">
                                            <table className="table">
                                                <thead>
                                                    <tr>
                                                        <th>Metric</th>
                                                        <th>Target</th>
                                                        <th>Baseline</th>
                                                        {quarters.map(q => <th key={q}>{q} Achieved</th>)}
                                                        <th>Total Achieved</th>
                                                        <th style={{ minWidth: '150px' }}>Progress</th>
                                                        <th>Actions</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {project.metrics.map(metric => {
                                                        const hasCurrentRecord = progressRecords.some(
                                                            p => p.metric_id === metric.id && p.quarter === currentQuarter && p.year === currentFY
                                                        );
                                                        const quarterlyAchieved = quarters.map(q =>
                                                            progressRecords
                                                                .filter(p => p.metric_id === metric.id && p.quarter === q && p.year === currentFY)
                                                                .reduce((sum, p) => sum + p.achieved_value, 0)
                                                        );
                                                        const totalAchieved = quarterlyAchieved.reduce((sum, val) => sum + val, 0);
                                                        return (
                                                            <tr key={metric.id}>
                                                                <td className="font-medium">{metric.metric_name}</td>
                                                                <td>{metric.target_value.toLocaleString('en-IN')} {metric.unit}</td>
                                                                <td>{metric.baseline_value.toLocaleString('en-IN')}</td>
                                                                {quarterlyAchieved.map((val, i) => (
                                                                    <td key={i}>{val.toLocaleString('en-IN')}</td>
                                                                ))}
                                                                <td><strong>{totalAchieved.toLocaleString('en-IN')}</strong></td>
                                                                <td><ProgressBar value={totalAchieved} max={metric.target_value} /></td>
                                                                <td>
                                                                    <button
                                                                        className={`btn btn-xs ${hasCurrentRecord ? 'btn-success' : 'btn-primary'}`}
                                                                        onClick={() => handleOpenProgressModal(metric)}
                                                                    >
                                                                        {hasCurrentRecord ? 'Update' : 'Add'}
                                                                    </button>
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                );
                            })}
                        </>
                    )}
                </div>
            </div>

            {/* MODAL: Update Progress */}
            {showProgressModal && editingMetric && (
                <div className="modal-overlay" onClick={handleCloseModals}>
                    <div className="modal" onClick={e => e.stopPropagation()}>
                        <h3>Update Progress</h3>
                        <p className="modal-subtitle">{editingMetric.metric_name}</p>
                        <div style={{
                            padding: '12px',
                            background: '#f3f4f6',
                            borderRadius: '6px',
                            marginBottom: '20px',
                            fontSize: '14px'
                        }}>
                            <div><strong>Target:</strong> {editingMetric.target_value.toLocaleString('en-IN')} {editingMetric.unit}</div>
                            <div style={{ marginTop: '4px' }}>
                                <strong>Baseline:</strong> {editingMetric.baseline_value.toLocaleString('en-IN')} {editingMetric.unit}
                            </div>
                        </div>
                        <form onSubmit={handleProgressUpdate}>
                            <div className="form-group">
                                <label>Quarter</label>
                                <select name="quarter" value={progressForm.quarter} onChange={handleProgressFormChange} required>
                                    <option value="Q1">Q1 (Apr - Jun)</option>
                                    <option value="Q2">Q2 (Jul - Sep)</option>
                                    <option value="Q3">Q3 (Oct - Dec)</option>
                                    <option value="Q4">Q4 (Jan - Mar)</option>
                                </select>
                            </div>
                            <div className="form-group">
                                <label>Achieved Value ({editingMetric.unit})</label>
                                <input
                                    type="number"
                                    name="achieved_value"
                                    value={progressForm.achieved_value}
                                    onChange={handleProgressFormChange}
                                    placeholder={`e.g., 50 ${editingMetric.unit}`}
                                    required
                                />
                            </div>
                            <div className="form-group full-width">
                                <label>Notes (Optional)</label>
                                <textarea
                                    name="notes"
                                    value={progressForm.notes}
                                    onChange={handleProgressFormChange}
                                    rows={3}
                                    placeholder="Add any relevant notes about this progress update..."
                                ></textarea>
                            </div>
                            <div className="form-actions">
                                <span className="form-feedback">{feedback}</span>
                                <button type="button" className="btn btn-secondary" onClick={handleCloseModals}>Cancel</button>
                                <button type="submit" className="btn btn-success" disabled={submitting}>
                                    {submitting ? 'Saving...' : 'Save Progress'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <style>{`
                .project-section {
                    margin-bottom: 40px;
                }
                .project-section:last-child {
                    margin-bottom: 0;
                }
                .project-header {
                    padding: 16px 20px;
                    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    color: white;
                    border-radius: 8px 8px 0 0;
                    margin-bottom: 0;
                }
                .project-header h4 {
                    margin: 0 0 8px 0;
                    font-size: 1.25rem;
                    font-weight: 600;
                }
                .project-header p {
                    margin: 0;
                    font-size: 0.875rem;
                    opacity: 0.9;
                }
                .table-container {
                    border: 1px solid #e5e7eb;
                    border-top: none;
                    border-radius: 0 0 8px 8px;
                    overflow-x: auto;
                }
                .flex {
                    display: flex;
                }
                .items-center {
                    align-items: center;
                }
                .space-x-2 > * + * {
                    margin-left: 8px;
                }
                .w-full {
                    width: 100%;
                }
                .bg-gray-200 {
                    background-color: #e5e7eb;
                }
                .rounded-full {
                    border-radius: 9999px;
                }
                .h-2-5 {
                    height: 10px;
                }
                .text-sm {
                    font-size: 0.875rem;
                }
                .font-medium {
                    font-weight: 500;
                }
                .text-gray-600 {
                    color: #4b5563;
                }
                .text-red-600 {
                    color: #dc2626;
                }
                .empty-state {
                    text-align: center;
                    padding: 64px 24px;
                }
                .empty-state-illustration {
                    font-size: 64px;
                    margin-bottom: 16px;
                }
                .mb-2 {
                    margin-bottom: 8px;
                }
                .font-bold {
                    font-weight: 600;
                    font-size: 1.125rem;
                }
                .filter-group {
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                }
                .filter-group label {
                    font-size: 0.875rem;
                    font-weight: 500;
                    color: #555;
                }
                .loading-container {
                    display: flex;
                    justify-content: center;
                    align-items: center;
                    min-height: 400px;
                }
                .spinner {
                    border: 4px solid #f3f4f6;
                    border-top: 4px solid #3b82f6;
                    border-radius: 50%;
                    width: 40px;
                    height: 40px;
                    animation: spin 1s linear infinite;
                }
                @keyframes spin {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                }
                .error-container {
                    padding: 24px;
                    background: #fef2f2;
                    border: 1px solid #fecaca;
                    color: #dc2626;
                    border-radius: 8px;
                    text-align: center;
                }
            `}</style>
        </div>
    );
};

export default NGOProgress;
