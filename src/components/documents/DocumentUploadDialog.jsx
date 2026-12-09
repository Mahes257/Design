import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, FileText, FolderOpen, Link2, Upload, X } from 'lucide-react';
import { Button, Modal, Select, Input } from '../common';
import { useDocuments } from '../../context/DocumentsContext';
import {
  DOCUMENT_ACCEPT,
  DOCUMENT_CATEGORIES,
  DOCUMENT_MODULES,
  MAX_DOCUMENT_BYTES,
  fileTypeOf,
  formatFileSize,
} from '../../data/documentsData';
import DocumentPicker from './DocumentPicker';

/**
 * DocumentUploadDialog — one dialog, two ways to add a document.
 *
 * Local file: the browser file picker is used and the file stays in this tab.
 * Inside ERP: an existing frontend document record is chosen and only its
 * reference is returned to the page. Nothing is uploaded to a server.
 */
export default function DocumentUploadDialog({ open, onClose, onLinked }) {
  const { documents, addDocument, nextId } = useDocuments();
  const [tab, setTab] = useState('local');

  const [file, setFile] = useState(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState(DOCUMENT_CATEGORIES[0]);
  const [sourceModule, setSourceModule] = useState(DOCUMENT_MODULES[0]);
  const [status, setStatus] = useState('idle');
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState('');
  const [savedId, setSavedId] = useState('');
  const inputRef = useRef(null);
  const timerRef = useRef(null);

  const [selectedIds, setSelectedIds] = useState([]);

  const reset = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    setTab('local');
    setFile(null);
    setName('');
    setCategory(DOCUMENT_CATEGORIES[0]);
    setSourceModule(DOCUMENT_MODULES[0]);
    setStatus('idle');
    setProgress(0);
    setMessage('');
    setSavedId('');
    setSelectedIds([]);
  };

  useEffect(() => {
    if (!open) reset();
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const selectedDocs = useMemo(
    () => documents.filter((row) => selectedIds.includes(row.id)),
    [documents, selectedIds],
  );

  const chooseFile = (nextFile) => {
    setMessage('');
    setSavedId('');
    setStatus('idle');
    setProgress(0);
    if (!nextFile) return;
    if (nextFile.size > MAX_DOCUMENT_BYTES) {
      setFile(null);
      setStatus('error');
      setMessage(`File is too large. The limit is ${formatFileSize(MAX_DOCUMENT_BYTES)} in this build.`);
      return;
    }
    setFile(nextFile);
    setName(nextFile.name.replace(/\.[^.]+$/, ''));
  };

  const uploadLocal = () => {
    if (!file) {
      setStatus('error');
      setMessage('Choose a file from your computer first.');
      return;
    }
    setStatus('uploading');
    setMessage('Adding the document to this browser tab...');
    setProgress(8);
    let value = 8;
    timerRef.current = window.setInterval(() => {
      value = Math.min(100, value + 23);
      setProgress(value);
      if (value < 100) return;
      window.clearInterval(timerRef.current);
      timerRef.current = null;
      const id = nextId();
      addDocument(
        {
          id,
          name: name.trim() || file.name,
          category,
          fileType: fileTypeOf(file.name),
          size: file.size,
          sourceModule,
          uploadedBy: 'Design Admin',
          uploadedAt: new Date().toISOString().slice(0, 10),
          storage: 'local',
        },
        file,
      );
      setSavedId(id);
      setStatus('success');
      setMessage('Document added. The file is held in this browser tab only, not on a server.');
    }, 160);
  };

  const useSelected = () => {
    if (selectedDocs.length === 0) {
      setMessage('Select at least one ERP document.');
      return;
    }
    onLinked?.(selectedDocs);
    onClose?.();
  };

  const footer =
    tab === 'local' ? (
      status === 'success' ? (
        <>
          <Button variant="ghost" onClick={() => { reset(); }}>
            Add Another
          </Button>
          <Button onClick={onClose}>Done</Button>
        </>
      ) : (
        <>
          <Button variant="ghost" onClick={onClose} disabled={status === 'uploading'}>
            Cancel
          </Button>
          <Button icon={Upload} onClick={uploadLocal} disabled={status === 'uploading' || !file}>
            {status === 'uploading' ? 'Adding...' : 'Upload Document'}
          </Button>
        </>
      )
    ) : (
      <>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button icon={Link2} onClick={useSelected} disabled={selectedDocs.length === 0}>
          Use Document{selectedDocs.length > 1 ? 's' : ''}
        </Button>
      </>
    );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add Document"
      subtitle="Frontend only — no server upload is performed"
      maxWidth="max-w-2xl"
      footer={footer}
    >
      <div className="doc-tabs" role="tablist" aria-label="Add document source">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'local'}
          className={`doc-tab${tab === 'local' ? ' is-active' : ''}`}
          onClick={() => setTab('local')}
        >
          <FolderOpen aria-hidden="true" /> From Computer
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'erp'}
          className={`doc-tab${tab === 'erp' ? ' is-active' : ''}`}
          onClick={() => setTab('erp')}
        >
          <Link2 aria-hidden="true" /> Inside ERP
        </button>
      </div>

      {tab === 'local' ? (
        <div className="doc-upload-body">
          <input
            ref={inputRef}
            id="doc-file-input"
            className="doc-file-input"
            type="file"
            accept={DOCUMENT_ACCEPT}
            onChange={(event) => chooseFile(event.target.files?.[0] || null)}
          />

          {file ? (
            <div className="doc-file-card">
              <span className="doc-file-icon" aria-hidden="true">
                <FileText />
              </span>
              <div className="doc-file-text">
                <strong>{file.name}</strong>
                <span>
                  {fileTypeOf(file.name)} · {formatFileSize(file.size)} · selected from this computer
                </span>
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label="Remove selected file"
                onClick={() => {
                  setFile(null);
                  setName('');
                  setStatus('idle');
                  setProgress(0);
                  setMessage('');
                  if (inputRef.current) inputRef.current.value = '';
                }}
                disabled={status === 'uploading'}
              >
                <X aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="doc-dropzone"
              onClick={() => inputRef.current?.click()}
            >
              <Upload aria-hidden="true" />
              <strong>Choose a file from your computer</strong>
              <span>PDF, DWG, DXF, STEP, STL, DOCX, XLSX, CSV, PNG, JPG or ZIP · up to 25 MB</span>
            </button>
          )}

          <div className="form-grid">
            <Input
              id="doc-name"
              label="Document Name"
              value={name}
              placeholder="Name shown in the document register"
              onChange={(event) => setName(event.target.value)}
              disabled={status === 'uploading'}
            />
            <Select
              id="doc-category"
              label="Category"
              options={DOCUMENT_CATEGORIES.map((value) => ({ value, label: value }))}
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              disabled={status === 'uploading'}
            />
            <Select
              id="doc-source-module"
              label="Source Module"
              options={DOCUMENT_MODULES.map((value) => ({ value, label: value }))}
              value={sourceModule}
              onChange={(event) => setSourceModule(event.target.value)}
              disabled={status === 'uploading'}
            />
          </div>

          {status === 'uploading' && (
            <div className="doc-progress" role="status" aria-live="polite">
              <div className="doc-progress-track">
                <span style={{ width: `${progress}%` }} />
              </div>
              <span>{progress}%</span>
            </div>
          )}

          {message && (
            <p className={`doc-status is-${status}`} role="status">
              {status === 'success' && <CheckCircle2 aria-hidden="true" />}
              {message}
              {savedId && <span className="doc-status-id">{savedId}</span>}
            </p>
          )}

          <p className="doc-note">
            The file stays in this browser tab. Refreshing the page removes the file bytes; the document
            record stays in the list.
          </p>
        </div>
      ) : (
        <div className="doc-upload-body">
          <p className="doc-note">
            Choose one or more existing ERP document records. Only the reference is returned to the page —
            no file is copied or uploaded.
          </p>
          <DocumentPicker
            documents={documents}
            selectedIds={selectedIds}
            onToggle={(id) =>
              setSelectedIds((previous) =>
                previous.includes(id) ? previous.filter((value) => value !== id) : [...previous, id],
              )
            }
          />
          {message && (
            <p className="doc-status is-error" role="status">
              {message}
            </p>
          )}
          {selectedDocs.length > 0 && (
            <div className="doc-selected-summary">
              <strong>{selectedDocs.length} reference{selectedDocs.length === 1 ? '' : 's'} ready</strong>
              <span>{selectedDocs.map((row) => row.id).join(', ')}</span>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
