/**
 * Universal Draft Manager.
 * Builds stable draft identities, saves serializable snapshots, restores the
 * latest valid draft and deletes only the draft session that was submitted.
 */
import {
  deleteDraftRecord,
  getDraftRecord,
  listDraftRecords,
  putDraft,
} from './draftStorage';

export const DRAFT_SCHEMA_VERSION = 1;

const MAX_DRAFTS_PER_FORM = 25;

export function newSessionId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `s-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function formKeyFor(moduleKey, formKey) {
  return `${moduleKey}/${formKey}`;
}

/** Remove values IndexedDB cannot keep meaningfully (files, DOM nodes). */
function sanitize(value) {
  if (value === null || value === undefined) return null;
  if (typeof File !== 'undefined' && value instanceof File) {
    return { name: value.name, size: value.size, type: value.type, fileMissing: true };
  }
  if (typeof Blob !== 'undefined' && value instanceof Blob) {
    return { name: value.name || 'file', size: value.size, type: value.type, fileMissing: true };
  }
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(sanitize);
  if (typeof value === 'object') {
    if (typeof Node !== 'undefined' && value instanceof Node) return null;
    const output = {};
    Object.keys(value).forEach((key) => {
      const item = value[key];
      if (typeof item === 'function') return;
      output[key] = sanitize(item);
    });
    return output;
  }
  if (typeof value === 'function' || typeof value === 'symbol') return null;
  return value;
}

export function serializeDraftData(data) {
  return sanitize(data);
}

export async function saveDraft({ moduleKey, formKey, route, title, sessionId, data, createdAt }) {
  const key = formKeyFor(moduleKey, formKey);
  const now = new Date().toISOString();
  const record = {
    id: `${key}:${sessionId}`,
    formKey: key,
    moduleKey,
    form: formKey,
    route,
    title: title || formKey,
    sessionId,
    status: 'draft',
    version: DRAFT_SCHEMA_VERSION,
    createdAt: createdAt || now,
    updatedAt: now,
    data: serializeDraftData(data),
  };
  await putDraft(record);
  await prune(key);
  return record;
}

async function prune(key) {
  try {
    const rows = await listDraftRecords(key);
    const extra = rows.slice(MAX_DRAFTS_PER_FORM);
    await Promise.all(extra.map((row) => deleteDraftRecord(row.id)));
  } catch {
    /* pruning is best effort only */
  }
}

export async function loadLatestDraft(moduleKey, formKey) {
  const rows = await listDraftRecords(formKeyFor(moduleKey, formKey));
  const valid = rows.filter((row) => row && row.version <= DRAFT_SCHEMA_VERSION && row.data);
  return valid[0] || null;
}

export async function loadDraftById(moduleKey, formKey, sessionId) {
  const record = await getDraftRecord(`${formKeyFor(moduleKey, formKey)}:${sessionId}`);
  if (!record || record.version > DRAFT_SCHEMA_VERSION) return null;
  return record;
}

export async function listDrafts(moduleKey, formKey) {
  try {
    const rows = await listDraftRecords(formKeyFor(moduleKey, formKey));
    return rows.filter((row) => row && row.data);
  } catch {
    return [];
  }
}

export async function deleteDraft(moduleKey, formKey, sessionId) {
  await deleteDraftRecord(`${formKeyFor(moduleKey, formKey)}:${sessionId}`);
}
