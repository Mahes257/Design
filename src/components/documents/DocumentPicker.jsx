import { useMemo, useState } from 'react';
import { Eye, FileText } from 'lucide-react';
import { Button, SearchInput, Select } from '../common';
import { formatFileSize } from '../../data/documentsData';
import DocumentPreview from './DocumentPreview';

/**
 * DocumentPicker — reusable "Inside ERP" document selector.
 *
 * Other module forms can mount this component and receive the chosen document
 * references through `onToggle` / `onSelect`. It only reads frontend records:
 * no API, no server storage.
 *
 * Props:
 *   documents   records to browse
 *   selectedIds ids currently chosen
 *   onToggle(id)  add or remove one id
 *   multiple    allow more than one id
 *   onSelect    optional (docs) => void called with the chosen records
 */
export default function DocumentPicker({
  documents = [],
  selectedIds = [],
  onToggle,
  multiple = true,
  fileTypes = [],
  modules = [],
  emptyText = 'No documents match the current search or filters.',
}) {
  const [search, setSearch] = useState('');
  const [type, setType] = useState('All');
  const [module, setModule] = useState('All');
  const [previewDoc, setPreviewDoc] = useState(null);

  const typeOptions = useMemo(
    () => ['All', ...new Set((fileTypes.length ? fileTypes : documents.map((row) => row.fileType)).filter(Boolean))],
    [documents, fileTypes],
  );
  const moduleOptions = useMemo(
    () => ['All', ...new Set((modules.length ? modules : documents.map((row) => row.sourceModule)).filter(Boolean))],
    [documents, modules],
  );

  const query = search.trim().toLowerCase();
  const rows = documents.filter((row) => {
    if (type !== 'All' && row.fileType !== type) return false;
    if (module !== 'All' && row.sourceModule !== module) return false;
    if (!query) return true;
    return [row.name, row.id, row.category, row.sourceModule, row.uploadedBy]
      .join(' ')
      .toLowerCase()
      .includes(query);
  });

  return (
    <div className="doc-picker">
      <div className="doc-picker-controls">
        <SearchInput
          id="doc-picker-search"
          value={search}
          onChange={setSearch}
          placeholder="Search name, ID, module..."
          ariaLabel="Search ERP documents"
        />
        <Select
          id="doc-picker-type"
          label="File Type"
          options={typeOptions.map((value) => ({ value, label: value === 'All' ? 'All types' : value }))}
          value={type}
          onChange={(event) => setType(event.target.value)}
        />
        <Select
          id="doc-picker-module"
          label="Module"
          options={moduleOptions.map((value) => ({ value, label: value === 'All' ? 'All modules' : value }))}
          value={module}
          onChange={(event) => setModule(event.target.value)}
        />
      </div>

      <ul className="doc-picker-list" aria-label="ERP document list">
        {rows.length === 0 && <li className="doc-picker-empty">{emptyText}</li>}
        {rows.map((row) => {
          const checked = selectedIds.includes(row.id);
          return (
            <li key={row.id} className={checked ? 'is-selected' : undefined}>
              <label className="doc-picker-row">
                <input
                  type={multiple ? 'checkbox' : 'radio'}
                  checked={checked}
                  onChange={() => onToggle?.(row.id)}
                  aria-label={`Select ${row.name}`}
                />
                <span className="doc-picker-icon" aria-hidden="true">
                  <FileText />
                </span>
                <span className="doc-picker-text">
                  <span className="cell-strong">{row.name}</span>
                  <span className="doc-picker-meta">
                    {row.id} · {row.fileType} · {formatFileSize(row.size)} · {row.sourceModule}
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={Eye}
                  onClick={(event) => {
                    event.preventDefault();
                    setPreviewDoc(row);
                  }}
                >
                  Preview
                </Button>
              </label>
            </li>
          );
        })}
      </ul>

      <p className="doc-picker-count">
        {rows.length} document{rows.length === 1 ? '' : 's'} shown · {selectedIds.length} selected
      </p>

      <DocumentPreview open={Boolean(previewDoc)} document={previewDoc} onClose={() => setPreviewDoc(null)} />
    </div>
  );
}
