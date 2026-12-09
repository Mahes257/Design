/**
 * BOM Items column configuration.
 *
 * One shared column list for the BOM Items table. System columns map to the
 * existing item fields; custom columns store their values in
 * `item.customFields[column.id]`, so a rename never breaks a value.
 */
const STORAGE_KEY = 'md-bom-item-columns-v1';

export const COLUMN_STORAGE_KEY = STORAGE_KEY;

export const COLUMN_TYPES = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
  { value: 'dropdown', label: 'Dropdown' },
  { value: 'checkbox', label: 'Checkbox' },
];

export const COLUMN_TYPE_LABELS = COLUMN_TYPES.reduce((map, row) => {
  map[row.value] = row.label;
  return map;
}, {});

/* System columns keep their stable ids. `key` is the existing item field. */
const SYSTEM_COLUMNS = [
  { id: 'col-item-no', key: 'itemNo', name: 'Item No.', type: 'text', width: 52, visible: true, mandatory: true },
  { id: 'col-part-number', key: 'partNumber', name: 'Part Number', type: 'text', width: 102, visible: true, mandatory: true },
  { id: 'col-name', key: 'name', name: 'Part Name / Description', type: 'text', width: 126, visible: true },
  { id: 'col-assembly', key: 'assemblyId', name: 'Assembly', type: 'dropdown', width: 96, visible: true },
  { id: 'col-qty', key: 'qty', name: 'Qty', type: 'number', width: 48, visible: true },
  { id: 'col-uom', key: 'uom', name: 'UOM', type: 'dropdown', width: 58, visible: true },
  { id: 'col-material', key: 'material', name: 'Material', type: 'text', width: 88, visible: true },
  { id: 'col-specification', key: 'specification', name: 'Specification', type: 'text', width: 110, visible: true },
  { id: 'col-part-revision', key: 'partRevision', name: 'Part Rev', type: 'text', width: 48, visible: true },
  { id: 'col-make-buy', key: 'makeBuy', name: 'Make / Buy', type: 'dropdown', width: 76, visible: true },
  { id: 'col-reference-drawing', key: 'referenceDrawing', name: 'Ref. Drawing', type: 'text', width: 104, visible: true },
  { id: 'col-unit-cost', key: 'unitCost', name: 'Unit Cost', type: 'number', width: 72, visible: true },
  { id: 'col-line-total', key: 'lineTotal', name: 'Line Total', type: 'text', width: 78, visible: true },
  { id: 'col-remarks', key: 'remarks', name: 'Remarks', type: 'text', width: 118, visible: true },
];

export function createDefaultColumns() {
  return SYSTEM_COLUMNS.map((column, index) => ({
    ...column,
    system: true,
    order: index + 1,
    options: [],
  }));
}

function normalizeColumn(row, index) {
  return {
    id: row.id,
    key: row.key || '',
    name: String(row.name || '').trim(),
    type: COLUMN_TYPE_LABELS[row.type] ? row.type : 'text',
    width: Number(row.width) || 120,
    visible: row.visible !== false,
    mandatory: Boolean(row.mandatory),
    system: Boolean(row.system),
    order: Number(row.order) || index + 1,
    options: Array.isArray(row.options) ? row.options.filter(Boolean) : [],
  };
}

export function loadColumns() {
  const defaults = createDefaultColumns();
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(parsed?.columns) && parsed.columns.length > 0) {
      const saved = parsed.columns.map(normalizeColumn).filter((row) => row.id && row.name);
      // Keep every system column available even if an older config lacked it.
      defaults.forEach((column) => {
        if (!saved.some((row) => row.id === column.id)) {
          saved.push({ ...column, order: saved.length + 1 });
        }
      });
      return saved.sort((a, b) => a.order - b.order).map((row, index) => ({ ...row, order: index + 1 }));
    }
  } catch {
    // Use the defaults below.
  }
  return defaults;
}

export function saveColumns(columns) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ columns }));
  } catch {
    // Storage can be unavailable; the settings still work for this session.
  }
}

export function nextColumnId(columns = []) {
  let id = '';
  do {
    id = `col-custom-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  } while (columns.some((column) => column.id === id));
  return id;
}

/** Visible columns in saved order. Hidden columns stay in the config. */
export function visibleColumns(columns) {
  return columns.filter((column) => column.visible && column.name);
}
