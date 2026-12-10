import { useMemo, useState } from 'react';
import {
  ChevronDown,
  Link2,
  Paperclip,
  Plus,
  Search,
  Trash2,
  Upload,
  Download,
  X,
} from 'lucide-react';
import { Button, Input, Modal } from '../../components/common';
import {
  deleteAttachment,
  downloadAttachment,
  uploadAttachment,
} from '../../services/attachmentStorage';

/* --------------------------------------------------------------- helpers */

let sequence = 0;
function localId(prefix) {
  sequence += 1;
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${sequence}`;
}

export const EMPTY_ATTACHMENT = () => [];

function attachmentRow(metadata) {
  return {
    attachmentId: metadata.attachmentId,
    name: metadata.originalFileName || metadata.fileName || 'Attachment',
    size: Number(metadata.fileSize) || 0,
  };
}

function partEntry(part) {
  return {
    id: localId('DP'),
    partId: part.id || '',
    name: part.name || '',
    number: part.partNumber || part.number || '',
    attachments: [],
  };
}

/** Build the assembly → parts tree from a saved design record. */
export function treeFromDesign(design, parts = [], assemblies = []) {
  if (!design) return [];
  if (Array.isArray(design.linkedAssemblies)) {
    return design.linkedAssemblies.map((assembly) => ({
      id: assembly.id || localId('DA'),
      linkedAssemblyId: assembly.linkedAssemblyId || '',
      name: assembly.name || '',
      number: assembly.number || '',
      attachments: Array.isArray(assembly.attachments) ? assembly.attachments : [],
      open: false,
      parts: (assembly.parts || []).map((part) => ({
        id: part.id || localId('DP'),
        partId: part.partId || '',
        name: part.name || '',
        number: part.number || '',
        attachments: Array.isArray(part.attachments) ? part.attachments : [],
      })),
    }));
  }

  const legacyPartIds = Array.isArray(design.linkedPartIds) ? design.linkedPartIds : [];
  const legacyAssemblyIds = Array.isArray(design.linkedAssemblyIds) ? design.linkedAssemblyIds : [];
  if (!legacyPartIds.length && !legacyAssemblyIds.length) return [];

  const usedPartIds = new Set();
  const tree = legacyAssemblyIds.map((assemblyId) => {
    const master = assemblies.find((row) => row.id === assemblyId);
    const assemblyParts = parts
      .filter((part) => legacyPartIds.includes(part.id) && part.parentAssemblyId === assemblyId)
      .map((part) => {
        usedPartIds.add(part.id);
        return partEntry(part);
      });
    return {
      id: `DA-${assemblyId}`,
      linkedAssemblyId: assemblyId,
      name: master?.name || assemblyId,
      number: master?.number || '',
      attachments: [],
      open: false,
      parts: assemblyParts,
    };
  });

  const leftover = parts.filter(
    (part) => legacyPartIds.includes(part.id) && !usedPartIds.has(part.id),
  );
  if (leftover.length) {
    tree.push({
      id: 'DA-direct-parts',
      linkedAssemblyId: '',
      name: 'Linked Parts',
      number: '',
      attachments: [],
      open: false,
      parts: leftover.map(partEntry),
    });
  }

  return tree;
}

/** Flat id arrays kept on the design record for other modules and reports. */
export function idsFromTree(tree) {
  const linkedPartIds = [];
  const linkedAssemblyIds = [];
  tree.forEach((assembly) => {
    if (assembly.linkedAssemblyId) linkedAssemblyIds.push(assembly.linkedAssemblyId);
    assembly.parts.forEach((part) => {
      if (part.partId) linkedPartIds.push(part.partId);
    });
  });
  return {
    linkedPartIds: [...new Set(linkedPartIds)],
    linkedAssemblyIds: [...new Set(linkedAssemblyIds)],
  };
}

export function countTree(tree) {
  const parts = tree.reduce((total, assembly) => total + assembly.parts.length, 0);
  const files = tree.reduce(
    (total, assembly) =>
      total +
      assembly.attachments.length +
      assembly.parts.reduce((sum, part) => sum + part.attachments.length, 0),
    0,
  );
  return { assemblies: tree.length, parts, files };
}

function formatSize(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/* ---------------------------------------------------------- attachments */

function AttachmentList({ rows, onRemove, onDownload, busy }) {
  if (!rows.length) {
    return <span className="dlr-att-empty">No files</span>;
  }
  return (
    <ul className="dlr-att-list">
      {rows.map((row) => (
        <li className="dlr-att-row" key={row.attachmentId}>
          <Paperclip aria-hidden="true" />
          <span className="dlr-att-name" title={row.name}>
            {row.name}
          </span>
          <span className="dlr-att-size">{formatSize(row.size)}</span>
          <button
            type="button"
            className="icon-btn"
            aria-label={`Download ${row.name}`}
            title="Download"
            disabled={busy === row.attachmentId}
            onClick={() => onDownload(row)}
          >
            <Download aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label={`Remove ${row.name}`}
            title="Remove"
            onClick={() => onRemove(row)}
          >
            <X aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/* -------------------------------------------------------------- component */

export default function DesignLinkedRecords({
  tree,
  setTree,
  parts = [],
  assemblies = [],
  designId = '',
  uploadedBy = '',
  disabled = false,
}) {
  const [pickerFor, setPickerFor] = useState(null);
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState([]);
  const [newPart, setNewPart] = useState({ name: '', number: '', files: [] });
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');

  const totals = countTree(tree);

  const updateAssembly = (assemblyId, patch) =>
    setTree((previous) =>
      previous.map((assembly) =>
        assembly.id === assemblyId ? { ...assembly, ...patch } : assembly,
      ),
    );

  const updatePart = (assemblyId, partId, patch) =>
    setTree((previous) =>
      previous.map((assembly) =>
        assembly.id === assemblyId
          ? {
              ...assembly,
              parts: assembly.parts.map((part) =>
                part.id === partId ? { ...part, ...patch } : part,
              ),
            }
          : assembly,
      ),
    );

  const addAssembly = () => {
    setTree((previous) => [
      ...previous,
      {
        id: localId('DA'),
        linkedAssemblyId: '',
        name: '',
        number: '',
        attachments: [],
        open: true,
        parts: [],
      },
    ]);
  };

  const removeAssembly = (assembly) => {
    const label = assembly.name || 'this assembly';
    if (!window.confirm(`Remove ${label}? Its parts and files are removed from this design only.`)) {
      return;
    }
    setTree((previous) => previous.filter((row) => row.id !== assembly.id));
  };

  const attachFiles = async (assemblyId, partId, fileList) => {
    const files = [...(fileList || [])];
    if (!files.length) return;
    const ownerKey = partId
      ? `design:${designId}:part:${partId}`
      : `design:${designId}:assembly:${assemblyId}`;
    setNotice('');
    for (const file of files) {
      try {
        setBusy(ownerKey);
        const metadata = await uploadAttachment({ analysisId: ownerKey, file, uploadedBy });
        const row = attachmentRow(metadata);
        setTree((previous) =>
          previous.map((assembly) => {
            if (assembly.id !== assemblyId) return assembly;
            if (!partId) return { ...assembly, attachments: [...assembly.attachments, row] };
            return {
              ...assembly,
              parts: assembly.parts.map((part) =>
                part.id === partId ? { ...part, attachments: [...part.attachments, row] } : part,
              ),
            };
          }),
        );
      } catch (error) {
        setNotice(error?.message || `Could not attach ${file.name}.`);
      }
    }
    setBusy('');
  };

  const removeAttachment = async (assemblyId, partId, row) => {
    try {
      await deleteAttachment(row.attachmentId);
    } catch {
      // The metadata row is still removed from the design below.
    }
    setTree((previous) =>
      previous.map((assembly) => {
        if (assembly.id !== assemblyId) return assembly;
        if (!partId) {
          return {
            ...assembly,
            attachments: assembly.attachments.filter((item) => item.attachmentId !== row.attachmentId),
          };
        }
        return {
          ...assembly,
          parts: assembly.parts.map((part) =>
            part.id === partId
              ? {
                  ...part,
                  attachments: part.attachments.filter(
                    (item) => item.attachmentId !== row.attachmentId,
                  ),
                }
              : part,
          ),
        };
      }),
    );
  };

  const download = async (row) => {
    try {
      setBusy(row.attachmentId);
      await downloadAttachment(row.attachmentId);
      setNotice('');
    } catch (error) {
      setNotice(error?.message || `Could not download ${row.name}.`);
    }
    setBusy('');
  };

  const removePart = (assembly, part) => {
    if (!window.confirm(`Remove ${part.name || 'this part'} from ${assembly.name || 'the assembly'}?`)) {
      return;
    }
    setTree((previous) =>
      previous.map((row) =>
        row.id === assembly.id
          ? { ...row, parts: row.parts.filter((item) => item.id !== part.id) }
          : row,
      ),
    );
  };

  const currentAssembly = tree.find((assembly) => assembly.id === pickerFor) || null;
  const linkedInAssembly = useMemo(
    () => new Set((currentAssembly?.parts || []).map((part) => part.partId).filter(Boolean)),
    [currentAssembly],
  );
  const availableParts = useMemo(
    () =>
      parts.filter((part) => {
        const text = `${part.name} ${part.partNumber}`.toLowerCase();
        return !linkedInAssembly.has(part.id) && text.includes(search.trim().toLowerCase());
      }),
    [parts, search, linkedInAssembly],
  );

  const openPicker = (assemblyId) => {
    setPickerFor(assemblyId);
    setSearch('');
    setPicked([]);
    setNewPart({ name: '', number: '', files: [] });
    setNotice('');
  };

  const addPicked = () => {
    if (!currentAssembly || !picked.length) return;
    setTree((previous) =>
      previous.map((assembly) =>
        assembly.id === currentAssembly.id
          ? {
              ...assembly,
              parts: [
                ...assembly.parts,
                ...picked.map((id) => {
                  const master = parts.find((part) => part.id === id);
                  return partEntry(master || { id, name: '' });
                }),
              ],
            }
          : assembly,
      ),
    );
    setPickerFor(null);
  };

  const addNewPart = () => {
    if (!currentAssembly) return;
    const name = newPart.name.trim();
    const number = newPart.number.trim();
    if (!name || !number) {
      setNotice('Enter a part name and a part number.');
      return;
    }
    const duplicate = currentAssembly.parts.some(
      (part) => part.number.toLowerCase() === number.toLowerCase(),
    );
    if (duplicate) {
      setNotice('This part number is already in the assembly.');
      return;
    }
    const created = {
      id: localId('DP'),
      partId: '',
      name,
      number,
      attachments: [],
    };
    setTree((previous) =>
      previous.map((assembly) =>
        assembly.id === currentAssembly.id
          ? { ...assembly, parts: [...assembly.parts, created] }
          : assembly,
      ),
    );
    const files = [...newPart.files];
    setPickerFor(null);
    if (files.length) attachFiles(currentAssembly.id, created.id, files);
  };

  return (
    <div className="dlr">
      <div className="bom-items-toolbar">
        <span className="bom-items-count">
          Assemblies: <strong>{totals.assemblies}</strong> · Parts: <strong>{totals.parts}</strong> ·
          Files: <strong>{totals.files}</strong>
        </span>
        <div className="bom-items-toolbar-actions">
          <Button variant="secondary" size="sm" icon={Plus} onClick={addAssembly}>
            Add Another Assembly
          </Button>
        </div>
      </div>

      {notice && (
        <p className="form-hint dlr-notice" role="alert">
          {notice}
        </p>
      )}

      {tree.length === 0 ? (
        <div className="bom-items-empty">
          <Link2 aria-hidden="true" />
          <strong>No assemblies linked yet.</strong>
          <span>Add an assembly, then select or create the parts that belong to it.</span>
          <Button variant="secondary" size="sm" icon={Plus} onClick={addAssembly}>
            Add Assembly
          </Button>
        </div>
      ) : (
        <div className="dlr-assembly-list">
          {tree.map((assembly, assemblyIndex) => {
            const open = Boolean(assembly.open);
            return (
              <section className={`dlr-assembly${open ? ' is-open' : ''}`} key={assembly.id}>
                <header className="dlr-assembly-head">
                  <button
                    type="button"
                    className="dlr-assembly-toggle"
                    aria-expanded={open}
                    onClick={() => updateAssembly(assembly.id, { open: !open })}
                  >
                    <span className="dlr-assembly-index">
                      Assembly {String(assemblyIndex + 1).padStart(2, '0')}
                    </span>
                    <span className="dlr-assembly-main">
                      <strong>{assembly.name || 'Untitled assembly'}</strong>
                      <span className="dlr-assembly-meta">
                        <span className="dlr-assembly-number">{assembly.number || 'No number'}</span>
                        <span className="dlr-chip">{assembly.parts.length} parts</span>
                        <span className={`dlr-chip${assembly.attachments.length ? ' is-filled' : ''}`}>
                          {assembly.attachments.length} files
                        </span>
                      </span>
                    </span>
                    <ChevronDown className="dlr-chevron" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Remove ${assembly.name || 'assembly'}`}
                    title="Remove assembly"
                    onClick={() => removeAssembly(assembly)}
                  >
                    <Trash2 aria-hidden="true" />
                  </button>
                </header>

                {open && (
                  <div className="dlr-assembly-body">
                    <div className="dlr-grid">
                      <Input
                        id={`dlr-name-${assembly.id}`}
                        label="Assembly Name"
                        placeholder="e.g. Conveyor Drive Assembly"
                        value={assembly.name}
                        disabled={disabled}
                        onChange={(event) =>
                          updateAssembly(assembly.id, { name: event.target.value })
                        }
                      />
                      <Input
                        id={`dlr-number-${assembly.id}`}
                        label="Assembly Number"
                        placeholder="e.g. ASM-001"
                        value={assembly.number}
                        disabled={disabled}
                        onChange={(event) =>
                          updateAssembly(assembly.id, { number: event.target.value })
                        }
                      />
                    </div>

                    <div className="dlr-attach-block">
                      <div className="dlr-block-head">
                        <span>Assembly Attachments</span>
                        <label className="button button-secondary button-sm dlr-upload">
                          <Upload aria-hidden="true" /> Add Files
                          <input
                            type="file"
                            multiple
                            onChange={(event) => {
                              attachFiles(assembly.id, '', event.target.files);
                              event.target.value = '';
                            }}
                          />
                        </label>
                      </div>
                      <AttachmentList
                        rows={assembly.attachments}
                        busy={busy}
                        onDownload={download}
                        onRemove={(row) => removeAttachment(assembly.id, '', row)}
                      />
                    </div>

                    <div className="dlr-parts-head">
                      <span className="dlr-parts-title">
                        Parts in This Assembly
                        <span className="dlr-chip">{assembly.parts.length}</span>
                      </span>
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={Plus}
                        onClick={() => openPicker(assembly.id)}
                      >
                        Add / Select Parts
                      </Button>
                    </div>

                    {assembly.parts.length === 0 ? (
                      <p className="dlr-empty-note">
                        No parts in this assembly. Use Add / Select Parts to add existing records or
                        enter a new part.
                      </p>
                    ) : (
                      <div className="dlr-part-list">
                        <div className="dlr-part-head">
                          <span>No.</span>
                          <span>Part Name</span>
                          <span>Part Number</span>
                          <span>Attachments</span>
                          <span>Actions</span>
                        </div>
                        {assembly.parts.map((part, partIndex) => (
                          <div className="dlr-part-row" key={part.id}>
                            <span className="bom-item-number">
                              {String(partIndex + 1).padStart(2, '0')}
                            </span>
                            <input
                              className="form-input"
                              aria-label={`Part name ${partIndex + 1}`}
                              placeholder="Part name"
                              value={part.name}
                              disabled={disabled}
                              onChange={(event) =>
                                updatePart(assembly.id, part.id, { name: event.target.value })
                              }
                            />
                            <input
                              className="form-input"
                              aria-label={`Part number ${partIndex + 1}`}
                              placeholder="Part number"
                              value={part.number}
                              disabled={disabled}
                              onChange={(event) =>
                                updatePart(assembly.id, part.id, { number: event.target.value })
                              }
                            />
                            <div className="dlr-part-files">
                              <span className={`dlr-chip${part.attachments.length ? ' is-filled' : ''}`}>
                                {part.attachments.length} file
                                {part.attachments.length === 1 ? '' : 's'}
                              </span>
                              <label className="dlr-icon-upload" title="Add files">
                                <Paperclip aria-hidden="true" />
                                <input
                                  type="file"
                                  multiple
                                  onChange={(event) => {
                                    attachFiles(assembly.id, part.id, event.target.files);
                                    event.target.value = '';
                                  }}
                                />
                              </label>
                              {part.attachments.length > 0 && (
                                <button
                                  type="button"
                                  className="link-button"
                                  onClick={() =>
                                    updatePart(assembly.id, part.id, {
                                      showFiles: !part.showFiles,
                                    })
                                  }
                                >
                                  {part.showFiles ? 'Hide' : 'View'}
                                </button>
                              )}
                            </div>
                            <div className="dlr-part-actions">
                              <button
                                type="button"
                                className="icon-btn"
                                aria-label={`Remove part ${partIndex + 1}`}
                                title="Remove from assembly"
                                onClick={() => removePart(assembly, part)}
                              >
                                <Trash2 aria-hidden="true" />
                              </button>
                            </div>
                            {part.showFiles && part.attachments.length > 0 && (
                              <div className="dlr-part-file-row">
                                <AttachmentList
                                  rows={part.attachments}
                                  busy={busy}
                                  onDownload={download}
                                  onRemove={(row) => removeAttachment(assembly.id, part.id, row)}
                                />
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(pickerFor)}
        onClose={() => setPickerFor(null)}
        title="Add / Select Parts"
        subtitle={currentAssembly?.name || 'New assembly'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setPickerFor(null)}>
              Cancel
            </Button>
            <Button icon={Plus} onClick={addPicked} disabled={!picked.length}>
              Add Selected ({picked.length})
            </Button>
          </>
        }
      >
        <div className="dlr-picker">
          <label className="dlr-search">
            <Search aria-hidden="true" />
            <input
              className="form-input"
              placeholder="Search parts by name or number"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          {availableParts.length === 0 ? (
            <p className="dlr-empty-note">No available parts match this search.</p>
          ) : (
            <ul className="dlr-picker-list">
              {availableParts.map((part) => {
                const checked = picked.includes(part.id);
                return (
                  <li key={part.id}>
                    <label className={`dlr-picker-row${checked ? ' is-checked' : ''}`}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setPicked((previous) =>
                            previous.includes(part.id)
                              ? previous.filter((id) => id !== part.id)
                              : [...previous, part.id],
                          )
                        }
                      />
                      <span>
                        <strong>{part.name}</strong>
                        <small>{part.partNumber}</small>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}

          <div className="dlr-new-part">
            <strong>Add a New Part</strong>
            <p className="form-hint">
              The part is stored inside this assembly. No separate Part Master record is created.
            </p>
            <div className="dlr-grid">
              <Input
                id="dlr-new-part-name"
                label="Part Name"
                value={newPart.name}
                onChange={(event) =>
                  setNewPart((previous) => ({ ...previous, name: event.target.value }))
                }
              />
              <Input
                id="dlr-new-part-number"
                label="Part Number"
                value={newPart.number}
                onChange={(event) =>
                  setNewPart((previous) => ({ ...previous, number: event.target.value }))
                }
              />
            </div>
            <label className="button button-secondary button-sm dlr-upload">
              <Paperclip aria-hidden="true" /> Part Attachments
              <input
                type="file"
                multiple
                onChange={(event) =>
                  setNewPart((previous) => ({
                    ...previous,
                    files: [...event.target.files],
                  }))
                }
              />
            </label>
            {newPart.files.length > 0 && (
              <p className="form-hint">{newPart.files.map((file) => file.name).join(', ')}</p>
            )}
            <div className="dlr-new-part-actions">
              <Button variant="secondary" size="sm" icon={Plus} onClick={addNewPart}>
                Add New Part
              </Button>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
