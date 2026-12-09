import { useMemo, useState } from 'react';
import {
  CalendarClock,
  FileText,
  Filter,
  FolderTree,
  Layers,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  Breadcrumb,
  Button,
  DataTable,
  EmptyState,
  KpiGrid,
  Modal,
  PageHeader,
  PageLayout,
  Pagination,
  SearchInput,
  Select,
  StatCard,
  Toolbar,
} from '../../components/common';
import { DocumentPreview, DocumentUploadDialog } from '../../components/documents';
import { useDocuments } from '../../context/DocumentsContext';
import {
  DOCUMENT_CATEGORIES,
  DOCUMENT_FILE_TYPES,
  DOCUMENT_MODULES,
  formatFileSize,
} from '../../data/documentsData';
import './documents.css';

const PAGE_SIZE_OPTIONS = [10, 25, 50];
const DATE_RANGES = [
  { value: 'All', label: 'All dates' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
];

function daysAgoIso(days) {
  const date = new Date();
  date.setDate(date.getDate() - Number(days));
  return date.toISOString().slice(0, 10);
}

/**
 * Module 15 — Documents.
 *
 * Frontend only: the list describes document records. A file chosen from the
 * computer is added to this browser tab only; nothing is sent to a server.
 */
export default function DocumentsModulePage() {
  const { documents, removeDocument, nextId } = useDocuments();

  const [search, setSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState({ type: 'All', module: 'All', category: 'All', range: 'All' });
  const [draftFilters, setDraftFilters] = useState(filters);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [linkedDocs, setLinkedDocs] = useState([]);
  const [toast, setToast] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const recentlyCutoff = daysAgoIso(30);

  const totals = useMemo(() => {
    const categories = new Set(documents.map((row) => row.category).filter(Boolean));
    const modules = new Set(documents.map((row) => row.sourceModule).filter(Boolean));
    return {
      total: documents.length,
      recent: documents.filter((row) => row.uploadedAt >= recentlyCutoff).length,
      categories: categories.size,
      modules: modules.size,
    };
  }, [documents, recentlyCutoff]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const cutoff = filters.range === 'All' ? '' : daysAgoIso(filters.range);
    return documents.filter((row) => {
      if (filters.type !== 'All' && row.fileType !== filters.type) return false;
      if (filters.module !== 'All' && row.sourceModule !== filters.module) return false;
      if (filters.category !== 'All' && row.category !== filters.category) return false;
      if (cutoff && row.uploadedAt < cutoff) return false;
      if (!query) return true;
      return [row.name, row.id, row.category, row.sourceModule, row.uploadedBy, row.fileType]
        .join(' ')
        .toLowerCase()
        .includes(query);
    });
  }, [documents, search, filters]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const firstShown = filtered.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const lastShown = Math.min(filtered.length, safePage * pageSize);

  const refresh = () => {
    setRefreshing(true);
    setToast('');
    window.setTimeout(() => {
      setRefreshing(false);
      setToast('Document register refreshed from the frontend store.');
    }, 400);
  };

  const applyFilters = () => {
    setFilters(draftFilters);
    setPage(1);
    setFiltersOpen(false);
  };

  const resetFilters = () => {
    const empty = { type: 'All', module: 'All', category: 'All', range: 'All' };
    setDraftFilters(empty);
    setFilters(empty);
    setPage(1);
  };

  const columns = [
    {
      key: 'name',
      label: 'Document Name',
      sortable: false,
      render: (row) => (
        <button type="button" className="link-button cell-strong doc-name-cell" onClick={() => setPreviewDoc(row)}>
          {row.name}
        </button>
      ),
    },
    { key: 'id', label: 'Document ID', width: 128, render: (row) => <span className="cell-id">{row.id}</span> },
    {
      key: 'fileType',
      label: 'File Type',
      width: 96,
      render: (row) => <span className="chip chip-mint">{row.fileType}</span>,
    },
    { key: 'size', label: 'File Size', width: 104, render: (row) => formatFileSize(row.size) },
    { key: 'sourceModule', label: 'Source Module', width: 210 },
    { key: 'uploadedBy', label: 'Uploaded By', width: 130 },
    { key: 'uploadedAt', label: 'Upload Date', width: 120 },
  ];

  return (
    <PageLayout
      breadcrumb={<Breadcrumb items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Documents' }]} />}
      header={
        <PageHeader
          icon={FileText}
          title="Documents"
          subtitle="One document library for engineering records. Frontend only: files stay in this browser tab."
          actions={
            <Button icon={Upload} onClick={() => setUploadOpen(true)}>
              Upload Document
            </Button>
          }
        />
      }
    >
      {toast && (
        <div className="doc-toast" role="status">
          {toast}
          <button type="button" className="icon-btn" aria-label="Dismiss message" onClick={() => setToast('')}>
            <X aria-hidden="true" />
          </button>
        </div>
      )}

      <KpiGrid>
        <StatCard icon={FileText} label="Total Documents" value={String(totals.total)} sub="All records in the library" tone="teal" />
        <StatCard
          icon={CalendarClock}
          label="Recently Uploaded"
          value={String(totals.recent)}
          sub="Last 30 days"
          tone="emerald"
        />
        <StatCard icon={FolderTree} label="Document Categories" value={String(totals.categories)} sub="In use in this library" tone="blue" />
        <StatCard icon={Layers} label="Source Modules" value={String(totals.modules)} sub="Modules that own documents" tone="purple" />
      </KpiGrid>

      <Toolbar
        left={
          <>
            <Button
              variant={filtersOpen ? 'secondary' : 'ghost'}
              icon={Filter}
              onClick={() => setFiltersOpen((open) => !open)}
            >
              {filtersOpen ? 'Hide Filters' : 'Show Filters'}
            </Button>
            <Button variant="ghost" icon={RefreshCw} onClick={refresh}>
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </Button>
            {(filters.type !== 'All' || filters.module !== 'All' || filters.category !== 'All' || filters.range !== 'All') && (
              <Button variant="ghost" icon={X} onClick={resetFilters}>
                Clear Filters
              </Button>
            )}
          </>
        }
        right={
          <SearchInput
            id="documents-search"
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search document, ID, module..."
            ariaLabel="Search documents"
          />
        }
        count={`Showing ${firstShown}-${lastShown} of ${filtered.length}`}
      />

      {filtersOpen && (
        <div className="filter-panel">
          <div className="filter-grid">
            <Select
              id="doc-filter-type"
              label="File Type"
              options={['All', ...DOCUMENT_FILE_TYPES].map((value) => ({
                value,
                label: value === 'All' ? 'All types' : value,
              }))}
              value={draftFilters.type}
              onChange={(event) => setDraftFilters((previous) => ({ ...previous, type: event.target.value }))}
            />
            <Select
              id="doc-filter-module"
              label="Module"
              options={['All', ...DOCUMENT_MODULES].map((value) => ({
                value,
                label: value === 'All' ? 'All modules' : value,
              }))}
              value={draftFilters.module}
              onChange={(event) => setDraftFilters((previous) => ({ ...previous, module: event.target.value }))}
            />
            <Select
              id="doc-filter-category"
              label="Category"
              options={['All', ...DOCUMENT_CATEGORIES].map((value) => ({
                value,
                label: value === 'All' ? 'All categories' : value,
              }))}
              value={draftFilters.category}
              onChange={(event) => setDraftFilters((previous) => ({ ...previous, category: event.target.value }))}
            />
            <Select
              id="doc-filter-date"
              label="Upload Date"
              options={DATE_RANGES}
              value={draftFilters.range}
              onChange={(event) => setDraftFilters((previous) => ({ ...previous, range: event.target.value }))}
            />
            <div className="doc-filter-actions">
              <Button variant="ghost" onClick={resetFilters}>
                Reset
              </Button>
              <Button onClick={applyFilters}>Apply Filters</Button>
            </div>
          </div>
        </div>
      )}

      {linkedDocs.length > 0 && (
        <div className="doc-linked-panel">
          <div className="doc-linked-head">
            <strong>Selected document references</strong>
            <span>{linkedDocs.length} ready to attach to a module form</span>
          </div>
          <ul>
            {linkedDocs.map((row) => (
              <li key={row.id}>
                <FileText aria-hidden="true" />
                <span>
                  <strong>{row.name}</strong>
                  <em>
                    {row.id} · {row.fileType}
                  </em>
                </span>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Remove ${row.id}`}
                  onClick={() => setLinkedDocs((previous) => previous.filter((item) => item.id !== row.id))}
                >
                  <X aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          <p className="doc-note">Reference only. No file is copied, uploaded or stored on a server.</p>
        </div>
      )}

      <section className="table-card">
        <DataTable
          columns={columns}
          rows={pageRows}
          tableId="documents-register"
          ariaLabel="Documents"
          rowActions={(row) => [
            { key: 'preview', label: 'Preview document' },
            { key: 'delete', label: 'Remove document', icon: Trash2, danger: true },
          ]}
          onRowAction={(key, row) => {
            if (key === 'preview') setPreviewDoc(row);
            if (key === 'delete') setPendingDelete(row);
          }}
          onRowClick={(row) => setPreviewDoc(row)}
          emptyContent={
            <EmptyState
              icon={FileText}
              title="No documents found"
              message="No document matches the current search or filters. Clear the filters or upload a document."
            />
          }
        />
      </section>

      <Pagination
        page={safePage}
        totalPages={totalPages}
        pageSize={pageSize}
        pageSizeOptions={PAGE_SIZE_OPTIONS}
        pageInfo={`Showing ${firstShown}-${lastShown} of ${filtered.length}`}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPageSize(size);
          setPage(1);
        }}
      />

      <DocumentUploadDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onLinked={(rows) =>
          setLinkedDocs((previous) => {
            const ids = new Set(previous.map((row) => row.id));
            return [...previous, ...rows.filter((row) => !ids.has(row.id))];
          })
        }
      />

      <DocumentPreview open={Boolean(previewDoc)} document={previewDoc} onClose={() => setPreviewDoc(null)} />

      <Modal
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        title="Remove document record?"
        subtitle={pendingDelete ? `${pendingDelete.id} · ${pendingDelete.name}` : ''}
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button
              icon={Trash2}
              onClick={() => {
                if (pendingDelete) {
                  removeDocument(pendingDelete.id);
                  setLinkedDocs((previous) => previous.filter((row) => row.id !== pendingDelete.id));
                  setToast(`${pendingDelete.id} removed from the frontend document list.`);
                }
                setPendingDelete(null);
              }}
            >
              Remove
            </Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          This removes the document record from this browser. Existing module records and attachments are
          not changed.
        </p>
      </Modal>
    </PageLayout>
  );
}
