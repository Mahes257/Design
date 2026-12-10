import { useMemo } from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Folder,
  Layers,
  PenTool,
  Wrench,
} from 'lucide-react';
import {
  applyReportFilters,
  formatReportCurrency,
  formatReportDate,
  formatReportNumber,
  seriesFromCounts,
  statusSeries,
} from '../../data/reportingAnalyticsData';
import { AnimatedBars, AnimatedDonut, AnimatedHBars, AnimatedLineChart } from './DashboardCharts';
import { ProgressBars } from './ReportCharts';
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
  sumBy,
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

function list(value, fallback = 'None') {
  if (Array.isArray(value) && value.length) return value.join(', ');
  return fallback;
}

function useProjectRows(model, filters) {
  return useMemo(
    () => applyReportFilters(model.projects, filters, {
      dateKey: 'startDate',
      statusKey: 'status',
      ownerKey: 'owner',
      delayKey: 'delayStatus',
      departmentKey: 'department',
    }),
    [model.projects, filters],
  );
}

const PROJECT_ACCESSORS = {
  status: (row) => row.status,
  department: (row) => row.department,
  delay: (row) => row.delayStatus,
  month: (row) => String(row.startDate || '').slice(0, 7),
};

export function ProjectProgressTab({ model, filters, onNavigate }) {
  const rows = useProjectRows(model, filters);
  const { drill, drillRows, open, clear } = useReportDrill(rows, PROJECT_ACCESSORS);

  const statusData = statusSeries(rows, 'status');
  const departmentData = countRows(rows, 'department');
  const monthData = monthlyBuckets(rows, 'startDate');
  const progressRows = rows
    .filter((row) => row.recordedProgress != null && Number.isFinite(Number(row.recordedProgress)))
    .sort((left, right) => Number(right.recordedProgress) - Number(left.recordedProgress))
    .slice(0, 8)
    .map((row) => ({
      key: row.projectId,
      label: row.projectName || row.projectId,
      value: Number(row.recordedProgress),
      color: Number(row.recordedProgress) >= 75 ? '#075E54' : Number(row.recordedProgress) >= 40 ? '#0891B2' : '#D97706',
      meta: `${row.projectId} · ${row.status}`,
    }));

  const activeCount = rows.filter((row) => !['Completed', 'Cancelled'].includes(row.status)).length;
  const completedCount = rows.filter((row) => row.status === 'Completed').length;
  const delayedCount = rows.filter((row) => row.delayStatus === 'Delayed').length;

  const columns = [
    {
      key: 'projectId',
      label: 'Project No.',
      sortable: false,
      render: (row) => <ReferenceLink to={`/projects/all-projects/${row.projectId}`}>{row.projectId}</ReferenceLink>,
    },
    { key: 'projectName', label: 'Project name' },
    { key: 'customer', label: 'Customer' },
    { key: 'owner', label: 'Project owner' },
    { key: 'department', label: 'Department' },
    { key: 'startDate', label: 'Start date', render: (row) => formatReportDate(row.startDate) },
    { key: 'targetDate', label: 'Target date', render: (row) => formatReportDate(row.targetDate) },
    { key: 'actualCompletionDate', label: 'Actual completion', render: (row) => <MissingValue>{formatReportDate(row.actualCompletionDate, 'Not recorded')}</MissingValue> },
    { key: 'status', label: 'Project status', render: (row) => <StatusCell status={row.status} /> },
    { key: 'currentStage', label: 'Current engineering stage' },
    {
      key: 'recordedProgress',
      label: 'Recorded progress',
      align: 'right',
      render: (row) => row.recordedProgress == null ? <MissingValue /> : `${row.recordedProgress}%`,
      exportValue: (row) => row.recordedProgress == null ? 'Not recorded' : `${row.recordedProgress}%`,
    },
    {
      key: 'relatedDesigns',
      label: 'Designs',
      render: (row) => list(row.relatedDesigns.map((item) => item.id), 'None'),
      exportValue: (row) => list(row.relatedDesigns.map((item) => item.id), 'None'),
    },
    {
      key: 'relatedBoms',
      label: 'BOMs',
      render: (row) => list(row.relatedBoms.map((item) => item.id), 'None'),
      exportValue: (row) => list(row.relatedBoms.map((item) => item.id), 'None'),
    },
    {
      key: 'relatedDrawings',
      label: 'Drawings',
      render: (row) => list(row.relatedDrawings.map((item) => item.drawingNumber), 'None'),
      exportValue: (row) => list(row.relatedDrawings.map((item) => item.drawingNumber), 'None'),
    },
    { key: 'approvalStatus', label: 'Approval status', render: (row) => <StatusCell status={row.approvalStatus} /> },
    { key: 'handoverStatus', label: 'Handover status', render: (row) => <StatusCell status={row.handoverStatus} /> },
    { key: 'delayStatus', label: 'Delay status', render: (row) => <StatusCell status={row.delayStatus} /> },
  ];

  return (
    <div className="rdash">
      <ReportKpiGrid
        items={[
          { key: 'scope', label: 'Projects in scope', value: rows.length, sub: 'Current filtered records', icon: Folder, tone: 'teal', onClick: () => clear() },
          { key: 'active', label: 'Active projects', value: activeCount, sub: 'Not Completed / Cancelled', icon: Clock, tone: 'blue' },
          { key: 'completed', label: 'Completed', value: completedCount, sub: 'Recorded status', icon: CheckCircle2, tone: 'emerald', onClick: () => open('status', 'Completed') },
          { key: 'delayed', label: 'Delayed', value: delayedCount, sub: 'Recorded delayed flag', icon: AlertTriangle, tone: 'red', onClick: () => open('delay', 'Delayed') },
          { key: 'handover', label: 'With handover', value: rows.filter((row) => row.handoverStatus !== 'No handover').length, sub: 'Any handover record', icon: ClipboardCheck, tone: 'purple' },
        ]}
      />

      <section className="rdash-section" aria-label="Project progress analytics">
        <ReportSectionHead title="Project progress analytics" note="Status mix, start months, department spread and recorded progress. Click a segment to see the records." />
        <div className="rdash-grid rdash-grid-3">
          <ReportCard className="rdash-card" title="Project status" subtitle="Filtered project records by stored status.">
            {statusData.length ? (
              <AnimatedDonut
                data={statusData}
                centerLabel="Projects"
                ariaLabel="Filtered project status"
                onSelect={(item) => open('status', item.label)}
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card" title="Projects by department" subtitle="Engineering department stored on each project.">
            {departmentData.length ? (
              <AnimatedDonut
                data={departmentData}
                centerLabel="Projects"
                ariaLabel="Projects by department"
                onSelect={(item) => open('department', item.label)}
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card" title="Recorded completion" subtitle="Progress values already stored on the project record. Missing values stay blank.">
            {progressRows.length ? (
              <ProgressBars data={progressRows} ariaLabel="Recorded project completion" />
            ) : (
              <ReportEmpty title="No recorded progress" message="No project in this scope has a recorded progress value." />
            )}
          </ReportCard>

          <ReportCard className="rdash-card rdash-card-wide" title="Project starts by month" subtitle="Recorded project start dates only; no activity is inferred.">
            {monthData.length ? (
              <AnimatedBars
                data={monthData}
                ariaLabel="Project starts by month"
                onSelect={(item) => open('month', item.raw, item.label)}
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card" title="Planned versus actual" subtitle="Actual completion dates are absent in the retained project records; only recorded progress is shown.">
            <div className="rrep-note">
              <strong>{rows.filter((row) => row.actualCompletionDate).length} project(s) with an actual completion date</strong>
              <p>Nothing is inferred from the target date. Open the records to see the stored dates.</p>
              <button type="button" className="rrep-link" onClick={() => onNavigate('workload-delay')}>
                Open workload and delay report
              </button>
            </div>
          </ReportCard>
        </div>
      </section>

      <ReportDrill
        title="Project progress report"
        subtitle="Source: Module 02 project records joined to design, BOM, drawing, approval and handover records."
        columns={columns}
        rows={drillRows}
        filename="module14-project-progress.csv"
        ariaLabel="Project progress report"
        filterLabel={drill?.label}
        onClearFilter={clear}
      />

      <DataNote>
        Current engineering stage is a read-only display of the latest available review stage, release or design state. Recorded progress is the value already stored on the project; it is not recalculated by this report. Actual completion dates are not present in the retained project records and are shown as Not recorded.
      </DataNote>
    </div>
  );
}

const DESIGN_ACCESSORS = {
  status: (row) => row.status,
  category: (row) => row.category,
  department: (row) => row.department,
  month: (row) => String(row.created || '').slice(0, 7),
};

export function DesignStatusTab({ model, filters }) {
  const rows = useMemo(
    () => applyReportFilters(model.designs, filters, {
      dateKey: 'created',
      statusKey: 'status',
      approvalKey: 'reviewStatus',
      revisionKey: 'revision',
      ownerKey: 'owner',
      releaseKey: 'releaseStatus',
      departmentKey: 'department',
    }),
    [model.designs, filters],
  );
  const { drill, drillRows, open, clear } = useReportDrill(rows, DESIGN_ACCESSORS);

  const statusData = statusSeries(rows, 'status');
  const categoryData = countRows(rows, 'category');
  const departmentData = countRows(rows, 'department');
  const monthData = monthlyBuckets(rows, 'created');
  const trendRows = monthData.map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    values: [bucket.value],
    meta: `${bucket.value} design registration${bucket.value === 1 ? '' : 's'}`,
  }));

  const designIds = new Set(rows.map((row) => row.id));
  const revisions = model.designRevisions
    .filter((row) => designIds.has(row.designId))
    .filter((row) => !filters.search || row.searchText?.includes(filters.search.toLowerCase()) || `${row.designNumber} ${row.revision} ${row.owner}`.toLowerCase().includes(filters.search.toLowerCase()));

  const columns = [
    {
      key: 'id',
      label: 'Design No.',
      render: (row) => <ReferenceLink to={`/mechanical-design/design-register/${row.id}`}>{row.id}</ReferenceLink>,
    },
    { key: 'cadRef', label: 'CAD reference' },
    { key: 'designName', label: 'Design name' },
    { key: 'projectName', label: 'Project' },
    { key: 'itemLabel', label: 'Part / assembly', render: (row) => list([...(row.linkedPartIds || []), ...(row.linkedAssemblyIds || [])], 'Not recorded'), exportValue: (row) => list([...(row.linkedPartIds || []), ...(row.linkedAssemblyIds || [])], 'Not recorded') },
    { key: 'owner', label: 'Design owner' },
    { key: 'engineer', label: 'Design engineer' },
    { key: 'revision', label: 'Revision' },
    { key: 'status', label: 'Design status', render: (row) => <StatusCell status={row.status} /> },
    { key: 'engineeringReviewStatus', label: 'Engineering review', render: (row) => <StatusCell status={row.engineeringReviewStatus} /> },
    { key: 'manufacturingReviewStatus', label: 'Manufacturing review', render: (row) => <StatusCell status={row.manufacturingReviewStatus} /> },
    { key: 'finalApprovalStatus', label: 'Final approval', render: (row) => <StatusCell status={row.finalApprovalStatus} /> },
    { key: 'releaseStatus', label: 'Release status', render: (row) => <StatusCell status={row.releaseStatus} /> },
    { key: 'bomIds', label: 'Related BOM', render: (row) => list(row.bomIds, 'None'), exportValue: (row) => list(row.bomIds, 'None') },
    { key: 'cadFiles', label: 'CAD files', render: (row) => formatReportNumber(row.cadFiles.length), exportValue: (row) => row.cadFiles.map((item) => item.id).join(', ') || 'None' },
    { key: 'drawings', label: 'Drawings', render: (row) => list(row.drawings.map((item) => `${item.drawingNumber} Rev ${item.revision}`), 'None'), exportValue: (row) => list(row.drawings.map((item) => `${item.drawingNumber} Rev ${item.revision}`), 'None') },
    { key: 'created', label: 'Created', render: (row) => formatReportDate(row.created) },
    { key: 'lastUpdated', label: 'Last updated', render: (row) => <MissingValue>{formatReportDate(row.lastUpdated, 'Not recorded')}</MissingValue> },
  ];

  const revisionColumns = [
    { key: 'designId', label: 'Design', render: (row) => <ReferenceLink to={`/mechanical-design/design-register/${row.designId}`}>{row.designNumber}</ReferenceLink> },
    { key: 'projectName', label: 'Project' },
    { key: 'revision', label: 'Revision' },
    { key: 'date', label: 'Revision date', render: (row) => formatReportDate(row.date) },
    { key: 'by', label: 'Issued by' },
    { key: 'note', label: 'Revision note' },
    { key: 'status', label: 'Recorded status', render: (row) => <StatusCell status={row.status} /> },
  ];

  return (
    <div className="rdash">
      <ReportKpiGrid
        items={[
          { key: 'scope', label: 'Designs in scope', value: rows.length, sub: 'Filtered design records', icon: Layers, tone: 'teal', onClick: clear },
          { key: 'draft', label: 'Draft designs', value: rows.filter((row) => row.status === 'Draft').length, sub: 'Design status Draft', icon: FileText, tone: 'sky', onClick: () => open('status', 'Draft') },
          { key: 'progress', label: 'In progress', value: rows.filter((row) => ['In Design', 'Design In Progress'].includes(row.status)).length, sub: 'In Design / Design In Progress', icon: PenTool, tone: 'blue', onClick: () => open('status', 'In Design') },
          { key: 'review', label: 'Under review', value: rows.filter((row) => row.status === 'Under Review').length, sub: 'Design status Under Review', icon: Clock, tone: 'purple', onClick: () => open('status', 'Under Review') },
          { key: 'approved', label: 'Approved designs', value: rows.filter((row) => row.status === 'Approved').length, sub: 'Design status Approved', icon: CheckCircle2, tone: 'emerald', onClick: () => open('status', 'Approved') },
          { key: 'released', label: 'Released / completed', value: rows.filter((row) => ['Released', 'Completed'].includes(row.status)).length, sub: 'Released or Completed', icon: ClipboardCheck, tone: 'teal', onClick: () => open('status', 'Released') },
          { key: 'changes', label: 'Requires revision', value: rows.filter((row) => ['Changes Requested', 'Revision Required', 'Rejected'].includes(row.status)).length, sub: 'Changes requested / revision required / rejected', icon: AlertTriangle, tone: 'red' },
        ]}
      />

      <section className="rdash-section" aria-label="Design status analytics">
        <ReportSectionHead title="Design status analytics" note="Status, category, department and creation months from the filtered design records." />
        <div className="rdash-grid rdash-grid-3">
          <ReportCard className="rdash-card" title="Design status" subtitle="Mechanical design statuses in the current scope.">
            {statusData.length ? (
              <AnimatedDonut
                data={statusData}
                centerLabel="Designs"
                ariaLabel="Designs by status"
                onSelect={(item) => open('status', item.label)}
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card" title="Design category" subtitle="Category recorded on the design record.">
            {categoryData.length ? (
              <AnimatedHBars
                data={categoryData.slice(0, 8)}
                ariaLabel="Designs by category"
                onSelect={(item) => open('category', item.label)}
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card" title="Designs by department" subtitle="Design domain recorded on each design.">
            {departmentData.length ? (
              <AnimatedDonut
                data={departmentData}
                centerLabel="Designs"
                ariaLabel="Designs by department"
                onSelect={(item) => open('department', item.label)}
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card rdash-card-wide" title="Design activity trend" subtitle="Designs by their recorded creation month. Months without records are not padded.">
            {trendRows.length ? (
              <AnimatedLineChart
                rows={trendRows}
                series={[{ key: 'designs', label: 'Design registrations', color: '#075E54' }]}
                ariaLabel="Design registrations by month"
              />
            ) : <ReportEmpty />}
          </ReportCard>
        </div>
      </section>

      <ReportDrill
        title="Design status report"
        subtitle="Source: Module 05 mechanical designs joined to Module 09 BOM, Module 10 CAD/drawings and Module 11 reviews."
        columns={columns}
        rows={drillRows}
        filename="module14-design-status.csv"
        ariaLabel="Design status report"
        filterLabel={drill?.label}
        onClearFilter={clear}
      />

      <ReportDrill
        title="Design revision history"
        subtitle="Actual revision entries stored on the filtered design records. A revision shown here is not automatically a release."
        columns={revisionColumns}
        rows={revisions}
        filename="module14-design-revision-history.csv"
        ariaLabel="Design revision history"
        getRowId={(row) => row.rowKey}
      />

      <DataNote>
        Release status is “Released” only where a controlled release record exists or the source design record already has Released status. Approval and review states use the matching Module 11 review; no approval is inferred from a design status.
      </DataNote>
    </div>
  );
}

const CAD_ACCESSORS = {
  format: (row) => row.fileType,
  revision: (row) => row.revision,
  category: (row) => row.classification,
  department: (row) => row.department,
  month: (row) => String(row.uploadedAt || '').slice(0, 7),
};

const DRAWING_ACCESSORS = {
  status: (row) => row.approvalStatus,
  revision: (row) => row.revision,
  department: (row) => row.department,
  month: (row) => String(row.drawingDate || '').slice(0, 7),
};

export function CadDrawingTab({ model, filters }) {
  const cadRows = useMemo(
    () => applyReportFilters(model.cadFiles, filters, {
      dateKey: 'uploadedAt',
      statusKey: 'status',
      revisionKey: 'revision',
      ownerKey: 'uploadedBy',
      formatKey: 'fileType',
      departmentKey: 'department',
    }),
    [model.cadFiles, filters],
  );
  const drawingRows = useMemo(
    () => applyReportFilters(model.drawings, filters, {
      dateKey: 'drawingDate',
      statusKey: 'approvalStatus',
      revisionKey: 'revision',
      ownerKey: 'preparedBy',
      formatKey: 'format',
      releaseKey: 'releaseStatus',
      departmentKey: 'department',
    }),
    [model.drawings, filters],
  );

  const cadDrill = useReportDrill(cadRows, CAD_ACCESSORS);
  const drawingDrill = useReportDrill(drawingRows, DRAWING_ACCESSORS);

  const formatData = countRows(cadRows, 'fileType');
  const drawingStatus = statusSeries(drawingRows, 'approvalStatus');
  const cadRevision = countRows(cadRows, 'revision');
  const cadMonths = monthlyBuckets(cadRows, 'uploadedAt');
  const drawingMonths = monthlyBuckets(drawingRows, 'drawingDate');
  const monthKeys = [...new Set([...cadMonths.map((row) => row.key), ...drawingMonths.map((row) => row.key)])].sort();
  const activityRows = monthKeys.map((month) => ({
    key: month,
    label: cadMonths.find((row) => row.key === month)?.label || drawingMonths.find((row) => row.key === month)?.label || month,
    values: [
      cadMonths.find((row) => row.key === month)?.value || 0,
      drawingMonths.find((row) => row.key === month)?.value || 0,
    ],
  }));

  const pendingRevision = drawingRows.filter((row) => ['Changes Requested', 'Under Review', 'Submitted'].includes(row.approvalStatus)).length;
  const superseded = drawingRows.filter((row) => row.approvalStatus === 'Superseded').length;
  const released = drawingRows.filter((row) => row.releaseStatus === 'Released').length;

  const cadColumns = [
    { key: 'id', label: 'CAD file', render: (row) => <ReferenceLink to={`/cad-management/repository?file=${row.id}`}>{row.id}</ReferenceLink> },
    { key: 'fileName', label: 'File name' },
    { key: 'projectName', label: 'Project' },
    { key: 'designNumber', label: 'Design' },
    { key: 'fileType', label: 'Format' },
    { key: 'classification', label: '2D / 3D classification', render: (row) => <StatusCell status={row.classification} /> },
    { key: 'category', label: 'Recorded category' },
    { key: 'revision', label: 'Revision' },
    { key: 'uploadedAt', label: 'Uploaded', render: (row) => formatReportDate(row.uploadedAt) },
    { key: 'uploadedBy', label: 'Uploaded by' },
    { key: 'status', label: 'File status', render: (row) => <StatusCell status={row.status} /> },
    { key: 'linkStatus', label: 'Drawing link', render: (row) => row.linkedDrawings.length ? <StatusCell status="Linked to drawing" /> : <MissingValue>No drawing reference</MissingValue> },
  ];

  const drawingColumns = [
    { key: 'drawingNumber', label: 'Drawing number', render: (row) => <ReferenceLink to={`/cad-management/drawings/${row.id}`}>{row.drawingNumber}</ReferenceLink> },
    { key: 'title', label: 'Title' },
    { key: 'projectName', label: 'Project' },
    { key: 'designNumber', label: 'Design' },
    { key: 'drawingType', label: 'Drawing type' },
    { key: 'format', label: 'Format' },
    { key: 'revision', label: 'Revision' },
    { key: 'drawingDate', label: 'Drawing date', render: (row) => formatReportDate(row.drawingDate) },
    { key: 'approvalStatus', label: 'Approval status', render: (row) => <StatusCell status={row.approvalStatus} /> },
    { key: 'releaseStatus', label: 'Release status', render: (row) => <StatusCell status={row.releaseStatus} /> },
    { key: 'releasedAt', label: 'Released date', render: (row) => <MissingValue>{formatReportDate(row.releasedAt, 'Not recorded')}</MissingValue> },
    { key: 'cadLinkStatus', label: 'CAD links' },
    { key: 'bomRef', label: 'BOM reference', render: (row) => row.bomRef || <MissingValue /> },
    { key: 'preparedBy', label: 'Prepared by' },
    { key: 'reviewedBy', label: 'Reviewed by' },
  ];

  return (
    <div className="rdash">
      <ReportKpiGrid
        items={[
          { key: 'cad', label: 'Total CAD files', value: cadRows.length, sub: 'Registered files in filtered scope', icon: Box, tone: 'teal', onClick: cadDrill.clear },
          { key: 'drawings', label: 'Total drawings', value: drawingRows.length, sub: 'Drawing register records', icon: FileText, tone: 'blue', onClick: drawingDrill.clear },
          { key: 'released', label: 'Released drawings', value: released, sub: 'Release status in drawing record', icon: CheckCircle2, tone: 'emerald', onClick: () => drawingDrill.open('status', 'Released') },
          { key: 'pending', label: 'Pending revisions', value: pendingRevision, sub: 'Submitted / under review / changes requested', icon: Clock, tone: 'amber', onClick: () => drawingDrill.open('status', 'Under Review') },
          { key: 'superseded', label: 'Superseded records', value: superseded, sub: 'Drawing approval status Superseded', icon: AlertTriangle, tone: 'purple', onClick: () => drawingDrill.open('status', 'Superseded') },
          { key: 'nolink', label: 'Drawings without CAD link', value: drawingRows.filter((row) => !row.linkedFiles.length).length, sub: 'No linked CAD file ID', icon: Wrench, tone: 'red' },
        ]}
      />

      <section className="rdash-section" aria-label="CAD and drawing analytics">
        <ReportSectionHead title="CAD and drawing analytics" note="Formats, drawing approval, revisions and monthly activity from the CAD repository and drawing register." />
        <div className="rdash-grid rdash-grid-3">
          <ReportCard className="rdash-card" title="CAD file formats" subtitle="Actual recorded formats on the CAD files.">
            {formatData.length ? (
              <AnimatedDonut
                data={formatData}
                centerLabel="CAD files"
                ariaLabel="CAD file formats"
                onSelect={(item) => cadDrill.open('format', item.label)}
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card" title="Drawing approval status" subtitle="Drawing register approval status in the current view.">
            {drawingStatus.length ? (
              <AnimatedDonut
                data={drawingStatus}
                centerLabel="Drawings"
                ariaLabel="Drawing approval status"
                onSelect={(item) => drawingDrill.open('status', item.label)}
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card" title="CAD revision summary" subtitle="Files by revision identifier. Revision presence does not imply release.">
            {cadRevision.length ? (
              <AnimatedDonut
                data={cadRevision}
                centerLabel="Files"
                ariaLabel="CAD revision summary"
                onSelect={(item) => cadDrill.open('revision', item.label)}
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card rdash-card-wide" title="Monthly CAD and drawing activity" subtitle="CAD uploads and issued drawings by recorded month.">
            {activityRows.length ? (
              <AnimatedLineChart
                rows={activityRows}
                series={[
                  { key: 'uploads', label: 'CAD uploads', color: '#075E54' },
                  { key: 'drawings', label: 'Drawings issued', color: '#7C3AED' },
                ]}
                ariaLabel="Monthly CAD and drawing activity"
              />
            ) : <ReportEmpty />}
          </ReportCard>
        </div>
      </section>

      <ReportDrill
        title="CAD file report"
        subtitle="Source: Module 10 CAD repository. File linking is resolved through actual drawing CAD-file references."
        columns={cadColumns}
        rows={cadDrill.drillRows}
        filename="module14-cad-files.csv"
        ariaLabel="CAD file report"
        filterLabel={cadDrill.drill?.label}
        onClearFilter={cadDrill.clear}
      />

      <ReportDrill
        title="Drawing register report"
        subtitle="Source: Module 10 drawing register, including revision, approval and release states."
        columns={drawingColumns}
        rows={drawingDrill.drillRows}
        filename="module14-drawings.csv"
        ariaLabel="Drawing register report"
        filterLabel={drawingDrill.drill?.label}
        onClearFilter={drawingDrill.clear}
      />

      <DataNote>
        A file is classified from its recorded repository category. The application does not validate that every uploaded file is a usable CAD model. “No drawing reference” means no drawing record currently contains that CAD file ID; “No linked CAD file” means a drawing has no CAD file IDs.
      </DataNote>
    </div>
  );
}

const BOM_ACCESSORS = {
  status: (row) => row.status,
  revision: (row) => row.revision,
  department: (row) => row.department,
  project: (row) => row.projectName,
  month: (row) => String(row.date || '').slice(0, 7),
};

export function BomCostTab({ model, filters }) {
  const rows = useMemo(
    () => applyReportFilters(model.boms, filters, {
      dateKey: 'date',
      statusKey: 'status',
      revisionKey: 'revision',
      ownerKey: 'engineer',
      departmentKey: 'department',
    }),
    [model.boms, filters],
  );
  const { drill, drillRows, open, clear } = useReportDrill(rows, BOM_ACCESSORS);

  const bomIds = new Set(rows.map((row) => row.id));
  const itemRows = useMemo(
    () => applyReportFilters(model.bomItems, filters, {
      statusKey: 'bomStatus',
      revisionKey: 'bomRevision',
      departmentKey: 'department',
      dateKey: '',
    }).filter((row) => bomIds.has(row.bomId)),
    [model.bomItems, filters, rows],
  );
  const materialRows = model.bomMaterials.filter((row) => bomIds.has(row.bomId));
  const statusData = statusSeries(rows, 'status');
  const estimatedRows = rows.filter((row) => row.estimate);
  const costByProject = sumBy(rows, 'projectName', 'totalCost').slice(0, 8);
  const materialCost = materialRows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
  const manufacturingCost = rows.reduce((sum, row) => sum + (Number(row.manufacturingCost) || 0), 0);
  const compositionData = [
    { key: 'material', label: 'Material cost', value: materialCost, color: '#075E54' },
    { key: 'manufacturing', label: 'Manufacturing cost', value: manufacturingCost, color: '#0891B2' },
  ].filter((row) => row.value > 0);
  const quantityByMaterial = sumBy(materialRows, 'materialCode', 'quantity').slice(0, 8);

  const columns = [
    { key: 'id', label: 'BOM number', render: (row) => <ReferenceLink to={`/bom-cost/bom/${row.id}`}>{row.id}</ReferenceLink> },
    { key: 'name', label: 'BOM name' },
    { key: 'projectName', label: 'Project' },
    { key: 'designNumber', label: 'Design' },
    { key: 'revision', label: 'BOM revision' },
    { key: 'bomType', label: 'BOM type' },
    { key: 'itemCount', label: 'Items', align: 'right' },
    { key: 'materialCount', label: 'Materials', align: 'right' },
    { key: 'materialCost', label: 'Material cost', align: 'right', render: (row) => <MissingValue>{formatReportCurrency(row.materialCost)}</MissingValue>, exportValue: (row) => formatReportCurrency(row.materialCost) },
    { key: 'manufacturingCost', label: 'Manufacturing cost', align: 'right', render: (row) => <MissingValue>{formatReportCurrency(row.manufacturingCost)}</MissingValue>, exportValue: (row) => formatReportCurrency(row.manufacturingCost) },
    { key: 'totalCost', label: 'Total cost', align: 'right', render: (row) => <MissingValue>{formatReportCurrency(row.totalCost)}</MissingValue>, exportValue: (row) => formatReportCurrency(row.totalCost) },
    { key: 'status', label: 'BOM status', render: (row) => <StatusCell status={row.status} /> },
    { key: 'revisionStatus', label: 'Revision status', render: (row) => <StatusCell status={row.revisionStatus} /> },
    { key: 'completeness', label: 'BOM completeness', render: (row) => row.completenessNotes.length ? <span className="report-warning-text">{row.completeness}</span> : row.completeness },
    { key: 'costStatus', label: 'Cost estimate', render: (row) => row.estimate ? <span>{row.estimate.id} · {formatReportDate(row.estimate.date)}</span> : <MissingValue>No cost estimate</MissingValue>, exportValue: (row) => row.estimate ? `${row.estimate.id} (${row.estimate.date})` : 'No cost estimate' },
  ];

  const itemColumns = [
    { key: 'bomId', label: 'BOM', render: (row) => <ReferenceLink to={`/bom-cost/bom/${row.bomId}`}>{row.bomId}</ReferenceLink> },
    { key: 'bomRevision', label: 'Revision' },
    { key: 'projectName', label: 'Project' },
    { key: 'designNumber', label: 'Design' },
    { key: 'itemNumber', label: 'Item no.' },
    { key: 'partNumber', label: 'Part number' },
    { key: 'name', label: 'Part / assembly' },
    { key: 'assemblyId', label: 'Assembly' },
    { key: 'material', label: 'Material' },
    { key: 'qty', label: 'Qty', align: 'right' },
    { key: 'uom', label: 'UOM' },
    { key: 'unitCost', label: 'Unit cost', align: 'right', render: (row) => row.unitCost > 0 ? formatReportCurrency(row.unitCost) : <MissingValue>Not recorded</MissingValue>, exportValue: (row) => row.unitCost > 0 ? formatReportCurrency(row.unitCost) : 'Not recorded' },
    { key: 'materialCost', label: 'Item material cost', align: 'right', render: (row) => <MissingValue>{formatReportCurrency(row.materialCost)}</MissingValue>, exportValue: (row) => formatReportCurrency(row.materialCost) },
    { key: 'referenceDrawing', label: 'Reference drawing', render: (row) => row.referenceDrawing || <MissingValue /> },
  ];

  const materialColumns = [
    { key: 'bomId', label: 'BOM' },
    { key: 'bomRevision', label: 'BOM revision' },
    { key: 'projectName', label: 'Project' },
    { key: 'materialCode', label: 'Material' },
    { key: 'quantity', label: 'Quantity', align: 'right' },
    { key: 'unit', label: 'UOM' },
    { key: 'rate', label: 'Recorded rate', align: 'right', render: (row) => row.rate == null ? <MissingValue>Not recorded</MissingValue> : formatReportCurrency(row.rate), exportValue: (row) => row.rate == null ? 'Not recorded' : formatReportCurrency(row.rate) },
    { key: 'amount', label: 'Calculated amount', align: 'right', render: (row) => row.amount == null ? <MissingValue>Not calculated</MissingValue> : formatReportCurrency(row.amount), exportValue: (row) => row.amount == null ? 'Not calculated' : formatReportCurrency(row.amount) },
    { key: 'partNumbers', label: 'Part references', render: (row) => row.partNumbers.join(', ') || <MissingValue /> },
  ];

  const totalCost = estimatedRows.reduce((sum, row) => sum + (row.totalCost || 0), 0);

  return (
    <div className="rdash">
      <ReportKpiGrid
        items={[
          { key: 'boms', label: 'BOM records', value: rows.length, sub: 'Filtered BOM records', icon: FileText, tone: 'teal', onClick: clear },
          { key: 'items', label: 'BOM items', value: itemRows.length, sub: 'Actual item rows in filtered BOMs', icon: Box, tone: 'blue' },
          {
            key: 'cost',
            label: 'Recorded cost total',
            value: totalCost,
            format: formatReportCurrency,
            sub: 'Only actual estimate totals',
            icon: ClipboardCheck,
            tone: 'emerald',
          },
          { key: 'estimated', label: 'Estimated BOMs', value: estimatedRows.length, sub: 'Cost estimate record exists', icon: CheckCircle2, tone: 'sky' },
          { key: 'released', label: 'Released BOMs', value: rows.filter((row) => row.status === 'Released').length, sub: 'Recorded BOM status', icon: ClipboardCheck, tone: 'purple' },
          { key: 'missing', label: 'BOMs without cost', value: rows.length - estimatedRows.length, sub: 'Missing cost is not zero', icon: AlertTriangle, tone: 'amber' },
        ]}
      />

      <section className="rdash-section" aria-label="BOM and cost analytics">
        <ReportSectionHead title="BOM and cost analytics" note="BOM status, recorded estimate totals, material cost and material quantities from the filtered records." />
        <div className="rdash-grid rdash-grid-3">
          <ReportCard className="rdash-card" title="BOM status" subtitle="BOM statuses from Module 09.">
            {statusData.length ? (
              <AnimatedDonut
                data={statusData}
                centerLabel="BOMs"
                ariaLabel="BOM status distribution"
                onSelect={(item) => open('status', item.label)}
              />
            ) : <ReportEmpty />}
          </ReportCard>

          <ReportCard className="rdash-card" title="Cost category breakdown" subtitle="Material lines versus recorded manufacturing cost. Missing values are excluded, not treated as zero.">
            {compositionData.length ? (
              <AnimatedDonut
                data={compositionData}
                centerLabel="Cost"
                ariaLabel="Cost category breakdown"
                formatValue={formatReportCurrency}
              />
            ) : <ReportEmpty title="No recorded cost" message="No material amount or manufacturing cost is recorded in this scope." />}
          </ReportCard>

          <ReportCard className="rdash-card" title="Recorded cost by project" subtitle="Sum of actual cost-estimate totals per project.">
            {costByProject.length ? (
              <AnimatedBars
                data={costByProject}
                ariaLabel="Recorded cost by project"
                formatValue={formatReportCurrency}
                axisWidth={58}
                onSelect={(item) => open('project', item.label)}
              />
            ) : <ReportEmpty title="No recorded cost estimates" message="No BOM in the current filters has a recorded total cost." />}
          </ReportCard>

          <ReportCard className="rdash-card rdash-card-wide" title="Material quantity distribution" subtitle="Summed material quantities from recorded BOM material lines.">
            {quantityByMaterial.length ? (
              <AnimatedBars
                data={quantityByMaterial}
                ariaLabel="Material quantity distribution"
              />
            ) : <ReportEmpty title="No material quantities" message="No BOM material line records a quantity in this scope." />}
          </ReportCard>
        </div>
      </section>

      <ReportDrill
        title="BOM and cost summary"
        subtitle="Source: Module 09 BOM records and their recorded cost estimates. Costs are not recalculated from missing item prices."
        columns={columns}
        rows={drillRows}
        filename="module14-bom-cost-summary.csv"
        ariaLabel="BOM and cost summary"
        filterLabel={drill?.label}
        onClearFilter={clear}
      />

      <ReportDrill
        title="BOM item detail"
        subtitle="Part, assembly, material, quantity and unit cost actually recorded on BOM lines."
        columns={itemColumns}
        rows={itemRows}
        filename="module14-bom-items.csv"
        ariaLabel="BOM item detail"
        getRowId={(row) => row.rowKey}
      />

      <ReportDrill
        title="Material-wise summary"
        subtitle="Aggregated BOM material lines. Rates and amounts remain blank where the source rate is missing."
        columns={materialColumns}
        rows={materialRows}
        filename="module14-bom-materials.csv"
        ariaLabel="Material-wise BOM summary"
        getRowId={(row) => row.rowKey}
      />

      <DataNote>
        Unit costs of zero are shown as Not recorded because the source record uses zero as an unpopulated value. Total BOM costs come only from actual estimate totalCost fields. The report never multiplies missing quantities or prices to manufacture a cost. Each retained BOM has zero or one cost estimate record, so a revision-to-revision cost comparison cannot be produced.
      </DataNote>
    </div>
  );
}
