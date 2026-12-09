import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  GripVertical,
  Lock,
  Pencil,
  Plus,
  Trash2,
  TriangleAlert,
  X,
} from 'lucide-react';
import { Button, Modal } from '../../components/common';
import { COLUMN_TYPES, COLUMN_TYPE_LABELS } from '../../services/bom/bomItemColumns';

const EMPTY_FORM = { name: '', type: 'text', options: '' };

/**
 * Right-side drawer for the BOM Items columns.
 * System columns keep their item data; custom columns store values under
 * their stable column id.
 */
export default function BomItemColumnsDrawer({
  open,
  onClose,
  columns = [],
  onAdd,
  onUpdate,
  onDelete,
  onToggle,
  onMove,
  onReorder,
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [editId, setEditId] = useState('');
  const [editName, setEditName] = useState('');
  const [editError, setEditError] = useState('');
  const [dragId, setDragId] = useState('');
  const [dropId, setDropId] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  if (!open) return null;

  const submitAdd = (event) => {
    event.preventDefault();
    const result = onAdd({
      name: form.name,
      type: form.type,
      options: form.type === 'dropdown' ? form.options.split(',') : [],
    });
    if (result?.error) {
      setError(result.error);
      return;
    }
    setForm(EMPTY_FORM);
    setError('');
  };

  const submitRename = (event) => {
    event.preventDefault();
    const result = onUpdate(editId, { name: editName });
    if (result?.error) {
      setEditError(result.error);
      return;
    }
    setEditId('');
    setEditError('');
  };

  return (
    <>
      <div className="bom-cols-backdrop" onClick={onClose}>
        <aside
          className="bom-cols-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Manage BOM Item Columns"
          onClick={(event) => event.stopPropagation()}
        >
          <header className="bom-cols-head">
            <div>
              <h2>Manage BOM Item Columns</h2>
              <p>Add extra fields, reorder columns and control what the item table shows.</p>
            </div>
            <button type="button" className="bom-cols-close" aria-label="Close" onClick={onClose}>
              <X aria-hidden="true" />
            </button>
          </header>

          <div className="bom-cols-body">
            <form className="bom-cols-add" onSubmit={submitAdd}>
              <h3>Add Column</h3>
              <div className="bom-cols-form">
                <label className="form-field">
                  <span className="form-label">Column Name *</span>
                  <input
                    className="form-input"
                    value={form.name}
                    placeholder="e.g. Supplier"
                    onChange={(event) => {
                      setForm((previous) => ({ ...previous, name: event.target.value }));
                      setError('');
                    }}
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">Column Type *</span>
                  <select
                    className="form-select"
                    value={form.type}
                    onChange={(event) => {
                      setForm((previous) => ({ ...previous, type: event.target.value }));
                      setError('');
                    }}
                  >
                    {COLUMN_TYPES.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </label>
                {form.type === 'dropdown' && (
                  <label className="form-field bom-cols-full">
                    <span className="form-label">Dropdown Options *</span>
                    <input
                      className="form-input"
                      value={form.options}
                      placeholder="e.g. Approved, Pending, Rejected"
                      onChange={(event) => {
                        setForm((previous) => ({ ...previous, options: event.target.value }));
                        setError('');
                      }}
                    />
                    <span className="form-hint">Separate each option with a comma.</span>
                  </label>
                )}
              </div>
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <div className="bom-cols-form-actions">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setForm(EMPTY_FORM);
                    setError('');
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" icon={Plus}>
                  Add Column
                </Button>
              </div>
            </form>

            <div className="bom-cols-list-head">
              <h3>Columns</h3>
              <span>{columns.length} configured</span>
            </div>

            <ul className="bom-cols-list">
              {columns.map((column, index) => {
                const isEditing = editId === column.id;
                return (
                  <li
                    key={column.id}
                    className={`bom-cols-row${dropId === column.id && dragId !== column.id ? ' is-drop' : ''}`}
                    draggable={!isEditing}
                    onDragStart={() => setDragId(column.id)}
                    onDragEnd={() => {
                      setDragId('');
                      setDropId('');
                    }}
                    onDragOver={(event) => {
                      event.preventDefault();
                      setDropId(column.id);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      onReorder(dragId, column.id);
                      setDragId('');
                      setDropId('');
                    }}
                  >
                    <span className="bom-cols-grip" aria-hidden="true">
                      <GripVertical />
                    </span>

                    {isEditing ? (
                      <form className="bom-cols-rename" onSubmit={submitRename}>
                        <input
                          className="form-input"
                          value={editName}
                          aria-label={`Rename ${column.name}`}
                          onChange={(event) => {
                            setEditName(event.target.value);
                            setEditError('');
                          }}
                        />
                        <Button type="submit" size="sm">
                          Save
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditId('');
                            setEditError('');
                          }}
                        >
                          Cancel
                        </Button>
                        {editError && (
                          <span className="form-error" role="alert">
                            {editError}
                          </span>
                        )}
                      </form>
                    ) : (
                      <>
                        <div className="bom-cols-name">
                          <strong>{column.name}</strong>
                          <span className="bom-cols-type">{COLUMN_TYPE_LABELS[column.type]}</span>
                          <span className={`bom-cols-tag${column.system ? '' : ' is-custom'}`}>
                            {column.system ? 'System' : 'Custom'}
                          </span>
                          {column.mandatory && (
                            <span className="bom-cols-lock" title="Required column">
                              <Lock aria-hidden="true" /> Required
                            </span>
                          )}
                          {!column.mandatory && !column.visible && (
                            <span className="bom-cols-tag is-muted">Hidden</span>
                          )}
                        </div>

                        <div className="bom-cols-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Move ${column.name} up`}
                            disabled={index === 0}
                            onClick={() => onMove(column.id, -1)}
                          >
                            <ArrowUp aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Move ${column.name} down`}
                            disabled={index === columns.length - 1}
                            onClick={() => onMove(column.id, 1)}
                          >
                            <ArrowDown aria-hidden="true" />
                          </button>
                          {!column.mandatory && (
                            <button
                              type="button"
                              className="icon-btn"
                              aria-label={`${column.visible ? 'Hide' : 'Show'} ${column.name}`}
                              onClick={() => onToggle(column.id, !column.visible)}
                            >
                              {column.visible ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
                            </button>
                          )}
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Rename ${column.name}`}
                            onClick={() => {
                              setEditId(column.id);
                              setEditName(column.name);
                              setEditError('');
                            }}
                          >
                            <Pencil aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn is-danger"
                            aria-label={`Delete ${column.name}`}
                            disabled={column.system}
                            title={column.system ? 'System columns cannot be deleted.' : 'Delete column'}
                            onClick={() => setDeleteTarget(column)}
                          >
                            <Trash2 aria-hidden="true" />
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="form-hint bom-cols-note">
              Drag a row to reorder it. Hidden columns keep their values. Required columns cannot be
              hidden or deleted.
            </p>
          </div>
        </aside>
      </div>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete column"
        subtitle={deleteTarget ? deleteTarget.name : undefined}
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              icon={Trash2}
              onClick={() => {
                const id = deleteTarget.id;
                setDeleteTarget(null);
                onDelete(id);
              }}
            >
              Delete Column
            </Button>
          </>
        }
      >
        <div className="er-dialog-note is-warning">
          <TriangleAlert aria-hidden="true" />
          <p>
            This removes the column from the item table and deletes its saved values from all BOM items
            in this browser. This cannot be undone.
          </p>
        </div>
      </Modal>
    </>
  );
}
