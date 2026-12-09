/**
 * Department configuration for the Request Register.
 *
 * One shared source of truth for the Inter-Department tabs, the department
 * selectors on the request form and the department manager. The list is kept
 * in localStorage under its own key, so adding a department needs no code
 * change and no request record is touched when the list changes.
 *
 * Requests keep their department as a stable id (`fromDepartmentId` /
 * `toDepartmentId`) plus the name captured at save time. Older records only
 * have a name, so matching falls back to a case-insensitive name compare.
 */
const STORAGE_KEY = 'md-department-config-v1';

export const DEPARTMENT_STORAGE_KEY = STORAGE_KEY;

const DEFAULT_ROWS = [
  ['Sales', 'SAL', 'Customer enquiries, quotations and order intake.'],
  ['Purchase', 'PUR', 'Vendor development, purchase orders and bought-out items.'],
  ['Production', 'PRD', 'Shop floor build, assembly and production support.'],
  ['Marketing', 'MKT', 'Marketing and customer development.'],
  ['Design', 'DSG', 'Product and tooling design requests.'],
  ['Engineering', 'ENG', 'Engineering changes, calculations and releases.'],
  ['Quality', 'QLT', 'Inspection, validation and quality records.'],
  ['Maintenance', 'MNT', 'Machine upkeep, breakdowns and utilities.'],
  ['HR', 'HRD', 'Manpower, training and administration.'],
  ['Finance', 'FIN', 'Costing, budget and commercial approvals.'],
  ['Planning', 'PLN', 'Production planning and scheduling.'],
  ['Stores', 'STR', 'Material receipt, issue and stock accuracy.'],
  ['Management', 'MGT', 'Management review and approvals.'],
];

const pad = (value) => String(value).padStart(3, '0');

function normalizeName(value) {
  return String(value || '').trim().toLowerCase();
}

export function createDefaultDepartments() {
  const created = '2026-01-01';
  return DEFAULT_ROWS.map(([name, code, description], index) => ({
    id: `DEPT-${pad(index + 1)}`,
    name,
    code,
    description,
    active: true,
    order: index + 1,
    system: true,
    createdAt: created,
  }));
}

export function nextDepartmentId(departments = []) {
  const highest = departments.reduce((max, row) => {
    const match = /^DEPT-(\d+)$/.exec(row.id || '');
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `DEPT-${pad(highest + 1)}`;
}

function normalizeRow(row, index) {
  return {
    id: row.id || `DEPT-${pad(index + 1)}`,
    name: String(row.name || '').trim(),
    code: String(row.code || '').trim(),
    description: String(row.description || '').trim(),
    active: row.active !== false,
    order: Number(row.order) || index + 1,
    system: Boolean(row.system),
    createdAt: row.createdAt || '2026-01-01',
  };
}

export function loadDepartments() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(parsed?.departments) && parsed.departments.length > 0) {
      return parsed.departments
        .map(normalizeRow)
        .filter((row) => row.name)
        .sort((a, b) => a.order - b.order);
    }
  } catch {
    // Fall through to the seeded configuration.
  }
  return createDefaultDepartments();
}

export function saveDepartments(departments) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ departments }));
  } catch {
    // Storage can be unavailable; the list still works for this session.
  }
}

/** Case-insensitive duplicate check, ignoring the row being edited. */
export function findDepartmentByName(departments, name, ignoreId = '') {
  const key = normalizeName(name);
  return departments.find((row) => row.id !== ignoreId && normalizeName(row.name) === key);
}

export function findDepartmentById(departments, id) {
  return departments.find((row) => row.id === id);
}

/** Department name for a stored id, with the saved name as fallback. */
export function departmentName(departments, id, fallback = '') {
  const match = departments.find((row) => row.id === id);
  return match ? match.name : fallback || '';
}

export function requestFromDepartment(record) {
  return record?.sourceFields?.requestingDepartment || record?.requester || '';
}

export function requestToDepartment(record) {
  return record?.sourceFields?.requiredByDepartment || '';
}

/** True when an inter-department request is addressed to this department. */
export function matchesDepartment(record, department) {
  if (!record || record.source !== 'Inter-Department' || !department) return false;
  const fields = record.sourceFields || {};
  if (fields.toDepartmentId) return fields.toDepartmentId === department.id;
  return normalizeName(fields.requiredByDepartment) === normalizeName(department.name);
}

/** Tips a request table onto the shared department data with no data loss. */
export function departmentIdForName(departments, name) {
  return findDepartmentByName(departments, name)?.id || '';
}
