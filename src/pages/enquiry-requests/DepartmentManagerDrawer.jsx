import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Pencil,
  Plus,
  Power,
  Trash2,
  TriangleAlert,
  X,
} from 'lucide-react';
import { Button, Modal } from '../../components/common';
import { useDepartments } from '../../context/DepartmentContext';
import { useEnquiryRequests } from '../../context/EnquiryRequestContext';
import { matchesDepartment } from '../../services/departments/departmentService';

const EMPTY_FORM = { name: '', code: '', description: '', active: 'Active' };

/**
 * Right-side department manager for the Request Register.
 * Departments are added, edited, reordered, deactivated or deleted here; the
 * register tabs and request form selectors read the same shared list.
 */
export default function DepartmentManagerDrawer({ open, onClose }) {
  const {
    departments,
    addDepartment,
    updateDepartment,
    setDepartmentActive,
    deleteDepartment,
    moveDepartment,
  } = useDepartments();
  const { requests, renameDepartmentReferences } = useEnquiryRequests();
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState('');
  const [editId, setEditId] = useState('');
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [editError, setEditError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState('');

  const counts = useMemo(() => {
    const map = new Map();
    departments.forEach((department) => {
      map.set(
        department.id,
        requests.filter((row) => row.source === 'Inter-Department' && matchesDepartment(row, department))
          .length,
      );
    });
    return map;
  }, [departments, requests]);

  if (!open) return null;

  const setField = (key, value) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setError('');
  };

  const submitAdd = (event) => {
    event.preventDefault();
    const result = addDepartment({
      name: form.name,
      code: form.code,
      description: form.description,
      active: form.active === 'Active',
    });
    if (result.error) {
      setError(result.error);
      return;
    }
    setForm(EMPTY_FORM);
    setError('');
  };

  const startEdit = (department) => {
    setEditId(department.id);
    setEditError('');
    setEditForm({
      name: department.name,
      code: department.code || '',
      description: department.description || '',
      active: department.active ? 'Active' : 'Inactive',
    });
  };

  const submitEdit = (event) => {
    event.preventDefault();
    const result = updateDepartment(editId, {
      name: editForm.name,
      code: editForm.code,
      description: editForm.description,
      active: editForm.active === 'Active',
    });
    if (result.error) {
      setEditError(result.error);
      return;
    }
    if (result.renamedFrom) renameDepartmentReferences(result.renamedFrom, editForm.name);
    setEditId('');
    setEditError('');
  };

  const askDelete = (department) => {
    setDeleteError('');
    setDeleteTarget(department);
  };

  return (
    <>
      <div className="dept-drawer-backdrop" onClick={onClose}>
        <aside
          className="dept-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Manage departments"
          onClick={(event) => event.stopPropagation()}
        >
          <header className="dept-drawer-head">
            <div>
              <h2>Manage Departments</h2>
              <p>Departments shown as Inter-Department tabs and request selectors.</p>
            </div>
            <button type="button" className="dept-drawer-close" aria-label="Close" onClick={onClose}>
              <X aria-hidden="true" />
            </button>
          </header>

          <div className="dept-drawer-body">
            <form className="dept-add-card" onSubmit={submitAdd}>
              <h3>Add Department</h3>
              <div className="dept-form-grid">
                <label className="form-field">
                  <span className="form-label">Department Name *</span>
                  <input
                    className="form-input"
                    value={form.name}
                    placeholder="e.g. Marketing"
                    onChange={(event) => setField('name', event.target.value)}
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">Department Code</span>
                  <input
                    className="form-input"
                    value={form.code}
                    placeholder="e.g. MKT"
                    onChange={(event) => setField('code', event.target.value)}
                  />
                </label>
                <label className="form-field dept-form-full">
                  <span className="form-label">Description</span>
                  <input
                    className="form-input"
                    value={form.description}
                    placeholder="Marketing and customer development"
                    onChange={(event) => setField('description', event.target.value)}
                  />
                </label>
                <label className="form-field">
                  <span className="form-label">Status</span>
                  <select
                    className="form-select"
                    value={form.active}
                    onChange={(event) => setField('active', event.target.value)}
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </label>
              </div>
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <div className="dept-form-actions">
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
                  Add Department
                </Button>
              </div>
            </form>

            <div className="dept-list-head">
              <h3>Departments</h3>
              <span>{departments.length} configured</span>
            </div>

            {deleteError && (
              <div className="er-dialog-note is-warning">
                <TriangleAlert aria-hidden="true" />
                <p>{deleteError}</p>
              </div>
            )}

            <ul className="dept-list">
              {departments.map((department, index) => {
                const count = counts.get(department.id) || 0;
                const isEditing = editId === department.id;
                return (
                  <li
                    key={department.id}
                    className={`dept-list-row${department.active ? '' : ' is-inactive'}`}
                  >
                    {isEditing ? (
                      <form className="dept-edit-form" onSubmit={submitEdit}>
                        <div className="dept-form-grid">
                          <label className="form-field">
                            <span className="form-label">Name *</span>
                            <input
                              className="form-input"
                              value={editForm.name}
                              onChange={(event) =>
                                setEditForm((previous) => ({ ...previous, name: event.target.value }))
                              }
                            />
                          </label>
                          <label className="form-field">
                            <span className="form-label">Code</span>
                            <input
                              className="form-input"
                              value={editForm.code}
                              onChange={(event) =>
                                setEditForm((previous) => ({ ...previous, code: event.target.value }))
                              }
                            />
                          </label>
                          <label className="form-field">
                            <span className="form-label">Status</span>
                            <select
                              className="form-select"
                              value={editForm.active}
                              onChange={(event) =>
                                setEditForm((previous) => ({ ...previous, active: event.target.value }))
                              }
                            >
                              <option value="Active">Active</option>
                              <option value="Inactive">Inactive</option>
                            </select>
                          </label>
                          <label className="form-field dept-form-full">
                            <span className="form-label">Description</span>
                            <input
                              className="form-input"
                              value={editForm.description}
                              onChange={(event) =>
                                setEditForm((previous) => ({
                                  ...previous,
                                  description: event.target.value,
                                }))
                              }
                            />
                          </label>
                        </div>
                        {editError && (
                          <p className="form-error" role="alert">
                            {editError}
                          </p>
                        )}
                        <div className="dept-form-actions">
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
                          <Button type="submit" size="sm">
                            Save Changes
                          </Button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div className="dept-row-main">
                          <div>
                            <strong>{department.name}</strong>
                            {department.code && <span className="dept-code">{department.code}</span>}
                            {department.system && <span className="dept-tag">Default</span>}
                            {!department.active && <span className="dept-tag is-muted">Inactive</span>}
                          </div>
                          <p>{department.description || 'No description'}</p>
                        </div>
                        <span className="dept-count" title="Inter-department requests">
                          {count}
                        </span>
                        <div className="dept-row-actions">
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Move ${department.name} up`}
                            disabled={index === 0}
                            onClick={() => moveDepartment(department.id, -1)}
                          >
                            <ArrowUp aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Move ${department.name} down`}
                            disabled={index === departments.length - 1}
                            onClick={() => moveDepartment(department.id, 1)}
                          >
                            <ArrowDown aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Edit ${department.name}`}
                            onClick={() => startEdit(department)}
                          >
                            <Pencil aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`${department.active ? 'Deactivate' : 'Activate'} ${department.name}`}
                            onClick={() => setDepartmentActive(department.id, !department.active)}
                          >
                            <Power aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn is-danger"
                            aria-label={`Delete ${department.name}`}
                            onClick={() => askDelete(department)}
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
          </div>
        </aside>
      </div>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete department"
        subtitle={deleteTarget ? `${deleteTarget.name}${deleteTarget.code ? ` · ${deleteTarget.code}` : ''}` : undefined}
        maxWidth="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              icon={Trash2}
              onClick={() => {
                const result = deleteDepartment(deleteTarget.id);
                if (result.error) {
                  setDeleteError(result.error);
                  setDeleteTarget(null);
                  return;
                }
                setDeleteTarget(null);
              }}
            >
              Delete Department
            </Button>
          </>
        }
      >
        <div className="er-dialog-note is-warning">
          <TriangleAlert aria-hidden="true" />
          <p>
            {deleteTarget && (counts.get(deleteTarget.id) || 0) > 0
              ? `${deleteTarget.name} has ${counts.get(deleteTarget.id)} request record(s). The requests are kept and stay in All Requests with their department name. Only the department and its tab are removed.`
              : 'This department has no request records. Only the department and its tab are removed.'}
          </p>
        </div>
      </Modal>
    </>
  );
}
