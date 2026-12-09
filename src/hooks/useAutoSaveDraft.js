import { useCallback, useEffect, useRef, useState } from 'react';
import {
  deleteDraft,
  listDrafts,
  loadDraftById,
  loadLatestDraft,
  newSessionId,
  saveDraft,
} from '../services/drafts/draftManager';

const DEBOUNCE_MS = 1000;

function snapshotJson(data) {
  try {
    return JSON.stringify(data);
  } catch {
    return '';
  }
}

/**
 * Universal auto-save hook for one creation form.
 *
 * The page owns its form state; this hook only stores a serializable snapshot
 * and calls back with the saved data when the user resumes.
 */
export default function useAutoSaveDraft({
  moduleKey,
  formKey,
  route,
  title,
  data,
  onRestore,
  onReset,
  enabled = true,
  debounceMs = DEBOUNCE_MS,
}) {
  const [status, setStatus] = useState('idle');
  const [savedAt, setSavedAt] = useState(null);
  const [error, setError] = useState('');
  const [savedDrafts, setSavedDrafts] = useState([]);

  const sessionRef = useRef(newSessionId());
  const createdRef = useRef(new Date().toISOString());
  const lastSavedJsonRef = useRef(snapshotJson(data));
  const adoptNextRef = useRef(false);
  const revisionRef = useRef(0);
  const timerRef = useRef(null);
  const dataRef = useRef(data);
  const mountedRef = useRef(true);
  const restoreRef = useRef(onRestore);
  const resetRef = useRef(onReset);
  const enabledRef = useRef(enabled);

  dataRef.current = data;
  restoreRef.current = onRestore;
  resetRef.current = onReset;
  enabledRef.current = enabled;

  const refreshDrafts = useCallback(async () => {
    const rows = await listDrafts(moduleKey, formKey);
    if (mountedRef.current) setSavedDrafts(rows);
  }, [moduleKey, formKey]);

  useEffect(() => {
    mountedRef.current = true;
    refreshDrafts();
    return () => {
      mountedRef.current = false;
    };
  }, [refreshDrafts]);

  const flush = useCallback(async () => {
    if (!enabledRef.current) return false;
    const snapshot = dataRef.current;
    const json = snapshotJson(snapshot);
    if (!json || json === lastSavedJsonRef.current) return true;
    const revision = revisionRef.current + 1;
    revisionRef.current = revision;
    if (mountedRef.current) {
      setStatus('saving');
      setError('');
    }
    try {
      const record = await saveDraft({
        moduleKey,
        formKey,
        route,
        title,
        sessionId: sessionRef.current,
        createdAt: createdRef.current,
        data: snapshot,
      });
      if (revision !== revisionRef.current) return true;
      lastSavedJsonRef.current = json;
      if (mountedRef.current) {
        setSavedAt(record.updatedAt);
        setStatus('saved');
      }
      refreshDrafts();
      return true;
    } catch (writeError) {
      if (revision !== revisionRef.current) return false;
      if (mountedRef.current) {
        setStatus('error');
        setError(writeError?.message || 'Draft could not be saved.');
      }
      return false;
    }
  }, [moduleKey, formKey, route, title, refreshDrafts]);

  // Debounced save on every form change.
  useEffect(() => {
    const json = snapshotJson(data);
    if (!json) return undefined;
    if (adoptNextRef.current) {
      adoptNextRef.current = false;
      lastSavedJsonRef.current = json;
      return undefined;
    }
    if (json === lastSavedJsonRef.current) return undefined;
    if (!enabled) return undefined;
    setStatus((previous) => (previous === 'saving' ? previous : 'dirty'));
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      flush();
    }, debounceMs);
    return () => window.clearTimeout(timerRef.current);
  }, [data, enabled, debounceMs, flush]);

  // Last-chance saves when the tab hides or the page unloads.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    const onPageHide = () => {
      flush();
    };
    window.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
      window.clearTimeout(timerRef.current);
      flush();
    };
  }, [flush]);

  const resume = useCallback(
    async (sessionId) => {
      try {
        const record = sessionId
          ? await loadDraftById(moduleKey, formKey, sessionId)
          : await loadLatestDraft(moduleKey, formKey);
        if (!record) {
          setError('No saved draft was found for this form. Enter the details again.');
          setStatus('idle');
          return false;
        }
        sessionRef.current = record.sessionId;
        createdRef.current = record.createdAt;
        lastSavedJsonRef.current = null;
        adoptNextRef.current = true;
        revisionRef.current += 1;
        restoreRef.current?.(record.data);
        setSavedAt(record.updatedAt);
        setError('');
        setStatus('saved');
        return true;
      } catch {
        setError('This draft could not be restored. The saved data is unreadable.');
        setStatus('error');
        return false;
      }
    },
    [moduleKey, formKey],
  );

  const startNew = useCallback(() => {
    window.clearTimeout(timerRef.current);
    revisionRef.current += 1;
    sessionRef.current = newSessionId();
    createdRef.current = new Date().toISOString();
    lastSavedJsonRef.current = null;
    adoptNextRef.current = true;
    setSavedAt(null);
    setError('');
    setStatus('idle');
    resetRef.current?.();
    refreshDrafts();
  }, [refreshDrafts]);

  const clearDraft = useCallback(async () => {
    window.clearTimeout(timerRef.current);
    revisionRef.current += 1;
    try {
      await deleteDraft(moduleKey, formKey, sessionRef.current);
    } catch {
      /* the submitted draft is best-effort cleanup only */
    }
    sessionRef.current = newSessionId();
    createdRef.current = new Date().toISOString();
    lastSavedJsonRef.current = snapshotJson(dataRef.current);
    setSavedAt(null);
    setStatus('idle');
    refreshDrafts();
  }, [moduleKey, formKey, refreshDrafts]);

  return {
    status,
    savedAt,
    error,
    drafts: savedDrafts,
    resume,
    startNew,
    clearDraft,
    retry: flush,
  };
}
