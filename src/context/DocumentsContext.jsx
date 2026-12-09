import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { MOCK_DOCUMENTS, nextDocumentId } from '../data/documentsData';

/**
 * Documents workspace state (Module 15).
 *
 * Frontend only. Document metadata (name, type, size, module, uploader, date)
 * is kept in localStorage so a refresh keeps the list. File bytes chosen from
 * the computer never leave the browser: they live as temporary object URLs in
 * memory and are gone after a refresh. Nothing is sent to a server.
 */
const DocumentsContext = createContext(null);

const STORAGE_KEY = 'md-documents-state-v1';

function loadPersistedDocuments() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.documents) || parsed.documents.length === 0) return null;
    return parsed.documents;
  } catch {
    return null;
  }
}

const persistedDocuments = loadPersistedDocuments();

export function DocumentsProvider({ children }) {
  const [documents, setDocuments] = useState(() => persistedDocuments || MOCK_DOCUMENTS);
  const [localFiles, setLocalFiles] = useState({});
  const localFilesRef = useRef(localFiles);
  localFilesRef.current = localFiles;

  useEffect(() => {
    try {
      /* Only metadata is persisted; file bytes stay in memory. */
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ documents }));
    } catch {
      // storage unavailable or full — the session still works in memory
    }
  }, [documents]);

  useEffect(
    () => () => {
      Object.values(localFilesRef.current).forEach((entry) => {
        if (entry?.url) URL.revokeObjectURL(entry.url);
      });
    },
    [],
  );

  const value = useMemo(
    () => ({
      documents,
      localFiles,
      nextId: () => nextDocumentId(documents),

      /**
       * Register one document. When a browser File is given, a temporary object
       * URL is kept in memory so the preview can show it in this tab only.
       */
      addDocument: (record, file) => {
        const id = record.id || nextDocumentId(documents);
        if (file) {
          const url = URL.createObjectURL(file);
          setLocalFiles((existing) => {
            if (existing[id]?.url) URL.revokeObjectURL(existing[id].url);
            return { ...existing, [id]: { url, name: file.name, size: file.size } };
          });
        }
        setDocuments((previous) => [{ ...record, id }, ...previous]);
      },

      removeDocument: (id) => {
        setLocalFiles((previous) => {
          if (previous[id]?.url) URL.revokeObjectURL(previous[id].url);
          const next = { ...previous };
          delete next[id];
          return next;
        });
        setDocuments((previous) => previous.filter((row) => row.id !== id));
      },
    }),
    [documents, localFiles],
  );

  return <DocumentsContext.Provider value={value}>{children}</DocumentsContext.Provider>;
}

export function useDocuments() {
  const context = useContext(DocumentsContext);
  if (!context) throw new Error('useDocuments must be used inside a DocumentsProvider');
  return context;
}
