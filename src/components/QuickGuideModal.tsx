import React, { useEffect } from 'react';

interface QuickGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  userRole: string | null;
  hasGanttAccess?: boolean;
  hasCsrAccess?: boolean;
}

interface GuideStep {
  title: string;
  description: string;
}

const getGuideContent = (
  userRole: string | null,
  hasCsrAccess?: boolean,
  hasGanttAccess?: boolean
): { heading: string; subtitle: string; steps: GuideStep[] } => {
  const role = (userRole || '').toLowerCase();

  if (role === 'admin' || role === 'super_admin') {
    return {
      heading: 'Admin Quick Guide',
      subtitle: 'How to view clients, manage compliance checklists, and switch trackers.',
      steps: [
        {
          title: '1. Open a Client Dashboard',
          description: 'On the Clients tab, search or click any company card to view its CSR workspace (use the yellow "Back to Admin" button anytime to return).'
        },
        {
          title: '2. Manage Compliance Checklist Templates',
          description: 'Switch to the Compliance Checklist tab to add, edit, reorder, or upload guideline templates used across companies and NGOs.'
        },
        {
          title: '3. Open Progress Tracker (Gantt / MOM / Time Log)',
          description: 'Click "App Switcher" in the top bar and open Progress Tracker to manage client timelines, MOM action items, time logs, and expenses.'
        }
      ]
    };
  }

  if (role === 'ngo') {
    return {
      heading: 'NGO Partner Quick Guide',
      subtitle: 'What each section in the top menu does.',
      steps: [
        {
          title: 'Dashboard',
          description: 'Overview of your assigned projects, pending compliance items, and recent fund/impact activity.'
        },
        {
          title: 'Projects',
          description: 'Review assigned CSR projects, accept invitations, and update project progress.'
        },
        {
          title: 'Compliance',
          description: 'Upload required NGO documents and respond to company document requests.'
        },
        {
          title: 'Finance',
          description: 'Submit tranche fund requests, upload receipts/UCs, and track approved disbursements.'
        },
        {
          title: 'Impact',
          description: 'Submit KPI progress updates and attach evidence for completed activities.'
        }
      ]
    };
  }

  const clientSteps: GuideStep[] = [
    {
      title: 'Dashboard',
      description: 'Live summary of your CSR mandate, budget utilization, NGO progress, and KPI metrics.'
    },
    {
      title: 'Company',
      description: 'Review corporate financials, entities, foundation contributions, and admin expenses.'
    },
    {
      title: 'Programs',
      description: 'Create CSR projects, invite NGO partners, assign programs, and review submissions.'
    },
    {
      title: 'Compliance',
      description: 'Track company, entity, and NGO compliance documents, due dates, and approvals.'
    },
    {
      title: 'Finance & Impact',
      description: 'Approve NGO fund requests/disbursements under Finance, and track KPI outcomes under Impact.'
    }
  ];

  if (hasCsrAccess && hasGanttAccess) {
    clientSteps.push({
      title: 'App Switcher (Progress Tracker)',
      description: 'Use "App Switcher" in the top right anytime to switch between this CSR Platform and your Gantt Progress Tracker.'
    });
  }

  return {
    heading: 'Company Workspace Quick Guide',
    subtitle: 'A simple overview of what each menu item does.',
    steps: clientSteps
  };
};

const QuickGuideModal: React.FC<QuickGuideModalProps> = ({
  isOpen,
  onClose,
  userRole,
  hasGanttAccess,
  hasCsrAccess
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const { heading, subtitle, steps } = getGuideContent(userRole, hasCsrAccess, hasGanttAccess);

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-guide-title"
      style={{ zIndex: 2000 }}
    >
      <div
        className="modal"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '580px',
          width: '92%',
          maxHeight: '85vh',
          overflowY: 'auto',
          padding: '1.75rem',
          borderRadius: '14px',
          fontFamily: "'Philosopher', sans-serif"
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: '1rem',
            paddingBottom: '1rem',
            marginBottom: '1rem',
            borderBottom: '1px solid #e2e8f0'
          }}
        >
          <div>
            <h2
              id="quick-guide-title"
              style={{ margin: 0, fontSize: '1.25rem', fontWeight: 700, color: '#0f172a' }}
            >
              {heading}
            </h2>
            <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.88rem', color: '#64748b' }}>
              {subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            style={{
              background: '#f1f5f9',
              border: 'none',
              borderRadius: '8px',
              width: '32px',
              height: '32px',
              cursor: 'pointer',
              fontSize: '1rem',
              color: '#475569',
              flexShrink: 0
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ display: 'grid', gap: '0.75rem' }}>
          {steps.map((step) => (
            <div
              key={step.title}
              style={{
                padding: '0.85rem 1rem',
                borderRadius: '10px',
                background: '#f8fafc',
                border: '1px solid #e2e8f0'
              }}
            >
              <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#0f172a', marginBottom: '0.2rem' }}>
                {step.title}
              </div>
              <div style={{ fontSize: '0.85rem', color: '#475569', lineHeight: 1.5 }}>
                {step.description}
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};

export default QuickGuideModal;
