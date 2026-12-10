import { useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  GitBranch,
  Layers,
  Users,
  Wrench,
} from 'lucide-react';
import {
  applyReportFilters,
  formatReportDate,
  formatReportNumber,
  seriesFromCounts,
  statusSeries,
} from '../../data/reportingAnalyticsData';
import { AnimatedBars, AnimatedDonut, AnimatedHBars, AnimatedLineChart, AnimatedStackedBars } from './DashboardCharts';
import {
  DataNote,
  MissingValue,
  ReferenceLink,
  ReportCard,
  ReportEmpty,
  StatusCell,
} from './ReportUi';
import {
  ReportDrill,
  ReportKpiGrid,
  ReportSectionHead,
  monthlyBuckets,
  useReportDrill,
} from './ReportVisuals';

function countRows(rows, accessor) {
  const counts = new Map();
  rows.forEach((row) => {
    const value = typeof accessor === 'function' ? accessor(row) : row?.[accessor];
    if (value == null || value === '') return;
    counts.set(value, (counts.get(value) || 0) + 1);
  });
  return seriesFromCounts(counts);
}

function aggregate(rows, key, initial, update) {
  const map = new Map();
  rows.forEach((row) => {
    const value = typeof key === 'function' ? key(row) : row?.[key];
    if (!value) return;
    const current = map.get(value) || { ...initial, rowKey: value };
    update(current, row);
    map.set(value, current);
  });
  return [...map.values()];
}

const REVIEW_STAGES = ['Approved', 'Pending', 'Under Review', 'Changes Requested', 'Rejected', 'Not Submitted', 'Not Required'];

const REVIEW_ACCESSORS = {
  status: (row) => row.status,
  project: (row) => row.projectName,
  reviewer: (row) => (row.ownerNames || []).length ? row.ownerNames : [row.engineeringReviewer, row.manufacturingReviewer],
  month: (row) => String(row.submittedAt || '').slice(0, 7),
};

export function ReviewApprovalTab({ model, filters }) {
  const rows = useMemo(
    () => applyReportFilters(model.reviews, filters, {
      dateKey: 'submittedAt',
      statusKey: 'status',
      revisionKey: 'designRevision',
      stageKey: 'currentStage',
      ownerKey: (row) => row.ownerNames,
      departmentKey: 'department',
    }),
    [model.reviews, filters],
  );
  const { drill, drillRows, open, clear } = useReportDrill(rows, REVIEW_ACCESSORS);

  const statusData = statusSeries(rows, 'status');
  const stageRows = [
    { key: 'engineering', label: 'Engineering Review', values: REVIEW_STAGES.map((status) => rows.filter((row) => row.engineeringStatus === status).length) },
    { key: 'manufacturing', label: 'Manufacturing Review', values: REVIEW_STAGES.map((status) => rows.filter((row) => row.manufacturingStatus === status).length) },
    { key: 'client', label: 'Client Approval', values: REVIEW_STAGES.map((status) => rows.filter((row) => row.clientApprovalStatus === status).length) },
  ].filter((row) => row.values.some(Boolean));
  const stageSeries = REVIEW_STAGES.map((status, index) => ({
    key: status,
    label: status,
    color: ['#16A34A', '#D97706', '#7C3AED', '#EA580C', '#DC2626', '#0891B2', '#64748B'][index],
  }));

  const reviewerMap = new Map();
  rows.forEach((row) => {
    [...new Set(row.ownerNames || [])].forEach((reviewer) => {
      reviewerMap.set(reviewer, (reviewerMap.get(reviewer) || 0) + 1);
    });
  });
  const reviewerData = seriesFromCounts(reviewerMap, { keyPrefix: 'reviewer' }).sort((left, right) => right.value - left.value);

  const monthData = monthlyBuckets(rows, 'submittedAt');
  const trendRows = monthData.map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    values: [bucket.value],
    meta: `${bucket.value} review submission${bucket.value === 1 ? '' : 's'}`,
  }));

  const pending = rows.filter((row) => !['Released', 'Rejected', 'Draft'].includes(row.status)).length;
  const released = rows.filter((row) => row.status === 'Released').length;
  const decided = rows.filter((row) => row.turnaroundDays != null);
  const averageTurnaround = decided.length
    ? Math.round(decided.reduce((sum, row) => sum + row.turnaroundDays, 0) / decided.length)
    : 0;
  const longWaiting = rows.filter((row) => !['Released', 'Rejected'].includes(row.status) && (row.waitingDays || 0) > 30).length;

  const columns = [
    { key: 'id', label: 'Review reference', render: (row) => <ReferenceLink to={`/design-review/review/${row.id}`}>{row.id}</ReferenceLink> },
    { key: 'projectName', label: 'Project' },
    { key: 'designNumber', label: 'Design' },
    { key: 'designRevision', label: 'Design revision' },
    { key: 'deliverableNumber', label: 'Deliverable' },
    { key: 'engineeringReviewer', label: 'Engineering reviewer' },
    { key: 'manufacturingReviewer', label: 'Manufacturing reviewer' },
    { key: 'clientReviewer', label: 'Client approval' },
    { key: 'status', label: 'Review status', render: (row) => <StatusCell status={row.status} /> },
    { key: 'engineeringStatus', label: 'Engineering status', render: (row) => <StatusCell status={row.engineeringStatus} /> },
    { key: 'manufacturingStatus', label: 'Manufacturing status', render: (row) => <StatusCell status={row.manufacturingStatus} /> },
    { key: 'clientApprovalStatus', label: 'Client status', render: (row) => <StatusCell status={row.clientApprovalStatus} /> },
    { key: 'finalApprovalStatus', label: 'Final approval', render: (row) => <StatusCell status={row.finalApprovalStatus} /> },
    { key: 'reviewDate', label: 'Review date', render: (row) => formatReportDate(row.reviewDate) },
    { key: 'decisionDate', label: 'Decision date', render: (row) => <MissingValue>{formatReportDate(row.decisionDate, 'Not decided')}</MissingValue> },
    {
      key: 'turnaroundDays',
      label: 'Turnaround',
      align: 'right',
      render: (row) => row.turnaroundDays == null ? <MissingValue>Open {row.waitingDays ?? '—'} day(s)</MissingValue> : `${row.turnaroundDays} day(s)`,
      exportValue: (row) => row.turnaroundDays == null ? `Open ${row.waitingDays ?? ''} day(s)` : `${row.turnaroundDays} day(s)`,
    },
    {
      key: 'pendingActions',
      label: 'Pending actions',
      render: (row) => row.pendingActions.length ? row.pendingActions.join('; ') : 'None recorded',
      exportValue: (row) => row.pendingActions.join('; ') || 'None recorded',
    },
    { key: 'releaseReadiness', label: 'Release readiness', render: (row) => <StatusCell status={row.releaseReadiness} /> },
    { key: 'remarks', label: 'Latest remarks' },
  ];

  return (
    <div className="rdash">
      <ReportKpiGrid
        items={[
          { key: 'total', label: 'Reviews in scope', value: rows.length, sub: 'Filtered Module 11 records', icon: FileText, tone: 'teal', onClick: clear },
          { key: 'pending', label: 'Pending reviews', value: pending, sub: 'Not released, rejected or draft', icon: Clock, tone: 'amber' },
          { key: 'released', label: 'Released', value: released, sub: 'Review status Released', icon: CheckCircle2, tone: 'emerald', onClick: () => open('status', 'Released') },
          { key: 'rejected', label: 'Rejected / changes', value: rows.filter((row) => ['Rejected', 'Changes Requested'].includes(row.status)).length, sub: 'Actual negative decisions', icon: AlertTriangle, tone: 'red' },
          { key: 'waiting', label: 'Waiting over 30 days', value: longWaiting, sub: 'Open reviews with elapsed time above 30 days', icon: Clock, tone: 'purple' },
          { key: 'turnaround', label: 'Average turnaround', value: averageTurnaround, sub: `Days, from ${decided.length} decided review(s)`, icon: CheckCircle2, tone: 'blue' },
        ]}
      />

      <section className="rdash-section" aria-label="Review and approval analytics">
        <ReportSectionHead title="Review and approval analytics" note="Status mix, reviewer workload, stage states and submission months. Click a segment to see the records." />
        <div className="rdash-grid rdash-grid-3">
          <ReportCard className="rdash-card" title="Review status" subtitle="Overall Module 11 workflow status in the current scope.">
            {statusData.length ? (
              <AnimatedDonut
                data={statusData}
                centerLabel="Reviews"
                ariaLabel="Review status distribution"
                onSelect={(item) => open('status', item.label)}
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card" title="Reviewer workload" subtitle="Reviews assigned to each recorded reviewer.">
            {reviewerData.length ? (
              <AnimatedHBars
                data={reviewerData}
                ariaLabel="Reviewer workload"
                onSelect={(item) => open('reviewer', item.label)}
              />
            ) : <ReportEmpty title="No reviewer workload" message="No review in this scope records a reviewer." />}
          </ReportCard>

          <ReportCard className="rdash-card" title="Reviews by project" subtitle="Actual review records grouped by linked project.">
            {countRows(rows, 'projectName').length ? (
              <AnimatedBars
                data={countRows(rows, 'projectName').slice(0, 8)}
                ariaLabel="Reviews by project"
                onSelect={(item) => open('project', item.label)}
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card rdash-card-wide" title="Review submissions by month" subtitle="Reviews by their recorded submission month. Only months with records appear.">
            {trendRows.length ? (
              <AnimatedLineChart
                rows={trendRows}
                series={[{ key: 'reviews', label: 'Review submissions', color: '#7C3AED' }]}
                ariaLabel="Review submissions by month"
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card rdash-card-wide" title="Approval stage status" subtitle="Engineering, manufacturing and client stage states. Not Required is a real source state.">
            {stageRows.length ? (
              <AnimatedStackedBars
                rows={stageRows}
                series={stageSeries}
                ariaLabel="Approval stage status"
              />
            ) : <ReportEmpty />}
          </ReportCard>
        </div>
      </section>

      <ReportDrill
        title="Engineering review and approval report"
        subtitle="Source: Module 11 review records with exact design revision, stage reviewers, decisions and controlled release."
        columns={columns}
        rows={drillRows}
        filename="module14-review-approval.csv"
        ariaLabel="Engineering review and approval report"
        filterLabel={drill?.label}
        onClearFilter={clear}
      />

      <DataNote>
        Turnaround is calculated only from actual submitted and decided dates. Open reviews show elapsed days, not a forecast. Final approval and release readiness are taken from the stored final approval and release records; no approval is inferred.
      </DataNote>
    </div>
  );
}

const CHANGE_ACCESSORS = {
  status: (row) => row.status,
  type: (row) => row.changeType,
  impact: (row) => row.impactLevel,
  month: (row) => String(row.createdDate || '').slice(0, 7),
};

export function EngineeringChangeTab({ model, filters }) {
  const rows = useMemo(
    () => applyReportFilters(model.changes, filters, {
      dateKey: 'createdDate',
      statusKey: 'status',
      approvalKey: 'approvalStatus',
      revisionKey: 'affectedRevision',
      typeKey: 'changeType',
      ownerKey: 'owner',
      openKey: 'closureStatus',
      departmentKey: 'department',
    }),
    [model.changes, filters],
  );
  const { drill, drillRows, open, clear } = useReportDrill(rows, CHANGE_ACCESSORS);

  const statusData = statusSeries(rows, 'status');
  const typeData = statusSeries(rows, 'changeType');
  const impactData = statusSeries(rows, 'impactLevel');
  const visibleIds = new Set(rows.map((row) => row.rowKey));
  const historyRows = model.changeHistory.filter((row) => visibleIds.has(row.changeId));

  const createdMonths = monthlyBuckets(rows, 'createdDate');
  const closedMonths = monthlyBuckets(rows, 'closedDate');
  const monthKeys = [...new Set([...createdMonths.map((row) => row.key), ...closedMonths.map((row) => row.key)])].sort();
  const activityRows = monthKeys.map((month) => ({
    key: month,
    label: createdMonths.find((row) => row.key === month)?.label || closedMonths.find((row) => row.key === month)?.label || month,
    values: [
      createdMonths.find((row) => row.key === month)?.value || 0,
      closedMonths.find((row) => row.key === month)?.value || 0,
    ],
  }));

  const rejected = rows.filter((row) => String(row.status).toLowerCase().includes('rejected') || row.approvalStatus === 'Rejected').length;
  const closed = rows.filter((row) => row.closureStatus === 'Closed').length;

  const columns = [
    { key: 'rowKey', label: 'Change number', render: (row) => row.changeType === 'ECR' ? <ReferenceLink to="/engineering-release/ecr-eco">{row.id}</ReferenceLink> : <span>{row.id}</span> },
    { key: 'changeType', label: 'Type', render: (row) => <StatusCell status={row.changeType} /> },
    { key: 'projectName', label: 'Project' },
    { key: 'designNumber', label: 'Design' },
    { key: 'affectedRevision', label: 'Affected revision' },
    { key: 'changeReason', label: 'Change reason' },
    { key: 'requestedBy', label: 'Requested by' },
    { key: 'approvalStatus', label: 'Approval status', render: (row) => <StatusCell status={row.approvalStatus} /> },
    { key: 'implementationStatus', label: 'Implementation', render: (row) => <StatusCell status={row.implementationStatus} /> },
    { key: 'verificationStatus', label: 'Verification', render: (row) => <StatusCell status={row.verificationStatus} /> },
    { key: 'closureStatus', label: 'Closure', render: (row) => <StatusCell status={row.closureStatus} /> },
    { key: 'impactLevel', label: 'Impact' },
    { key: 'createdDate', label: 'Created', render: (row) => formatReportDate(row.createdDate) },
    { key: 'closedDate', label: 'Closed', render: (row) => <MissingValue>{formatReportDate(row.closedDate, 'Not recorded')}</MissingValue> },
    { key: 'sourceEcrId', label: 'Source ECR', render: (row) => row.sourceEcrId || <MissingValue>Not applicable</MissingValue> },
  ];

  const historyColumns = [
    { key: 'changeId', label: 'Change' },
    { key: 'action', label: 'Action' },
    { key: 'stage', label: 'Stage' },
    { key: 'by', label: 'By' },
    { key: 'at', label: 'At', render: (row) => formatReportDate(row.at) },
    { key: 'statusAfter', label: 'Status after', render: (row) => row.statusAfter ? <StatusCell status={row.statusAfter} /> : <MissingValue /> },
  ];

  return (
    <div className="rdash">
      <ReportKpiGrid
        items={[
          { key: 'total', label: 'Engineering changes', value: rows.length, sub: 'Actual ECR and ECO records', icon: GitBranch, tone: 'teal', onClick: clear },
          { key: 'open', label: 'Open changes', value: rows.filter((row) => row.closureStatus === 'Open').length, sub: 'Closure status Open', icon: Clock, tone: 'amber' },
          { key: 'review', label: 'Under review', value: rows.filter((row) => row.approvalStatus === 'Under Review' || row.approvalStatus === 'Pending').length, sub: 'Approval status under review or pending', icon: FileText, tone: 'purple' },
          { key: 'approved', label: 'Approved', value: rows.filter((row) => row.approvalStatus === 'Approved').length, sub: 'Recorded approval status', icon: CheckCircle2, tone: 'emerald' },
          { key: 'rejected', label: 'Rejected', value: rejected, sub: 'Recorded rejection', icon: AlertTriangle, tone: 'red' },
          { key: 'closed', label: 'Completed', value: closed, sub: 'Closure status Closed', icon: CheckCircle2, tone: 'blue' },
        ]}
      />

      <section className="rdash-section" aria-label="Engineering change analytics">
        <ReportSectionHead title="Engineering change analytics" note="Status, record type, impact level and monthly activity from the filtered change records." />
        <div className="rdash-grid rdash-grid-3">
          <ReportCard className="rdash-card" title="Change status" subtitle="Actual ECR and ECO status records; rejected records remain visible.">
            {statusData.length ? (
              <AnimatedDonut
                data={statusData}
                centerLabel="Changes"
                ariaLabel="Engineering change status"
                onSelect={(item) => open('status', item.label)}
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card" title="ECR and ECO records" subtitle="The two controlled record types are reported separately.">
            {typeData.length ? (
              <AnimatedDonut
                data={typeData}
                centerLabel="Records"
                ariaLabel="ECR and ECO distribution"
                onSelect={(item) => open('type', item.label)}
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card" title="Revision impact" subtitle="Impact level recorded on the change record.">
            {impactData.length ? (
              <AnimatedBars
                data={impactData}
                ariaLabel="Engineering change impact"
                onSelect={(item) => open('impact', item.label)}
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card rdash-card-wide" title="Monthly change activity" subtitle="Changes created and closed by recorded month.">
            {activityRows.length ? (
              <AnimatedLineChart
                rows={activityRows}
                series={[
                  { key: 'created', label: 'Created', color: '#075E54' },
                  { key: 'closed', label: 'Closed', color: '#16A34A' },
                ]}
                ariaLabel="Monthly engineering change activity"
              />
            ) : <ReportEmpty />}
          </ReportCard>
        </div>
      </section>

      <ReportDrill
        title="Engineering change report"
        subtitle="Source: Module 12 ECR and ECO records. ECR is conditional for a design; no Not Applicable placeholder is reported as a change."
        columns={columns}
        rows={drillRows}
        filename="module14-engineering-changes.csv"
        ariaLabel="Engineering change report"
        getRowId={(row) => row.rowKey}
        filterLabel={drill?.label}
        onClearFilter={clear}
      />

      <ReportDrill
        title="Change activity history"
        subtitle="Actual history events recorded by the engineering change workflow, limited to the filtered change records."
        columns={historyColumns}
        rows={historyRows}
        filename="module14-change-history.csv"
        ariaLabel="Engineering change history"
        getRowId={(row) => row.rowKey}
      />

      <DataNote>
        ECR and ECO totals are separate record counts. “Revision Updated” is an actual record status, not a verification claim. Verification and closed dates remain Not recorded where the source has no value. No change is treated as applicable unless an actual ECR/ECO record exists.
      </DataNote>
    </div>
  );
}

const MFG_ACCESSORS = {
  status: (row) => row.status,
  process: (row) => row.manufacturingProcess,
  department: (row) => row.department,
  month: (row) => String(row.recordDate || '').slice(0, 7),
};

export function ManufacturingTab({ model, filters }) {
  const rows = useMemo(
    () => applyReportFilters(model.manufacturing, filters, {
      dateKey: 'recordDate',
      statusKey: 'status',
      approvalKey: 'manufacturingReviewStatus',
      revisionKey: 'revision',
      ownerKey: (row) => [row.engineer, row.createdBy].filter(Boolean),
      handoverKey: 'handoverStatus',
      departmentKey: 'department',
    }),
    [model.manufacturing, filters],
  );
  const { drill, drillRows, open, clear } = useReportDrill(rows, MFG_ACCESSORS);

  const statusData = statusSeries(rows, 'status');
  const processData = countRows(rows, (row) => row.manufacturingProcess || 'Not recorded');
  const departmentData = countRows(rows, 'department');
  const monthData = monthlyBuckets(rows, 'recordDate');
  const trendRows = monthData.map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    values: [bucket.value],
    meta: `${bucket.value} definition${bucket.value === 1 ? '' : 's'}`,
  }));

  const handoverFilters = { ...filters, status: 'All', approval: 'All', revision: 'All', owner: 'All' };
  const handoverRows = useMemo(
    () => applyReportFilters(model.handovers, handoverFilters, {
      dateKey: 'createdAt',
      statusKey: 'status',
      handoverKey: 'handoverStatus',
      departmentKey: 'department',
    }),
    [model.handovers, handoverFilters],
  );
  const handoverStatus = statusSeries(handoverRows, 'status');

  const columns = [
    { key: 'rowKey', label: 'Definition', render: (row) => <ReferenceLink to={`/manufacturing-design/definition/${row.id}`}>{row.id}</ReferenceLink> },
    { key: 'name', label: 'Manufacturing definition' },
    { key: 'projectName', label: 'Project' },
    { key: 'designNumber', label: 'Design' },
    { key: 'itemNumber', label: 'Part / assembly' },
    { key: 'manufacturingProcess', label: 'Manufacturing process' },
    { key: 'inspectionRequirements', label: 'Inspection requirement' },
    { key: 'qualityRequirements', label: 'Quality requirement' },
    { key: 'processPlan', label: 'Process plan' },
    { key: 'workInstructions', label: 'Work instructions' },
    { key: 'manufacturingReviewStatus', label: 'Manufacturing review', render: (row) => <StatusCell status={row.manufacturingReviewStatus} /> },
    { key: 'handoverId', label: 'Production handover', render: (row) => row.handoverId ? <ReferenceLink to={`/design-handover/${row.handoverId}`}>{row.handoverId}</ReferenceLink> : <MissingValue>No handover</MissingValue> },
    { key: 'packageStatus', label: 'Package status', render: (row) => <StatusCell status={row.packageStatus} /> },
    { key: 'releaseStatus', label: 'Release status', render: (row) => <StatusCell status={row.releaseStatus} /> },
    { key: 'transferStatus', label: 'Transfer status', render: (row) => <StatusCell status={row.transferStatus} /> },
    { key: 'status', label: 'Definition status', render: (row) => <StatusCell status={row.status} /> },
  ];

  const handoverColumns = [
    { key: 'rowKey', label: 'Handover', render: (row) => <ReferenceLink to={`/design-handover/${row.id}`}>{row.id}</ReferenceLink> },
    { key: 'projectName', label: 'Project' },
    { key: 'designNumber', label: 'Design' },
    { key: 'designRevision', label: 'Revision' },
    { key: 'status', label: 'Handover status', render: (row) => <StatusCell status={row.status} /> },
    { key: 'packageStatus', label: 'Package', render: (row) => <StatusCell status={row.packageStatus} /> },
    { key: 'releaseStatus', label: 'Release', render: (row) => <StatusCell status={row.releaseStatus} /> },
    { key: 'transferId', label: 'Transfer', render: (row) => row.transferId ? <ReferenceLink to={`/transfers/${row.transferId}`}>{row.transferId}</ReferenceLink> : <MissingValue>No transfer</MissingValue> },
    { key: 'transferStatus', label: 'Transfer status', render: (row) => <StatusCell status={row.transferStatus} /> },
    { key: 'actualTransferDate', label: 'Actual transfer', render: (row) => <MissingValue>{formatReportDate(row.actualTransferDate, 'Not recorded')}</MissingValue> },
  ];

  return (
    <div className="rdash">
      <ReportKpiGrid
        items={[
          { key: 'total', label: 'Definitions', value: rows.length, sub: 'Filtered Module 08 definitions', icon: Wrench, tone: 'teal', onClick: clear },
          { key: 'draft', label: 'Draft', value: rows.filter((row) => row.status === 'Draft').length, sub: 'Definition status Draft', icon: FileText, tone: 'sky', onClick: () => open('status', 'Draft') },
          { key: 'progress', label: 'In progress', value: rows.filter((row) => ['In Preparation', 'In Progress', 'Under Review'].includes(row.status)).length, sub: 'In preparation / in progress / under review', icon: Clock, tone: 'blue' },
          { key: 'approved', label: 'Approved', value: rows.filter((row) => row.status === 'Approved').length, sub: 'Definition status Approved', icon: CheckCircle2, tone: 'emerald', onClick: () => open('status', 'Approved') },
          { key: 'released', label: 'Released', value: rows.filter((row) => row.status === 'Released').length, sub: 'Recorded definition status', icon: CheckCircle2, tone: 'teal', onClick: () => open('status', 'Released') },
          { key: 'handovers', label: 'Handovers', value: handoverRows.length, sub: `${handoverRows.filter((row) => row.releaseStatus === 'Released').length} released`, icon: Layers, tone: 'purple' },
        ]}
      />

      <section className="rdash-section" aria-label="Manufacturing analytics">
        <ReportSectionHead title="Manufacturing analytics" note="Definition status, process mix, department workload and monthly activity from the filtered records." />
        <div className="rdash-grid rdash-grid-3">
          <ReportCard className="rdash-card" title="Definition status" subtitle="Module 08 definition and revision status.">
            {statusData.length ? (
              <AnimatedDonut
                data={statusData}
                centerLabel="Definitions"
                ariaLabel="Manufacturing definition status"
                onSelect={(item) => open('status', item.label)}
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card" title="Process distribution" subtitle="Manufacturing process recorded on each definition.">
            {processData.length ? (
              <AnimatedHBars
                data={processData}
                ariaLabel="Manufacturing process distribution"
                onSelect={(item) => open('process', item.label)}
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card" title="Department workload" subtitle="Definitions grouped by the recorded department.">
            {departmentData.length ? (
              <AnimatedDonut
                data={departmentData}
                centerLabel="Definitions"
                ariaLabel="Definitions by department"
                onSelect={(item) => open('department', item.label)}
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card rdash-card-wide" title="Manufacturing activity" subtitle="Definitions by their recorded month.">
            {trendRows.length ? (
              <AnimatedLineChart
                rows={trendRows}
                series={[{ key: 'definitions', label: 'Manufacturing definitions', color: '#075E54' }]}
                ariaLabel="Manufacturing definitions by month"
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card" title="Handover status" subtitle="Production handover records in scope.">
            {handoverStatus.length ? (
              <AnimatedDonut
                data={handoverStatus}
                centerLabel="Handovers"
                ariaLabel="Handover status distribution"
              />
            ) : <ReportEmpty />}
          </ReportCard>
        </div>
      </section>

      <ReportDrill
        title="Manufacturing definition report"
        subtitle="Source: Module 08 definition, inspection and process-plan records joined to Module 13 handover, package, release and transfer records."
        columns={columns}
        rows={drillRows}
        filename="module14-manufacturing.csv"
        ariaLabel="Manufacturing definition report"
        getRowId={(row) => row.rowKey}
        filterLabel={drill?.label}
        onClearFilter={clear}
      />

      <ReportDrill
        title="Production handover and transfer preparation"
        subtitle="Engineering preparation only. Transfer status is recorded preparation/handover state, not shop-floor execution."
        columns={handoverColumns}
        rows={handoverRows}
        filename="module14-handover-preparation.csv"
        ariaLabel="Production handover preparation"
        getRowId={(row) => row.rowKey}
      />

      <DataNote>
        This report covers engineering and manufacturing preparation. It does not report production execution, shop-floor progress, finished goods, dispatch or delivery. A linked inspection/process plan is resolved only from matching source references; missing links remain visible.
      </DataNote>
    </div>
  );
}

export function WorkloadDelayTab({ model, filters }) {
  const scopedFilters = { ...filters, status: 'All' };
  const projects = useMemo(
    () => applyReportFilters(model.workload.schedule, scopedFilters, {
      ownerKey: 'owner',
      delayKey: 'delayStatus',
      departmentKey: 'department',
      dateKey: 'targetDate',
    }),
    [model.workload.schedule, scopedFilters],
  );
  const designs = useMemo(
    () => applyReportFilters(model.designs, scopedFilters, {
      ownerKey: 'owner',
      departmentKey: 'department',
      dateKey: 'target',
    }),
    [model.designs, scopedFilters],
  );
  const allReviews = useMemo(
    () => applyReportFilters(model.reviews, scopedFilters, {
      ownerKey: (row) => row.ownerNames,
      departmentKey: 'department',
      dateKey: 'submittedAt',
    }),
    [model.reviews, scopedFilters],
  );
  const reviews = allReviews.filter((row) => !['Released', 'Rejected', 'Draft'].includes(row.status));
  const pendingTasks = useMemo(
    () => applyReportFilters(model.workload.pendingTasks, filters, {
      statusKey: 'status',
      ownerKey: 'owner',
      departmentKey: 'department',
      dateKey: 'due',
    }),
    [model.workload.pendingTasks, filters],
  );

  const projectOwnerRows = aggregate(projects, 'owner', { owner: '', projects: 0, active: 0, completed: 0, delayed: 0, designs: 0, pendingTasks: 0 }, (current, row) => {
    current.owner = row.owner;
    current.projects += 1;
    if (!['Completed', 'Cancelled'].includes(row.status)) current.active += 1;
    if (row.status === 'Completed') current.completed += 1;
    if (row.delayStatus === 'Delayed') current.delayed += 1;
    current.designs += designs.filter((design) => design.owner === row.owner).length;
    current.pendingTasks += pendingTasks.filter((task) => task.engineer === row.owner).length;
  }).sort((left, right) => right.projects - left.projects);

  const designOwnerRows = aggregate(designs, 'owner', { owner: '', designs: 0, approved: 0, inProgress: 0, changes: 0, released: 0 }, (current, row) => {
    current.owner = row.owner;
    current.designs += 1;
    if (['Approved', 'Released'].includes(row.status)) current.approved += 1;
    if (['In Design', 'Under Review', 'Submitted'].includes(row.status)) current.inProgress += 1;
    if (['Changes Requested', 'Revision Required', 'Rejected'].includes(row.status)) current.changes += 1;
    if (row.isReleased) current.released += 1;
  }).sort((left, right) => right.designs - left.designs);

  const reviewerMap = new Map();
  allReviews.filter((row) => row.status !== 'Draft').forEach((row) => {
    [...new Set(row.ownerNames || [])].forEach((reviewer) => {
      const current = reviewerMap.get(reviewer) || { rowKey: reviewer, reviewer, assigned: 0, pending: 0, approved: 0, changes: 0 };
      current.assigned += 1;
      if (['Released', 'Rejected', 'Approved'].includes(row.status)) current.approved += 1;
      else current.pending += 1;
      if (row.status === 'Changes Requested') current.changes += 1;
      reviewerMap.set(reviewer, current);
    });
  });
  const reviewerRows = [...reviewerMap.values()].sort((left, right) => right.assigned - left.assigned);

  const departmentRows = aggregate(
    [
      ...projects.map((row) => ({ ...row, _kind: 'project', _status: row.status })),
      ...designs.map((row) => ({ ...row, _kind: 'design', _status: row.status })),
      ...pendingTasks.map((row) => ({ ...row, _kind: 'task', _status: row.status })),
      ...reviews.map((row) => ({ ...row, _kind: 'review', _status: row.status })),
    ],
    'department',
    { department: '', projects: 0, designs: 0, tasks: 0, openTasks: 0, overdueTasks: 0, pendingReviews: 0 },
    (current, row) => {
      current.department = row.department;
      if (row._kind === 'project') current.projects += 1;
      if (row._kind === 'design') current.designs += 1;
      if (row._kind === 'task') {
        current.tasks += 1;
        current.openTasks += 1;
        if (row.overdue) current.overdueTasks += 1;
      }
      if (row._kind === 'review') current.pendingReviews += 1;
    },
  ).sort((left, right) => (right.projects + right.designs + right.tasks) - (left.projects + left.designs + left.tasks));

  const departmentChart = departmentRows.map((row) => ({
    key: row.department,
    label: row.department,
    values: [row.projects, row.designs, row.tasks],
  }));
  const departmentSeries = [
    { key: 'projects', label: 'Projects', color: '#075E54' },
    { key: 'designs', label: 'Designs', color: '#2563EB' },
    { key: 'tasks', label: 'Open tasks', color: '#7C3AED' },
  ];

  const projectOwnerChart = projectOwnerRows.map((row) => ({ key: row.owner, label: row.owner, value: row.projects, color: '#075E54' }));
  const reviewerChart = reviewerRows.map((row) => ({ key: row.reviewer, label: row.reviewer, value: row.pending, color: '#D97706' }));
  const delayData = statusSeries(projects, 'delayStatus', { order: ['Not delayed', 'Delayed', 'Completed'], keyPrefix: 'delay' });
  const overdueByDepartment = departmentRows
    .filter((row) => row.overdueTasks > 0)
    .map((row) => ({ key: row.department, label: row.department, value: row.overdueTasks, color: '#DC2626' }));

  const projectOwnerColumns = [
    { key: 'owner', label: 'Project owner' },
    { key: 'projects', label: 'Projects', align: 'right' },
    { key: 'active', label: 'Active', align: 'right' },
    { key: 'completed', label: 'Completed', align: 'right' },
    { key: 'delayed', label: 'Delayed', align: 'right' },
    { key: 'designs', label: 'Designs owned', align: 'right' },
    { key: 'pendingTasks', label: 'Pending tasks', align: 'right' },
  ];

  const designOwnerColumns = [
    { key: 'owner', label: 'Design owner' },
    { key: 'designs', label: 'Designs', align: 'right' },
    { key: 'approved', label: 'Approved', align: 'right' },
    { key: 'inProgress', label: 'In progress / review', align: 'right' },
    { key: 'changes', label: 'Changes required', align: 'right' },
    { key: 'released', label: 'Released', align: 'right' },
  ];

  const reviewerColumns = [
    { key: 'reviewer', label: 'Reviewer' },
    { key: 'assigned', label: 'Reviews assigned', align: 'right' },
    { key: 'pending', label: 'Pending', align: 'right' },
    { key: 'approved', label: 'Approved / released', align: 'right' },
    { key: 'changes', label: 'Changes requested', align: 'right' },
  ];

  const departmentColumns = [
    { key: 'department', label: 'Department' },
    { key: 'projects', label: 'Projects', align: 'right' },
    { key: 'designs', label: 'Designs', align: 'right' },
    { key: 'tasks', label: 'Open tasks shown', align: 'right' },
    { key: 'openTasks', label: 'Open tasks', align: 'right' },
    { key: 'overdueTasks', label: 'Overdue tasks', align: 'right' },
    { key: 'pendingReviews', label: 'Pending approvals', align: 'right' },
  ];

  const taskColumns = [
    { key: 'id', label: 'Task' },
    { key: 'name', label: 'Task name' },
    { key: 'projectName', label: 'Project' },
    { key: 'designNumber', label: 'Design' },
    { key: 'owner', label: 'Engineer' },
    { key: 'department', label: 'Discipline / department' },
    { key: 'status', label: 'Status', render: (row) => <StatusCell status={row.status} /> },
    { key: 'priority', label: 'Priority' },
    { key: 'progress', label: 'Recorded progress', align: 'right', render: (row) => `${row.progress ?? 0}%` },
    { key: 'due', label: 'Due date', render: (row) => formatReportDate(row.due) },
    { key: 'daysPastDue', label: 'Days past due', align: 'right', render: (row) => row.overdue ? row.daysPastDue : <MissingValue>—</MissingValue> },
  ];

  const approvalColumns = [
    { key: 'id', label: 'Review', render: (row) => <ReferenceLink to={`/design-review/review/${row.id}`}>{row.id}</ReferenceLink> },
    { key: 'projectName', label: 'Project' },
    { key: 'designNumber', label: 'Design' },
    { key: 'currentStage', label: 'Current stage' },
    { key: 'status', label: 'Status', render: (row) => <StatusCell status={row.status} /> },
    { key: 'submittedAt', label: 'Submitted', render: (row) => formatReportDate(row.submittedAt) },
    { key: 'waitingDays', label: 'Waiting days', align: 'right' },
    { key: 'pendingActions', label: 'Pending actions', render: (row) => row.pendingActions.join('; ') || 'None recorded', exportValue: (row) => row.pendingActions.join('; ') || 'None recorded' },
  ];

  const scheduleColumns = [
    { key: 'projectId', label: 'Project', render: (row) => <ReferenceLink to={`/projects/all-projects/${row.projectId}`}>{row.projectId}</ReferenceLink> },
    { key: 'projectName', label: 'Project name' },
    { key: 'owner', label: 'Project owner' },
    { key: 'status', label: 'Status', render: (row) => <StatusCell status={row.status} /> },
    { key: 'targetDate', label: 'Target date', render: (row) => formatReportDate(row.targetDate) },
    { key: 'actualCompletionDate', label: 'Actual completion', render: (row) => <MissingValue>{formatReportDate(row.actualCompletionDate, 'Not recorded')}</MissingValue> },
    { key: 'delayStatus', label: 'Delay status', render: (row) => <StatusCell status={row.delayStatus} /> },
    { key: 'targetVarianceDays', label: 'Days to target', align: 'right', render: (row) => row.targetVarianceDays == null ? <MissingValue /> : row.targetVarianceDays },
    { key: 'completionState', label: 'Schedule observation' },
  ];

  const delayed = projects.filter((row) => row.delayStatus === 'Delayed').length;
  const completedProjects = projects.filter((row) => row.status === 'Completed').length;

  return (
    <div className="rdash">
      <ReportKpiGrid
        items={[
          { key: 'owners', label: 'Project owners', value: projectOwnerRows.length, sub: 'Distinct project managers in scope', icon: Users, tone: 'teal' },
          { key: 'designowners', label: 'Design owners', value: designOwnerRows.length, sub: 'Distinct design owners in scope', icon: Layers, tone: 'blue' },
          { key: 'reviewers', label: 'Reviewers', value: reviewerRows.length, sub: 'Assigned engineering / manufacturing reviewers', icon: Users, tone: 'purple' },
          { key: 'open', label: 'Open tasks', value: pendingTasks.length, sub: 'Actual tasks not Completed', icon: Clock, tone: 'amber' },
          { key: 'overdue', label: 'Overdue tasks', value: pendingTasks.filter((row) => row.overdue).length, sub: 'Due date before today, not Completed', icon: AlertTriangle, tone: 'red' },
          { key: 'approvals', label: 'Pending approvals', value: reviews.length, sub: 'Reviews not Released / Rejected', icon: FileText, tone: 'sky' },
          { key: 'delayed', label: 'Delayed projects', value: delayed, sub: 'Recorded delayed flag', icon: AlertTriangle, tone: 'orange' },
          { key: 'completed', label: 'Completed projects', value: completedProjects, sub: 'Recorded project status', icon: CheckCircle2, tone: 'emerald' },
        ]}
      />

      <section className="rdash-section" aria-label="Workload and delay analytics">
        <ReportSectionHead title="Workload and delay analytics" note="Ownership counts, department load, reviewer demand and delay flags from actual records." />
        <div className="rdash-grid rdash-grid-3">
          <ReportCard className="rdash-card" title="Project owner workload" subtitle="Projects assigned to each recorded project manager.">
            {projectOwnerChart.length ? (
              <AnimatedHBars data={projectOwnerChart} ariaLabel="Project owner workload" />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card" title="Reviewer pending workload" subtitle="Pending reviews grouped by assigned reviewer.">
            {reviewerChart.length ? (
              <AnimatedHBars data={reviewerChart} ariaLabel="Reviewer workload" />
            ) : <ReportEmpty title="No pending reviewer workload" message="No pending review is assigned in the current filters." />}
          </ReportCard>

          <ReportCard className="rdash-card" title="Delay status" subtitle="Project delay flag recorded on the project.">
            {delayData.length ? (
              <AnimatedDonut
                data={delayData}
                centerLabel="Projects"
                ariaLabel="Project delay distribution"
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card rdash-card-wide" title="Department workload mix" subtitle="Projects, designs and open tasks grouped by the recorded department or discipline.">
            {departmentChart.length ? (
              <AnimatedStackedBars
                rows={departmentChart}
                series={departmentSeries}
                ariaLabel="Department workload mix"
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card" title="Overdue work by department" subtitle="Open tasks with a recorded due date before today.">
            {overdueByDepartment.length ? (
              <AnimatedBars data={overdueByDepartment} ariaLabel="Overdue tasks by department" />
            ) : <ReportEmpty title="No overdue tasks" message="No open task in this scope is past its due date." />}
          </ReportCard>
        </div>
      </section>

      <ReportDrill
        title="Project owner workload"
        subtitle="Recorded ownership, not inferred assignment."
        columns={projectOwnerColumns}
        rows={projectOwnerRows}
        filename="module14-project-owner-workload.csv"
        ariaLabel="Project owner workload"
        getRowId={(row) => row.owner}
      />

      <ReportDrill
        title="Design owner workload"
        subtitle="Design ownership and status."
        columns={designOwnerColumns}
        rows={designOwnerRows}
        filename="module14-design-owner-workload.csv"
        ariaLabel="Design owner workload"
        getRowId={(row) => row.owner}
      />

      <ReportDrill
        title="Reviewer workload"
        subtitle="Review assignment count and current decision state."
        columns={reviewerColumns}
        rows={reviewerRows}
        filename="module14-reviewer-workload.csv"
        ariaLabel="Reviewer workload"
        getRowId={(row) => row.reviewer}
      />

      <ReportDrill
        title="Department workload"
        subtitle="Project, design and open-task distribution by recorded department/discipline."
        columns={departmentColumns}
        rows={departmentRows}
        filename="module14-department-workload.csv"
        ariaLabel="Department workload"
        getRowId={(row) => row.department}
      />

      <ReportDrill
        title="Pending tasks and overdue activities"
        subtitle="Actual Design Planning tasks not yet Completed. Overdue means the stored due date is before today."
        columns={taskColumns}
        rows={pendingTasks}
        filename="module14-overdue-tasks.csv"
        ariaLabel="Pending and overdue tasks"
        getRowId={(row) => row.rowKey}
      />

      <ReportDrill
        title="Pending approvals and review waiting time"
        subtitle="Reviews not Released or Rejected; waiting days are calculated from the actual submission date to today."
        columns={approvalColumns}
        rows={reviews}
        filename="module14-pending-approvals.csv"
        ariaLabel="Pending approvals and waiting time"
        getRowId={(row) => row.id}
      />

      <ReportDrill
        title="Target date versus actual date"
        subtitle="Project targets and any actual completion date stored on the project. Missing actual completion is not substituted with the target."
        columns={scheduleColumns}
        rows={projects}
        filename="module14-target-vs-actual.csv"
        ariaLabel="Target versus actual dates"
        getRowId={(row) => row.projectId}
      />

      <DataNote>
        Workload is counted only from ownership fields already present on projects, designs, reviews and tasks. No task is assigned by this report. Actual task completion dates are not present in the retained planning records, so target-versus-actual is shown only where a project completion date exists; otherwise it is explicitly Not recorded.
      </DataNote>
    </div>
  );
}
