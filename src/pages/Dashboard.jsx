import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  ClipboardList,
  Clock3,
  DraftingCompass,
  Eye,
  FileCheck2,
  FolderKanban,
  Gauge,
  History,
  LayoutDashboard,
  Pencil,
  PieChart,
  Plus,
  RefreshCw,
  SearchX,
  SlidersHorizontal,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Breadcrumb,
  Button,
  Card,
  DataTable,
  EmptyState,
  PageHeader,
  PageLayout,
  Pagination,
  SearchInput,
  Select,
  StatusBadge,
  Toolbar,
} from '../components/common';
import {
  AnimatedBarChart,
  DashboardKpi,
  ProgressMeter,
  StatusDonut,
  TrendLineChart,
} from '../components/dashboard/DashboardVisuals';
import { useApprovals } from '../context/ApprovalsContext';
import { useCad } from '../context/CadContext';
import { usePlanning } from '../context/PlanningContext';
import { useProjects } from '../context/ProjectsContext';
import { addDays, formatDate, TODAY } from '../data/projectData';
import './dashboard.css';

const PAGE_SIZE_OPTIONS = [5, 10, 25];

const DATE_RANGES = [
  { value: '30', label: 'Last 30 days', days: 30 },
  { value: '90', label: 'Last 90 days', days: 90 },
  { value: '180', label: 'Last 6 months', days: 180 },
  { value: 'all', label: 'All time', days: 0 },
];

const PROJECT_STATUS_ORDER = [
  'New Request',
  'Under Planning',
  'Design In Progress',
  'Under Review',
  'Approval Pending',
  'Approved',
  'Transferred',
  'Manufacturing In Progress',
  'Completed',
  'On Hold',
  'Cancelled',
];

const PROJECT_STATUS_COLORS = {
  'New Request': '#94A3B8',
  'Under Planning': '#E9A23B',
  'Design In Progress': '#3676D9',
  'Under Review': '#7C6BD6',
  'Approval Pending': '#E9A23B',
  Approved: '#16834A',
  Transferred: '#0D9488',
  'Manufacturing In Progress': '#0891B2',
  Completed: '#16834A',
  'On Hold': '#64748B',
  Cancelled: '#DC5252',
};

/** Tones for the dashboard progress meters. */
function progressTone(status) {
  if (status === 'Completed') return 'green';
  if (status === 'Cancelled' || status === 'On Hold') return 'red';
  return 'teal';
}

const OPEN_REVIEW_STATUSES = [
  'Draft',
  'Under Engineering Review',
  'Under Manufacturing Review',
  'Pending Client Submission',
  'Submitted to Client',
  'Under Client Review',
  'Changes Requested',
  'Ready for Final Approval',
];

/** Statuses that are in flight and therefore shown as "current" work. */
const CURRENT_STATUSES = [
  'Under Planning',
  'Design In Progress',
  'Under Review',
  'Approval Pending',
  'Approved',
  'Transferred',
  'Manufacturing In Progress',
];

/** Statuses (or the delayed flag) that genuinely need attention. */
const PENDING_STATUSES = ['New Request', 'Under Planning', 'Under Review', 'Approval Pending', 'On Hold'];

const DONE_STATUSES = ['Completed', 'Cancelled'];

const PENDING_ACTIVITY = {
  'New Request': 'Project intake not started',
  'Under Planning': 'Design plan and task allocation pending',
  'Under Review': 'Submitted design awaiting review',
  'Approval Pending': 'Awaiting approval decision',
  'On Hold': 'On hold — decision required to resume',
};

const WORKLOAD_BUCKETS = [
  { label: '0–25%', min: 0, max: 25 },
  { label: '26–50%', min: 26, max: 50 },
  { label: '51–75%', min: 51, max: 75 },
  { label: '76–100%', min: 76, max: 100 },
];

function countBy(rows, keyFn) {
  const map = new Map();
  rows.forEach((row) => {
    const key = keyFn(row);
    if (!key) return;
    map.set(key, (map.get(key) || 0) + 1);
  });
  return [...map.entries()].map(([label, value]) => ({ label, value }));
}

function monthKey(value) {
  return typeof value === 'string' && value.length >= 7 ? value.slice(0, 7) : '';
}

function monthLabel(key) {
  const date = new Date(`${key}-01T00:00:00`);
  if (Number.isNaN(date.getTime())) return key;
  return date.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
}

function monthBounds(key) {
  const start = new Date(`${key}-01T00:00:00`);
  const end = new Date(start);
  end.setMonth(end.getMonth() + 1);
  end.setDate(0);
  const iso = (date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
      date.getDate(),
    ).padStart(2, '0')}`;
  return { start: iso(start), end: iso(end) };
}

/** "Last N days" range start; `all` returns an empty string (no lower bound). */
function rangeStart(rangeValue) {
  const range = DATE_RANGES.find((item) => item.value === rangeValue);
  return range?.days ? addDays(TODAY, -range.days) : '';
}

/** True when [from, to] overlaps the selected range (dates are ISO `YYYY-MM-DD`). */
function inRange(fromIso, toIso, rangeValue) {
  const start = rangeStart(rangeValue);
  if (!start) return true;
  if (!fromIso && !toIso) return true;
  const from = fromIso || toIso;
  const to = toIso || fromIso;
  return from <= TODAY && to >= start;
}

/** Months to plot for the trend chart: the range window, or the portfolio history. */
function trendMonths(rangeValue, projects) {
  const todayMonth = TODAY.slice(0, 7);
  const start = rangeStart(rangeValue);
  let firstMonth = start ? start.slice(0, 7) : '';
  if (!firstMonth) {
    const starts = projects.map((project) => monthKey(project.start)).filter(Boolean).sort();
    firstMonth = starts[0] || todayMonth;
  }

  const months = [];
  let cursor = new Date(`${firstMonth}-01T00:00:00`);
  while (months.length < 12) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
    if (key > todayMonth) break;
    months.push(key);
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  }
  return months;
}

function domainLabel(domain) {
  return String(domain || '').replace(' Design', '');
}

function lastActivityOf(project) {
  const history = Array.isArray(project.history) ? project.history : [];
  const latest = history.reduce(
    (max, entry) => (entry?.at && entry.at > max ? entry.at : max),
    '',
  );
  return latest.slice(0, 10) || project.start || '';
}

function paginate(rows, page, pageSize) {
  const totalCount = rows.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const pageInfo = `Showing ${totalCount > 0 ? (currentPage - 1) * pageSize + 1 : 0}-${Math.min(
    currentPage * pageSize,
    totalCount,
  )} of ${totalCount}`;
  return { totalCount, totalPages, currentPage, pageRows, pageInfo };
}

/**
 * Overall dashboard — analytics first.
 *
 * Header → KPI cards → project status donut + monthly trend → domain columns +
 * workload histogram → project progress overview + pending work → recent
 * projects → the three registers (current projects, pending projects, drawings).
 * Every figure is derived from the live project, planning, drawing and approval
 * contexts; completed-project history is not part of the records, so the
 * completion trend is shown as unavailable rather than estimated.
 */
export default function Dashboard() {
  const navigate = useNavigate();
  const { projects, team } = useProjects();
  const { tasks } = usePlanning();
  const { drawings } = useCad();
  const { reviews } = useApprovals();

  const [dateRange, setDateRange] = useState('90');
  const [focusStatus, setFocusStatus] = useState('');
  const [focusDomain, setFocusDomain] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const [projectSearch, setProjectSearch] = useState('');
  const [projectStatus, setProjectStatus] = useState('All');
  const [projectSort, setProjectSort] = useState({ key: 'id', direction: 'asc' });
  const [projectPage, setProjectPage] = useState(1);
  const [projectPageSize, setProjectPageSize] = useState(5);

  const [pendingSearch, setPendingSearch] = useState('');
  const [pendingPage, setPendingPage] = useState(1);
  const [pendingPageSize, setPendingPageSize] = useState(5);

  const [drawingSearch, setDrawingSearch] = useState('');
  const [drawingStatus, setDrawingStatus] = useState('All');
  const [drawingSort, setDrawingSort] = useState({ key: 'drawingNumber', direction: 'asc' });
  const [drawingPage, setDrawingPage] = useState(1);
  const [drawingPageSize, setDrawingPageSize] = useState(5);

  useEffect(() => {
    if (!refreshing) return undefined;
    const timer = setTimeout(() => setRefreshing(false), 700);
    return () => clearTimeout(timer);
  }, [refreshing]);

  /* ------------------------------------------------------------------ data */
  const liveProjects = useMemo(() => projects.filter((project) => !project.archived), [projects]);

  const rangeProjects = useMemo(
    () =>
      liveProjects.filter((project) =>
        inRange(project.start, project.target || project.start, dateRange),
      ),
    // refreshTick re-reads the live registers after a manual refresh.
    [liveProjects, dateRange, refreshTick],
  );

  const rangeDrawings = useMemo(
    () =>
      drawings.filter((drawing) => inRange(drawing.drawingDate, drawing.drawingDate, dateRange)),
    [drawings, dateRange, refreshTick],
  );

  const rangeReviews = useMemo(
    () =>
      reviews.filter((review) =>
        inRange(review.reviewDate || review.submittedAt, review.reviewDate || review.submittedAt, dateRange),
      ),
    [reviews, dateRange, refreshTick],
  );

  const rangeTasks = useMemo(
    () => tasks.filter((task) => inRange(task.due, task.due, dateRange)),
    [tasks, dateRange, refreshTick],
  );

  const domainProjects = useMemo(
    () =>
      focusDomain
        ? rangeProjects.filter((project) => project.domain === focusDomain)
        : rangeProjects,
    [rangeProjects, focusDomain],
  );

  const statusProjects = useMemo(
    () =>
      focusStatus
        ? rangeProjects.filter((project) => project.status === focusStatus)
        : rangeProjects,
    [rangeProjects, focusStatus],
  );

  const scopedProjects = useMemo(
    () =>
      statusProjects.filter((project) => !focusDomain || project.domain === focusDomain),
    [statusProjects, focusDomain],
  );

  const activeProjects = scopedProjects.filter(
    (project) => !DONE_STATUSES.includes(project.status),
  );
  const pendingProjects = scopedProjects.filter(
    (project) => PENDING_STATUSES.includes(project.status) || project.delayed,
  );
  const completedCount = scopedProjects.filter((project) => project.status === 'Completed').length;
  const releasedDrawings = rangeDrawings.filter(
    (drawing) => drawing.approvalStatus === 'Released',
  ).length;
  const openReviews = rangeReviews.filter((review) =>
    OPEN_REVIEW_STATUSES.includes(review.status),
  );
  const pendingTaskCount = rangeTasks.filter(
    (task) => !['Completed', 'Cancelled'].includes(task.status),
  ).length;
  const averageProgress = activeProjects.length
    ? Math.round(
        activeProjects.reduce((sum, project) => sum + (Number(project.progress) || 0), 0) /
          activeProjects.length,
      )
    : 0;

  const rangeCount = rangeProjects.length;

  /* ------------------------------------------------------------------ KPIs */
  const kpis = [
    {
      key: 'total-projects',
      icon: FolderKanban,
      label: 'Total Projects',
      value: scopedProjects.length,
      sub: focusStatus || focusDomain
        ? 'Projects under the active filters'
        : 'Projects in the selected range',
      tone: 'teal',
      to: '/projects',
    },
    {
      key: 'active-projects',
      icon: TrendingUp,
      label: 'Active Projects',
      value: activeProjects.length,
      sub: 'Not completed or cancelled',
      tone: 'blue',
      to: '/projects',
    },
    {
      key: 'pending-projects',
      icon: Clock3,
      label: 'Pending Projects',
      value: pendingProjects.length,
      sub: 'Awaiting action or delayed',
      tone: 'orange',
      to: '/projects/project-status',
    },
    {
      key: 'completed-projects',
      icon: FileCheck2,
      label: 'Completed Projects',
      value: completedCount,
      sub: 'Design work closed',
      tone: 'green',
      to: '/projects/project-status',
    },
    {
      key: 'total-drawings',
      icon: DraftingCompass,
      label: 'Total Drawings',
      value: rangeDrawings.length,
      sub: 'Drawing register in range',
      tone: 'blue',
      to: '/cad-management/drawing-register',
    },
    {
      key: 'released-drawings',
      icon: FileCheck2,
      label: 'Released Drawings',
      value: releasedDrawings,
      sub: `Of ${rangeDrawings.length} registered drawings`,
      tone: 'green',
      to: '/cad-management/releases',
    },
    {
      key: 'pending-reviews',
      icon: ClipboardList,
      label: 'Pending Reviews',
      value: openReviews.length,
      sub: 'Design approval queue',
      tone: 'purple',
      to: '/design-review',
    },
    {
      key: 'design-progress',
      icon: Gauge,
      label: 'Design Progress',
      value: averageProgress,
      suffix: '%',
      sub: `Average across ${activeProjects.length} active projects`,
      tone: 'teal',
      to: '/projects/project-status',
    },
  ];

  /* ---------------------------------------------------------------- charts */
  const statusDonutData = useMemo(
    () =>
      countBy(domainProjects, (project) => project.status)
        .sort(
          (left, right) =>
            PROJECT_STATUS_ORDER.indexOf(left.label) - PROJECT_STATUS_ORDER.indexOf(right.label),
        )
        .map((row) => ({
          key: row.label,
          label: row.label,
          value: row.value,
          color: PROJECT_STATUS_COLORS[row.label] || '#64748B',
        })),
    [domainProjects],
  );

  const domainBarData = useMemo(
    () =>
      countBy(statusProjects, (project) => project.domain)
        .sort((left, right) => right.value - left.value)
        .map((row) => ({
          key: row.label,
          label: domainLabel(row.label),
          fullLabel: row.label,
          value: row.value,
          color: '#3676D9',
        })),
    [statusProjects],
  );

  const workloadData = useMemo(
    () =>
      WORKLOAD_BUCKETS.map((bucket) => ({
        key: bucket.label,
        label: bucket.label,
        value: team.filter((member) => {
          const allocation = Number(member.allocation) || 0;
          return allocation >= bucket.min && allocation <= bucket.max;
        }).length,
        color: '#0D9488',
      })),
    [team],
  );

  const trendData = useMemo(
    () =>
      trendMonths(dateRange, domainProjects).map((month) => {
        const { start, end } = monthBounds(month);
        const started = domainProjects.filter(
          (project) => monthKey(project.start) === month,
        ).length;
        const active = domainProjects.filter(
          (project) =>
            project.start &&
            project.start <= end &&
            (project.target || project.start) >= start &&
            project.status !== 'Cancelled',
        ).length;
        return { key: month, label: monthLabel(month), started, active };
      }),
    [dateRange, domainProjects],
  );

  const trendSeries = [
    { key: 'started', label: 'Projects started', color: '#075E54' },
    { key: 'active', label: 'Active portfolio', color: '#3676D9' },
  ];

  const progressOverview = [...activeProjects]
    .sort((left, right) => (Number(right.progress) || 0) - (Number(left.progress) || 0))
    .slice(0, 6);

  const recentProjects = useMemo(
    () =>
      [...scopedProjects]
        .sort((left, right) => lastActivityOf(right).localeCompare(lastActivityOf(left)))
        .slice(0, 6),
    [scopedProjects],
  );

  const fullDomainLabel = focusDomain || '';
  const rangeLabel = DATE_RANGES.find((range) => range.value === dateRange)?.label || 'All time';
  const hasFocus = Boolean(focusStatus || focusDomain);

  const clearFocus = () => {
    setFocusStatus('');
    setFocusDomain('');
  };

  const toggleStatusFocus = (item) =>
    setFocusStatus((previous) => (previous === item.key ? '' : item.key));
  const toggleDomainFocus = (item) =>
    setFocusDomain((previous) => (previous === item.key ? '' : item.key));

  const handleRefresh = () => {
    clearFocus();
    setRefreshTick((tick) => tick + 1);
    setRefreshing(true);
  };

  /* --------------------------------------------------------- current table */
  const currentProjects = useMemo(
    () => liveProjects.filter((project) => CURRENT_STATUSES.includes(project.status)),
    [liveProjects],
  );

  const projectStatusOptions = [
    { value: 'All', label: 'All statuses' },
    ...[...new Set(liveProjects.map((project) => project.status))]
      .sort()
      .map((status) => ({ value: status, label: status })),
  ];

  const filteredCurrentProjects = useMemo(() => {
    const query = projectSearch.trim().toLowerCase();
    return currentProjects.filter((project) => {
      if (projectStatus !== 'All' && project.status !== projectStatus) return false;
      if (!query) return true;
      return [
        project.id,
        project.name,
        project.customer,
        project.department,
        project.manager,
        project.product,
        project.status,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query);
    });
  }, [currentProjects, projectSearch, projectStatus]);

  const sortedCurrentProjects = useMemo(() => {
    const rows = [...filteredCurrentProjects];
    rows.sort((left, right) => {
      const a = String(left[projectSort.key] ?? '');
      const b = String(right[projectSort.key] ?? '');
      const result = a.localeCompare(b, undefined, { numeric: true });
      return projectSort.direction === 'asc' ? result : -result;
    });
    return rows;
  }, [filteredCurrentProjects, projectSort]);

  const currentPageData = paginate(sortedCurrentProjects, projectPage, projectPageSize);

  /* --------------------------------------------------------- pending table */
  const allPendingProjects = useMemo(
    () =>
      liveProjects.filter(
        (project) => PENDING_STATUSES.includes(project.status) || project.delayed,
      ),
    [liveProjects],
  );

  const filteredPendingProjects = useMemo(() => {
    const query = pendingSearch.trim().toLowerCase();
    if (!query) return allPendingProjects;
    return allPendingProjects.filter((project) =>
      [project.id, project.name, project.manager, project.customer, project.status]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query),
    );
  }, [allPendingProjects, pendingSearch]);

  const pendingPageData = paginate(filteredPendingProjects, pendingPage, pendingPageSize);

  /* -------------------------------------------------------- drawings table */
  const drawingStatusOptions = [
    { value: 'All', label: 'All statuses' },
    ...[...new Set(drawings.map((drawing) => drawing.approvalStatus))]
      .sort()
      .map((status) => ({ value: status, label: status })),
  ];

  const projectNameById = useMemo(() => {
    const map = new Map();
    liveProjects.forEach((project) => map.set(project.id, project.name));
    return map;
  }, [liveProjects]);

  const filteredDrawings = useMemo(() => {
    const query = drawingSearch.trim().toLowerCase();
    return drawings.filter((drawing) => {
      if (drawingStatus !== 'All' && drawing.approvalStatus !== drawingStatus) return false;
      if (!query) return true;
      return [
        drawing.drawingNumber,
        drawing.title,
        drawing.projectId,
        projectNameById.get(drawing.projectId),
        drawing.drawingType,
        drawing.approvalStatus,
        drawing.revision,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(query);
    });
  }, [drawings, drawingSearch, drawingStatus, projectNameById]);

  const sortedDrawings = useMemo(() => {
    const rows = [...filteredDrawings];
    rows.sort((left, right) => {
      const a = String(left[drawingSort.key] ?? '');
      const b = String(right[drawingSort.key] ?? '');
      const result = a.localeCompare(b, undefined, { numeric: true });
      return drawingSort.direction === 'asc' ? result : -result;
    });
    return rows;
  }, [filteredDrawings, drawingSort]);

  const drawingPageData = paginate(sortedDrawings, drawingPage, drawingPageSize);

  /* --------------------------------------------------------------- columns */
  const currentColumns = [
    { key: 'id', label: 'Project No.', width: 126, sortable: true, render: (row) => <span className="cell-id">{row.id}</span> },
    { key: 'name', label: 'Project Name', sortable: true, render: (row) => <span className="cell-strong">{row.name}</span> },
    {
      key: 'customer',
      label: 'Customer',
      render: (row) => <span className="cell-muted">{row.customer || row.department || '—'}</span>,
    },
    { key: 'manager', label: 'Project Manager', width: 132, sortable: true },
    {
      key: 'progress',
      label: 'Progress',
      width: 150,
      sortable: true,
      render: (row) => (
        <span className="progress-cell">
          <ProgressMeter value={row.progress} tone={progressTone(row.status)} />
          <span className="progress-value">{Number(row.progress) || 0}%</span>
        </span>
      ),
    },
    {
      key: 'target',
      label: 'Target Date',
      width: 120,
      sortable: true,
      render: (row) => <span className="cell-muted">{formatDate(row.target)}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      width: 148,
      sortable: true,
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  const pendingColumns = [
    { key: 'id', label: 'Project No.', width: 126, render: (row) => <span className="cell-id">{row.id}</span> },
    { key: 'name', label: 'Project Name', render: (row) => <span className="cell-strong">{row.name}</span> },
    { key: 'stage', label: 'Current Stage', width: 140, render: (row) => <span className="cell-muted">{row.status}</span> },
    {
      key: 'activity',
      label: 'Pending Activity',
      render: (row) =>
        PENDING_ACTIVITY[row.status] || (row.delayed ? 'Past target date — needs attention' : '—'),
    },
    { key: 'manager', label: 'Assigned To', width: 132, render: (row) => <span className="cell-person">{row.manager || '—'}</span> },
    {
      key: 'start',
      label: 'Pending Since',
      width: 120,
      render: (row) => <span className="cell-muted">{formatDate(row.start)}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      width: 140,
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  const drawingColumns = [
    {
      key: 'drawingNumber',
      label: 'Drawing Number',
      width: 150,
      sortable: true,
      render: (row) => <span className="cell-id">{row.drawingNumber}</span>,
    },
    {
      key: 'title',
      label: 'Drawing Title',
      sortable: true,
      render: (row) => <span className="cell-strong">{row.title}</span>,
    },
    {
      key: 'projectId',
      label: 'Project',
      width: 150,
      sortable: true,
      render: (row) => (
        <span className="cell-project">
          <span className="cell-id">{row.projectId}</span>
          <span className="cell-muted">{projectNameById.get(row.projectId) || '—'}</span>
        </span>
      ),
    },
    {
      key: 'revision',
      label: 'Revision',
      width: 92,
      align: 'center',
      sortable: true,
      render: (row) => <span className="chip">Rev {row.revision}</span>,
    },
    { key: 'drawingType', label: 'Drawing Type', width: 170, sortable: true },
    {
      key: 'approvalStatus',
      label: 'Status',
      width: 132,
      sortable: true,
      render: (row) => <StatusBadge status={row.approvalStatus} />,
    },
    {
      key: 'drawingDate',
      label: 'Last Updated',
      width: 120,
      sortable: true,
      render: (row) => <span className="cell-muted">{formatDate(row.drawingDate)}</span>,
    },
  ];

  const toggleProjectSort = (key) =>
    setProjectSort((previous) =>
      previous.key === key
        ? { key, direction: previous.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' },
    );

  const toggleDrawingSort = (key) =>
    setDrawingSort((previous) =>
      previous.key === key
        ? { key, direction: previous.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' },
    );

  return (
    <PageLayout
      breadcrumb={<Breadcrumb items={[{ label: 'Dashboard' }]} />}
      header={
        <PageHeader
          icon={LayoutDashboard}
          title="Mechanical Design Dashboard"
          subtitle="Live engineering analytics across projects, drawings, design tasks and approvals — every figure is read from the working registers."
          actions={
            <>
              <div className="dash-range-control">
                <Select
                  id="dash-date-range"
                  label=""
                  options={DATE_RANGES.map((range) => ({ value: range.value, label: range.label }))}
                  value={dateRange}
                  onChange={(event) => {
                    setDateRange(event.target.value);
                    clearFocus();
                  }}
                  aria-label="Dashboard date range"
                />
              </div>
              <Button
                variant="secondary"
                icon={RefreshCw}
                onClick={handleRefresh}
                className={refreshing ? 'dash-refreshing' : undefined}
              >
                Refresh
              </Button>
              <Button icon={Plus} onClick={() => navigate('/projects/new-project')}>
                New Project
              </Button>
              <Button
                variant="secondary"
                icon={SlidersHorizontal}
                onClick={() => navigate('/settings/project-templates')}
              >
                Project Templates
              </Button>
              <Button
                variant="secondary"
                icon={ClipboardList}
                onClick={() => navigate('/projects')}
              >
                View All Tasks
              </Button>
            </>
          }
        />
      }
    >
      <div className="dash-board">
        {(hasFocus || dateRange !== 'all') && (
          <div className="dash-filter-bar">
            <span className="dash-filter-caption">Filters</span>
            {dateRange !== 'all' && (
              <span className="dash-chip">Date · {rangeLabel}</span>
            )}
            {focusStatus && (
              <button
                type="button"
                className="dash-chip is-clear"
                onClick={() => setFocusStatus('')}
              >
                Status · {focusStatus} <span aria-hidden="true">×</span>
              </button>
            )}
            {focusDomain && (
              <button
                type="button"
                className="dash-chip is-clear"
                onClick={() => setFocusDomain('')}
              >
                Domain · {fullDomainLabel} <span aria-hidden="true">×</span>
              </button>
            )}
            {hasFocus && (
              <button type="button" className="dash-chip dash-chip-reset" onClick={clearFocus}>
                Clear focus filters
              </button>
            )}
            <span className="dash-filter-count">
              {rangeCount} project{rangeCount === 1 ? '' : 's'} in view
            </span>
          </div>
        )}

        {/* 1 — KPI cards */}
        <div className="dash-kpi-grid">
          {kpis.map((kpi) => (
            <DashboardKpi
              key={kpi.key}
              icon={kpi.icon}
              label={kpi.label}
              value={kpi.value}
              suffix={kpi.suffix}
              sub={kpi.sub}
              tone={kpi.tone}
              onClick={() => navigate(kpi.to)}
            />
          ))}
        </div>

        {/* 2 — project status donut + monthly trend */}
        <div className="dash-chart-grid">
          <Card
            icon={PieChart}
            title="Project Status Distribution"
            subtitle="Live projects by current workflow status"
            className="dash-chart-card"
            bodyClassName="dash-chart-body"
            actions={
              <button
                type="button"
                className="dash-link"
                onClick={() => navigate('/projects/project-status')}
              >
                Project Status <ArrowRight aria-hidden="true" />
              </button>
            }
          >
            {statusDonutData.length > 0 ? (
              <StatusDonut
                data={statusDonutData}
                centerValue={domainProjects.length}
                centerLabel="Projects"
                selectedKey={focusStatus}
                onSelect={toggleStatusFocus}
                ariaLabel="Projects by status"
              />
            ) : (
              <p className="dash-chart-note">No projects fall inside the current filters.</p>
            )}
          </Card>

          <Card
            icon={TrendingUp}
            title="Project Growth & Progress"
            subtitle="Monthly project starts and active portfolio, derived from project dates"
            className="dash-chart-card"
            bodyClassName="dash-chart-body"
          >
            {trendData.length >= 2 ? (
              <TrendLineChart
                data={trendData}
                series={trendSeries}
                ariaLabel="Projects started and active portfolio by month"
              />
            ) : (
              <p className="dash-chart-note">
                Not enough dated projects to plot a monthly trend for this range.
              </p>
            )}
            <p className="dash-chart-footnote">
              Completion history is not recorded on projects, so a monthly completed trend
              cannot be shown.
            </p>
          </Card>
        </div>

        {/* 3 — engineering domain columns + workload histogram */}
        <div className="dash-chart-grid">
          <Card
            icon={BarChart3}
            title="Projects by Engineering Domain"
            subtitle="Portfolio spread across mechanical design disciplines"
            className="dash-chart-card"
            bodyClassName="dash-chart-body"
          >
            {domainBarData.length > 0 ? (
              <AnimatedBarChart
                data={domainBarData}
                variant="column"
                selectedKey={focusDomain}
                onSelect={toggleDomainFocus}
                xLabel="Engineering domain"
                yLabel="Projects"
                ariaLabel="Projects by engineering domain"
              />
            ) : (
              <p className="dash-chart-note">No projects match the current filters.</p>
            )}
          </Card>

          <Card
            icon={Users}
            title="Engineering Workload Distribution"
            subtitle="Engineers grouped by their project allocation percentage"
            className="dash-chart-card"
            bodyClassName="dash-chart-body"
          >
            {workloadData.some((bucket) => bucket.value > 0) ? (
              <AnimatedBarChart
                data={workloadData}
                variant="histogram"
                xLabel="Allocation band"
                yLabel="Engineers"
                ariaLabel="Engineers grouped by allocation percentage"
              />
            ) : (
              <p className="dash-chart-note">No team allocation records are available.</p>
            )}
          </Card>
        </div>

        {/* 4 — project progress + pending work */}
        <div className="dash-chart-grid">
          <Card
            icon={Activity}
            title="Project Progress Overview"
            subtitle="Design completion of the most advanced active projects"
            className="dash-chart-card"
            bodyClassName="dash-progress-body"
            actions={
              <button
                type="button"
                className="dash-link"
                onClick={() => navigate('/projects')}
              >
                All Projects <ArrowRight aria-hidden="true" />
              </button>
            }
          >
            {progressOverview.length > 0 ? (
              <ul className="dash-progress-list">
                {progressOverview.map((project) => (
                  <li key={project.id}>
                    <button
                      type="button"
                      className="dash-progress-row"
                      onClick={() => navigate(`/projects/${project.id}`)}
                    >
                      <span className="dash-progress-main">
                        <span className="dash-progress-id">{project.id}</span>
                        <span className="dash-progress-name" title={project.name}>
                          {project.name}
                        </span>
                      </span>
                      <span className="dash-progress-status">
                        <StatusBadge status={project.status} />
                      </span>
                      <span className="dash-progress-track">
                        <ProgressMeter value={project.progress} tone={progressTone(project.status)} />
                      </span>
                      <span className="dash-progress-percent">
                        {Number(project.progress) || 0}%
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="dash-chart-note">No active projects are in progress.</p>
            )}
          </Card>

          <Card
            icon={ClipboardList}
            title="Pending Project Work"
            subtitle="Outstanding work across projects, design tasks and approvals"
            className="dash-chart-card"
            bodyClassName="dash-pending-body"
          >
            <div className="dash-pending-grid">
              <button
                type="button"
                className="dash-pending-tile tone-orange"
                onClick={() => navigate('/projects/project-status')}
              >
                <span className="dash-pending-value">{pendingProjects.length}</span>
                <span className="dash-pending-label">Pending Projects</span>
                <span className="dash-pending-foot">Needs action</span>
              </button>
              <button
                type="button"
                className="dash-pending-tile tone-blue"
                onClick={() => navigate('/projects')}
              >
                <span className="dash-pending-value">{pendingTaskCount}</span>
                <span className="dash-pending-label">Pending Tasks</span>
                <span className="dash-pending-foot">Open design tasks</span>
              </button>
              <button
                type="button"
                className="dash-pending-tile tone-purple"
                onClick={() => navigate('/design-review')}
              >
                <span className="dash-pending-value">{openReviews.length}</span>
                <span className="dash-pending-label">Open Reviews</span>
                <span className="dash-pending-foot">Approval queue</span>
              </button>
              <button
                type="button"
                className="dash-pending-tile tone-green"
                onClick={() => navigate('/projects/project-status')}
              >
                <span className="dash-pending-value">{completedCount}</span>
                <span className="dash-pending-label">Completed Projects</span>
                <span className="dash-pending-foot">Closed in range</span>
              </button>
            </div>
          </Card>
        </div>

        {/* 5 — recent projects */}
        <Card
          icon={History}
          title="Recent Projects"
          subtitle="Latest recorded activity; projects without history use their start date"
          className="dash-chart-card"
          bodyClassName="dash-recent-body"
          actions={
            <button
              type="button"
              className="dash-link"
              onClick={() => navigate('/projects')}
            >
              All Projects <ArrowRight aria-hidden="true" />
            </button>
          }
        >
          {recentProjects.length > 0 ? (
            <ul className="dash-recent-list">
              {recentProjects.map((project) => (
                <li key={project.id}>
                  <button
                    type="button"
                    className="dash-recent-row"
                    onClick={() => navigate(`/projects/${project.id}`)}
                  >
                    <span className="dash-recent-id">{project.id}</span>
                    <span className="dash-recent-name" title={project.name}>
                      {project.name}
                    </span>
                    <span className="dash-recent-status">
                      <StatusBadge status={project.status} />
                    </span>
                    <span className="dash-recent-date">{formatDate(lastActivityOf(project))}</span>
                    <span className="dash-recent-track">
                      <ProgressMeter value={project.progress} tone={progressTone(project.status)} />
                    </span>
                    <span className="dash-recent-percent">
                      {Number(project.progress) || 0}%
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="dash-chart-note">No project activity is recorded in the current filters.</p>
          )}
        </Card>

        {/* 6 — current projects table */}
        <Card
          icon={FolderKanban}
          title="Current Projects"
          subtitle="Projects that are actively moving through the design workflow"
          className="dash-table-card"
          bodyClassName="dash-table-body"
          actions={
            <button
              type="button"
              className="dash-link"
              onClick={() => navigate('/projects')}
            >
              All Projects <ArrowRight aria-hidden="true" />
            </button>
          }
        >
          <div className="dash-table-tools">
            <Toolbar
              left={
                <Select
                  id="dash-project-status"
                  label=""
                  options={projectStatusOptions}
                  value={projectStatus}
                  onChange={(event) => {
                    setProjectStatus(event.target.value);
                    setProjectPage(1);
                  }}
                />
              }
              right={
                <SearchInput
                  id="dash-project-search"
                  value={projectSearch}
                  onChange={(value) => {
                    setProjectSearch(value);
                    setProjectPage(1);
                  }}
                  placeholder="Search project, customer, manager..."
                  ariaLabel="Search current projects"
                />
              }
              count={currentPageData.pageInfo}
            />
          </div>

          <DataTable
            columns={currentColumns}
            rows={currentPageData.pageRows}
            sortKey={projectSort.key}
            sortDirection={projectSort.direction}
            onSort={toggleProjectSort}
            onRowClick={(row) => navigate(`/projects/${row.id}`)}
            rowActions={() => [{ key: 'view', label: 'Open project', icon: Eye }]}
            onRowAction={(key, row) => {
              if (key === 'view') navigate(`/projects/${row.id}`);
            }}
            ariaLabel="Current projects"
            emptyContent={
              <EmptyState
                icon={SearchX}
                title="No current projects"
                message="No projects match the current search or status filter."
              />
            }
          />

          <Pagination
            page={currentPageData.currentPage}
            totalPages={currentPageData.totalPages}
            pageSize={projectPageSize}
            pageSizeOptions={PAGE_SIZE_OPTIONS}
            pageInfo={currentPageData.pageInfo}
            onPageChange={setProjectPage}
            onPageSizeChange={(size) => {
              setProjectPageSize(size);
              setProjectPage(1);
            }}
          />
        </Card>

        {/* 7 — pending projects table */}
        <Card
          icon={Clock3}
          title="Pending Projects"
          subtitle="Projects waiting on planning, review, approval or a decision"
          className="dash-table-card"
          bodyClassName="dash-table-body"
          actions={
            <button
              type="button"
              className="dash-link"
              onClick={() => navigate('/projects/project-status')}
            >
              Project Status <ArrowRight aria-hidden="true" />
            </button>
          }
        >
          <div className="dash-table-tools">
            <Toolbar
              right={
                <SearchInput
                  id="dash-pending-search"
                  value={pendingSearch}
                  onChange={(value) => {
                    setPendingSearch(value);
                    setPendingPage(1);
                  }}
                  placeholder="Search pending project, activity..."
                  ariaLabel="Search pending projects"
                />
              }
              count={pendingPageData.pageInfo}
            />
          </div>

          <DataTable
            columns={pendingColumns}
            rows={pendingPageData.pageRows}
            onRowClick={(row) => navigate(`/projects/${row.id}`)}
            rowActions={() => [
              { key: 'view', label: 'Open project', icon: Eye },
              { key: 'edit', label: 'Edit project', icon: Pencil },
            ]}
            onRowAction={(key, row) => {
              if (key === 'view') navigate(`/projects/${row.id}`);
              if (key === 'edit') navigate(`/projects/new-project/${row.id}`);
            }}
            ariaLabel="Pending projects"
            emptyContent={
              <EmptyState
                icon={Clock3}
                title="Nothing pending"
                message="No project is currently waiting for action."
              />
            }
          />

          <Pagination
            page={pendingPageData.currentPage}
            totalPages={pendingPageData.totalPages}
            pageSize={pendingPageSize}
            pageSizeOptions={PAGE_SIZE_OPTIONS}
            pageInfo={pendingPageData.pageInfo}
            onPageChange={setPendingPage}
            onPageSizeChange={(size) => {
              setPendingPageSize(size);
              setPendingPage(1);
            }}
          />
        </Card>

        {/* 8 — drawings table */}
        <Card
          icon={DraftingCompass}
          title="Drawings"
          subtitle="Drawing register with revision, type and approval status"
          className="dash-table-card"
          bodyClassName="dash-table-body"
          actions={
            <button
              type="button"
              className="dash-link"
              onClick={() => navigate('/cad-management/drawing-register')}
            >
              Drawing Register <ArrowRight aria-hidden="true" />
            </button>
          }
        >
          <div className="dash-table-tools">
            <Toolbar
              left={
                <Select
                  id="dash-drawing-status"
                  label=""
                  options={drawingStatusOptions}
                  value={drawingStatus}
                  onChange={(event) => {
                    setDrawingStatus(event.target.value);
                    setDrawingPage(1);
                  }}
                />
              }
              right={
                <SearchInput
                  id="dash-drawing-search"
                  value={drawingSearch}
                  onChange={(value) => {
                    setDrawingSearch(value);
                    setDrawingPage(1);
                  }}
                  placeholder="Search drawing, project, type..."
                  ariaLabel="Search drawings"
                />
              }
              count={drawingPageData.pageInfo}
            />
          </div>

          <DataTable
            columns={drawingColumns}
            rows={drawingPageData.pageRows}
            sortKey={drawingSort.key}
            sortDirection={drawingSort.direction}
            onSort={toggleDrawingSort}
            onRowClick={(row) => navigate(`/cad-management/drawings/${row.id}`)}
            rowActions={() => [{ key: 'view', label: 'Open drawing', icon: Eye }]}
            onRowAction={(key, row) => {
              if (key === 'view') navigate(`/cad-management/drawings/${row.id}`);
            }}
            ariaLabel="Drawings"
            emptyContent={
              <EmptyState
                icon={DraftingCompass}
                title="No drawings"
                message="No drawings match the current search or status filter."
              />
            }
          />

          <Pagination
            page={drawingPageData.currentPage}
            totalPages={drawingPageData.totalPages}
            pageSize={drawingPageSize}
            pageSizeOptions={PAGE_SIZE_OPTIONS}
            pageInfo={drawingPageData.pageInfo}
            onPageChange={setDrawingPage}
            onPageSizeChange={(size) => {
              setDrawingPageSize(size);
              setDrawingPage(1);
            }}
          />
        </Card>
      </div>
    </PageLayout>
  );
}
