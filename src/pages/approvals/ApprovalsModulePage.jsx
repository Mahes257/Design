import { useState } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  Breadcrumb,
  Button,
  Modal,
  ModuleTabs,
  PageHeader,
  PageLayout,
} from '../../components/common';
import { DASHBOARD, MODULES, findModuleTab, normalizePath } from '../../config/navigation';
import { useApprovals } from '../../context/ApprovalsContext';
import ReviewRegisterTab from './ReviewRegisterTab';
import EngineeringReviewTab from './EngineeringReviewTab';
import ManufacturingReviewTab from './ManufacturingReviewTab';
import ReleaseHistoryTab from './ReleaseHistoryTab';

const MODULE = MODULES.find((module) => module.key === 'approvals');

export default function ApprovalsModulePage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { resetApprovals } = useApprovals();
  const [resetOpen, setResetOpen] = useState(false);
  const tab = findModuleTab(MODULE, pathname);
  if (!tab) return <Navigate to={MODULE.base} replace />;

  const isBaseTab = normalizePath(pathname) === MODULE.base;

  return (
    <PageLayout
      breadcrumb={
        <Breadcrumb
          items={[
            { label: 'Dashboard', to: DASHBOARD.path },
            isBaseTab ? { label: MODULE.label } : { label: MODULE.label, to: MODULE.base },
            ...(isBaseTab ? [] : [{ label: tab.label }]),
          ]}
        />
      }
      header={
        <PageHeader
          icon={MODULE.icon}
          title={MODULE.label}
          subtitle={MODULE.description}
          actions={
            <div className="approvals-detail-actions">
              <Button variant="secondary" icon={RotateCcw} onClick={() => setResetOpen(true)}>Reset Seed Data</Button>
              <Button icon={Plus} onClick={() => navigate('/design-review/new')}>
                New Review
              </Button>
            </div>
          }
        />
      }
      tabs={isBaseTab ? undefined : <ModuleTabs module={MODULE} activeTab={tab} />}
    >
      {tab.key === 'review-register' && <ReviewRegisterTab />}
      {tab.key === 'engineering-review' && <EngineeringReviewTab />}
      {tab.key === 'manufacturing-review' && <ManufacturingReviewTab />}
      {tab.key === 'release-history' && <ReleaseHistoryTab />}

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset Design Review & Approval data"
        subtitle="Restore the 12 seeded reviews"
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setResetOpen(false)}>Cancel</Button>
            <Button icon={RotateCcw} onClick={() => { resetApprovals(); setResetOpen(false); }}>Reset Seed Data</Button>
          </>
        }
      >
        <p className="approvals-note">This replaces every local review, decision, comment, checklist update, resubmission and release record with the original mock dataset. Other modules are not changed.</p>
      </Modal>
    </PageLayout>
  );
}
