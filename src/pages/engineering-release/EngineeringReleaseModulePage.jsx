import { GitPullRequest, ListChecks, Plus, ShieldCheck } from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  Breadcrumb,
  Button,
  KpiGrid,
  ModuleTabs,
  PageHeader,
  PageLayout,
  StatCard,
} from '../../components/common';
import { DASHBOARD, MODULES, findModuleTab, normalizePath } from '../../config/navigation';
import { useEngineeringRelease } from '../../context/EngineeringReleaseContext';
import ChangeRegisterTab from './ChangeRegisterTab';
import EcrEcoTab from './EcrEcoTab';
import EngineeringReleaseTab from './EngineeringReleaseTab';

const MODULE = MODULES.find((module) => module.key === 'engineering-release');

export default function EngineeringReleaseModulePage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { stats } = useEngineeringRelease();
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
              <Button icon={Plus} onClick={() => navigate(`${MODULE.base}?new=1`)}>
                New ECR
              </Button>
            </div>
          }
        />
      }
      tabs={<ModuleTabs module={MODULE} activeTab={tab} />}
    >
      <KpiGrid className="approvals-kpi-grid">
        <StatCard icon={GitPullRequest} label="Open ECRs / ECOs" value={String(stats.open)} sub="Changes still in the controlled workflow" tone="orange" />
        <StatCard icon={ListChecks} label="ECO Review Queue" value={String(stats.pendingEcoReview)} sub="Awaiting an explicit ECO decision" tone="blue" />
        <StatCard icon={ShieldCheck} label="Ready for Release" value={String(stats.ready)} sub="Approved and revision-updated" tone="teal" />
        <StatCard icon={ShieldCheck} label="Closed Changes" value={String(stats.closed)} sub="Revision implementation complete" tone="emerald" />
      </KpiGrid>

      {tab.key === 'ecr-register' && <ChangeRegisterTab />}
      {tab.key === 'eco-management' && <EcrEcoTab />}
      {tab.key === 'revision-release-history' && <EngineeringReleaseTab />}
    </PageLayout>
  );
}
