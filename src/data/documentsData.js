/**
 * Module 15 — Documents (frontend only).
 *
 * These are representative mock records for the document library. No file
 * bytes are stored: the rows describe documents that other modules would own.
 * A file chosen from the computer stays in this browser tab only.
 */

export const DOCUMENT_CATEGORIES = [
  'Engineering Drawing',
  'Design Calculation',
  'Simulation Report',
  'Validation Report',
  'BOM & Cost Sheet',
  'Specification',
  'Inspection & Quality',
  'Change Record',
  'Review Record',
  'Handover Package',
  'Meeting Note',
  'Other',
];

export const DOCUMENT_MODULES = [
  'Project Management',
  'Enquiry & Request Management',
  'Conceptual Design',
  'Mechanical Engineering Design',
  'Simulation & Design Validation',
  'Engineering Analysis',
  'Manufacturing Design',
  'Drawing & CAD Management',
  'BOM & Cost Estimation',
  'Design Review & Approval',
  'Engineering Change & Release',
  'Design Release & Production Handover',
];

export const DOCUMENT_FILE_TYPES = ['PDF', 'DWG', 'DXF', 'STEP', 'STL', 'DOCX', 'XLSX', 'CSV', 'PNG', 'JPG', 'ZIP'];

export const DOCUMENT_ACCEPT = '.pdf,.dwg,.dxf,.step,.stp,.stl,.docx,.xlsx,.csv,.png,.jpg,.jpeg,.zip';

export const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024;

/** Human-readable file size. */
export function formatFileSize(bytes) {
  const size = Number(bytes) || 0;
  if (size <= 0) return '—';
  if (size < 1024) return `${size} B`;
  const kb = size / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  if (mb < 10) return `${mb.toFixed(1)} MB`;
  if (mb < 1024) return `${Math.round(mb)} MB`;
  return `${(mb / 1024).toFixed(1)} GB`;
}

/** Uppercase file extension, used as the display file type. */
export function fileTypeOf(name = '') {
  const parts = String(name).split('.');
  if (parts.length < 2) return 'FILE';
  return parts.pop().toUpperCase().replace('JPEG', 'JPG');
}

/** Next free DOC id, e.g. DOC-2026-025. */
export function nextDocumentId(documents = [], year = new Date().getFullYear()) {
  const prefix = `DOC-${year}-`;
  const highest = documents.reduce((max, row) => {
    const value = String(row.id || '');
    if (!value.startsWith(prefix)) return max;
    const numeric = Number(value.slice(prefix.length));
    return Number.isFinite(numeric) && numeric > max ? numeric : max;
  }, 0);
  return `${prefix}${String(highest + 1).padStart(3, '0')}`;
}

/** A stable preview tone per file type. */
export function fileTypeTone(type = '') {
  const upper = String(type).toUpperCase();
  if (upper === 'PDF') return 'red';
  if (['DWG', 'DXF', 'STEP', 'STL'].includes(upper)) return 'blue';
  if (['PNG', 'JPG'].includes(upper)) return 'purple';
  if (['XLSX', 'CSV'].includes(upper)) return 'emerald';
  if (upper === 'DOCX') return 'sky';
  return 'gray';
}

export const MOCK_DOCUMENTS = [
  {
    id: 'DOC-2026-001',
    name: 'Gearbox Housing Assembly GA Drawing',
    category: 'Engineering Drawing',
    fileType: 'PDF',
    size: 2_480_000,
    sourceModule: 'Drawing & CAD Management',
    uploadedBy: 'N. Joshi',
    uploadedAt: '2026-11-28',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-002',
    name: 'Conveyor Drive Assembly - Exploded View',
    category: 'Engineering Drawing',
    fileType: 'STEP',
    size: 8_940_000,
    sourceModule: 'Drawing & CAD Management',
    uploadedBy: 'D. Rao',
    uploadedAt: '2026-11-26',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-003',
    name: 'Drive Shaft Torsion Calculation',
    category: 'Design Calculation',
    fileType: 'PDF',
    size: 612_000,
    sourceModule: 'Mechanical Engineering Design',
    uploadedBy: 'D. Rao',
    uploadedAt: '2026-11-24',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-004',
    name: 'Frame Support - Static Stress Check Sheet',
    category: 'Design Calculation',
    fileType: 'XLSX',
    size: 148_000,
    sourceModule: 'Mechanical Engineering Design',
    uploadedBy: 'A. Iyer',
    uploadedAt: '2026-11-22',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-005',
    name: 'Frame Support Structure - FEA Report',
    category: 'Simulation Report',
    fileType: 'PDF',
    size: 3_760_000,
    sourceModule: 'Simulation & Design Validation',
    uploadedBy: 'A. Iyer',
    uploadedAt: '2026-11-20',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-006',
    name: 'Cooling Tower Fan Hub - Modal Analysis Summary',
    category: 'Simulation Report',
    fileType: 'PDF',
    size: 1_940_000,
    sourceModule: 'Simulation & Design Validation',
    uploadedBy: 'N. Joshi',
    uploadedAt: '2026-11-18',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-007',
    name: 'Load Combination Verification Note',
    category: 'Validation Report',
    fileType: 'DOCX',
    size: 96_000,
    sourceModule: 'Engineering Analysis',
    uploadedBy: 'K. Pillai',
    uploadedAt: '2026-11-16',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-008',
    name: 'Gearbox Lubrication Unit - Assembly Drawing',
    category: 'Engineering Drawing',
    fileType: 'DWG',
    size: 5_180_000,
    sourceModule: 'Drawing & CAD Management',
    uploadedBy: 'S. Menon',
    uploadedAt: '2026-11-14',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-009',
    name: 'Sheet Metal Enclosure - Flat Pattern',
    category: 'Engineering Drawing',
    fileType: 'DXF',
    size: 780_000,
    sourceModule: 'Drawing & CAD Management',
    uploadedBy: 'S. Menon',
    uploadedAt: '2026-11-12',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-010',
    name: 'Gearbox Housing - Manufacturing Definition',
    category: 'Inspection & Quality',
    fileType: 'PDF',
    size: 1_260_000,
    sourceModule: 'Manufacturing Design',
    uploadedBy: 'P. Deshmukh',
    uploadedAt: '2026-11-10',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-011',
    name: 'Conveyor Drive - Inspection Plan',
    category: 'Inspection & Quality',
    fileType: 'XLSX',
    size: 224_000,
    sourceModule: 'Manufacturing Design',
    uploadedBy: 'K. Pillai',
    uploadedAt: '2026-11-08',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-012',
    name: 'Gearbox Lubrication Unit - EBOM',
    category: 'BOM & Cost Sheet',
    fileType: 'CSV',
    size: 64_000,
    sourceModule: 'BOM & Cost Estimation',
    uploadedBy: 'V. Sharma',
    uploadedAt: '2026-11-06',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-013',
    name: 'BOM-2026-004 Cost Estimate Sheet',
    category: 'BOM & Cost Sheet',
    fileType: 'XLSX',
    size: 342_000,
    sourceModule: 'BOM & Cost Estimation',
    uploadedBy: 'V. Sharma',
    uploadedAt: '2026-11-04',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-014',
    name: 'Design Review Report - PRJ-2026-038',
    category: 'Review Record',
    fileType: 'PDF',
    size: 1_480_000,
    sourceModule: 'Design Review & Approval',
    uploadedBy: 'N. Joshi',
    uploadedAt: '2026-11-02',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-015',
    name: 'Manufacturing Review Checklist - Rev C',
    category: 'Review Record',
    fileType: 'DOCX',
    size: 88_000,
    sourceModule: 'Design Review & Approval',
    uploadedBy: 'K. Pillai',
    uploadedAt: '2026-10-30',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-016',
    name: 'ECR-2026-004 Impact Assessment',
    category: 'Change Record',
    fileType: 'PDF',
    size: 540_000,
    sourceModule: 'Engineering Change & Release',
    uploadedBy: 'V. Sharma',
    uploadedAt: '2026-10-28',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-017',
    name: 'ECO-2026-002 Implementation Note',
    category: 'Change Record',
    fileType: 'DOCX',
    size: 72_000,
    sourceModule: 'Engineering Change & Release',
    uploadedBy: 'V. Sharma',
    uploadedAt: '2026-10-26',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-018',
    name: 'Motor Mount Bracket - Final Design Package',
    category: 'Handover Package',
    fileType: 'ZIP',
    size: 18_600_000,
    sourceModule: 'Design Release & Production Handover',
    uploadedBy: 'P. Deshmukh',
    uploadedAt: '2026-10-24',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-019',
    name: 'Production Handover Note - PRJ-2026-029',
    category: 'Handover Package',
    fileType: 'PDF',
    size: 460_000,
    sourceModule: 'Design Release & Production Handover',
    uploadedBy: 'P. Deshmukh',
    uploadedAt: '2026-10-22',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-020',
    name: 'Cooling Tower Fan Hub - Design Brief',
    category: 'Specification',
    fileType: 'DOCX',
    size: 132_000,
    sourceModule: 'Project Management',
    uploadedBy: 'R. Kulkarni',
    uploadedAt: '2026-10-20',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-021',
    name: 'Project Kick-off Minutes - PRJ-2026-041',
    category: 'Meeting Note',
    fileType: 'DOCX',
    size: 58_000,
    sourceModule: 'Project Management',
    uploadedBy: 'R. Kulkarni',
    uploadedAt: '2026-10-18',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-022',
    name: 'Customer Requirement Capture - Piping Package',
    category: 'Specification',
    fileType: 'PDF',
    size: 890_000,
    sourceModule: 'Enquiry & Request Management',
    uploadedBy: 'S. Menon',
    uploadedAt: '2026-10-15',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-023',
    name: 'Hydraulic Press Frame - Concept Comparison',
    category: 'Specification',
    fileType: 'XLSX',
    size: 176_000,
    sourceModule: 'Conceptual Design',
    uploadedBy: 'A. Iyer',
    uploadedAt: '2026-10-12',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-024',
    name: 'Control Panel Housing - Enclosure Concept',
    category: 'Engineering Drawing',
    fileType: 'PNG',
    size: 1_120_000,
    sourceModule: 'Conceptual Design',
    uploadedBy: 'S. Menon',
    uploadedAt: '2026-10-09',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-025',
    name: 'Utility Skid Piping - Isometric Set',
    category: 'Engineering Drawing',
    fileType: 'PDF',
    size: 4_320_000,
    sourceModule: 'Drawing & CAD Management',
    uploadedBy: 'P. Deshmukh',
    uploadedAt: '2026-10-06',
    storage: 'mock',
  },
  {
    id: 'DOC-2026-026',
    name: 'Assembly Fixture Design - CAD Model',
    category: 'Engineering Drawing',
    fileType: 'STL',
    size: 12_400_000,
    sourceModule: 'Drawing & CAD Management',
    uploadedBy: 'D. Rao',
    uploadedAt: '2026-10-02',
    storage: 'mock',
  },
];
