import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Lock, Plus } from 'lucide-react';
import { cleanStatusName } from '../../services/statusOptionStore';

/**
 * Shared editable status field.
 * The user picks an existing status or adds a new custom status for the
 * module. Statuses passed in `protectedStatuses` stay read-only because a
 * workflow action sets them.
 */
export default function EditableStatusField({
  id = 'status-field',
  label = 'Status',
  value = 'Draft',
  options = [],
  protectedStatuses = [],
  onChange,
  onAdd,
  disabled = false,
  hint,
}) {
  const current = cleanStatusName(value) || 'Draft';
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  const [query, setQuery] = useState(current);
  const [adding, setAdding] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [error, setError] = useState('');
  const rootRef = useRef(null);
  const listId = `${id}-options`;

  const isProtected = (name) => protectedStatuses.includes(name);
  const custom = options.filter((name) => !isProtected(name));
  // Keep the saved value visible even if it is no longer in the option list.
  const selectable = custom.some((name) => cleanStatusName(name).toLowerCase() === current.toLowerCase())
    ? custom
    : [current, ...custom];
  const protectedOptions = options.filter((name) => isProtected(name));

  // Show every option when the list opens; filter only what the user types.
  const search = typing ? cleanStatusName(query).toLowerCase() : '';
  const visible = selectable.filter((name) => !search || name.toLowerCase().includes(search));

  useEffect(() => {
    if (!open) setQuery(current);
  }, [current, open]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false);
        setAdding(false);
        setError('');
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const pick = (name) => {
    onChange?.(name);
    setQuery(name);
    setTyping(false);
    setOpen(false);
    setAdding(false);
    setError('');
  };

  const startAdd = () => {
    setAdding(true);
    setError('');
    setDraftName(cleanStatusName(query) === current ? '' : cleanStatusName(query));
    setOpen(true);
  };

  const submitAdd = () => {
    const name = cleanStatusName(draftName);
    if (!name) {
      setError('Enter a status name.');
      return;
    }
    if (name.length > 40) {
      setError('Use 40 characters or fewer.');
      return;
    }
    const duplicate = [...selectable, ...protectedOptions].find(
      (row) => cleanStatusName(row).toLowerCase() === name.toLowerCase(),
    );
    if (duplicate) {
      setError(`"${duplicate}" already exists.`);
      return;
    }
    const result = onAdd?.(name);
    if (result?.error) {
      setError(result.error);
      return;
    }
    pick(name);
  };

  const closeAdd = () => {
    setAdding(false);
    setDraftName('');
    setError('');
  };

  return (
    <div className={`form-field mfg-status${open ? ' is-open' : ''}`} ref={rootRef}>
      <label className="form-label" htmlFor={`${id}-search`}>
        {label}
      </label>
      <div className="mfg-status-control">
        <input
          id={`${id}-search`}
          className="form-input mfg-status-input"
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          disabled={disabled}
          placeholder="Select or search a status"
          value={open ? query : current}
          onFocus={(event) => {
            if (disabled) return;
            setOpen(true);
            setTyping(false);
            event.target.select();
          }}
          onClick={() => {
            if (!disabled) setOpen(true);
          }}
          onChange={(event) => {
            if (disabled) return;
            setQuery(event.target.value);
            setTyping(true);
            setOpen(true);
            setAdding(false);
          }}
          onKeyDown={(event) => {
            if (disabled) return;
            if (event.key === 'Escape') {
              setOpen(false);
              setAdding(false);
              setError('');
              setTyping(false);
              setQuery(current);
            }
            if (event.key === 'Enter') {
              event.preventDefault();
              if (adding) {
                submitAdd();
                return;
              }
              const match = visible.find((name) => name.toLowerCase() === cleanStatusName(query).toLowerCase());
              if (match) pick(match);
            }
          }}
        />
        <ChevronDown className="mfg-status-chevron" aria-hidden="true" />
        {open && !disabled && (
          <div className="mfg-status-panel">
            <ul className="mfg-status-list" id={listId} role="listbox" aria-label="Status options">
              {visible.map((name) => {
                const selected = name.toLowerCase() === current.toLowerCase();
                return (
                  <li key={name} role="option" aria-selected={selected}>
                    <button
                      type="button"
                      className={`mfg-status-option${selected ? ' is-selected' : ''}`}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => pick(name)}
                    >
                      <span className="mfg-status-option-name">{name}</span>
                      {selected && <Check className="mfg-status-check" aria-hidden="true" />}
                    </button>
                  </li>
                );
              })}
              {!visible.length && (
                <li className="mfg-status-empty">No matching status. Use Add New Status below.</li>
              )}
            </ul>

            {protectedOptions.length > 0 && (
              <>
                <p className="mfg-status-group">Workflow statuses</p>
                <ul className="mfg-status-list" role="listbox" aria-label="Workflow statuses">
                  {protectedOptions.map((name) => (
                    <li key={name} role="option" aria-selected={false} aria-disabled="true">
                      <span className="mfg-status-option is-protected">
                        <Lock className="mfg-status-lock" aria-hidden="true" />
                        <span className="mfg-status-option-name">{name}</span>
                        <span className="mfg-status-option-note">Set by workflow</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {adding ? (
              <div className="mfg-status-add-form">
                <input
                  className="form-input"
                  type="text"
                  autoFocus
                  placeholder="New status name, e.g. On Hold"
                  value={draftName}
                  aria-label="New status name"
                  aria-invalid={Boolean(error)}
                  onChange={(event) => {
                    setDraftName(event.target.value);
                    setError('');
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      submitAdd();
                    }
                    if (event.key === 'Escape') {
                      event.preventDefault();
                      closeAdd();
                    }
                  }}
                />
                <div className="mfg-status-add-row">
                  <button type="button" className="mfg-status-add-save" onClick={submitAdd}>
                    Add
                  </button>
                  <button type="button" className="mfg-status-add-cancel" onClick={closeAdd}>
                    Cancel
                  </button>
                </div>
                {error && (
                  <p className="mfg-status-error" role="alert">
                    {error}
                  </p>
                )}
              </div>
            ) : (
              <button type="button" className="mfg-status-add" onClick={startAdd}>
                <Plus aria-hidden="true" />
                Add New Status
              </button>
            )}
          </div>
        )}
      </div>
      <span className="mfg-status-hint">
        {hint || (disabled
          ? `"${current}" is controlled by the review workflow and stays read-only.`
          : 'Pick an existing status or add a new one. Review, approval and release stay controlled steps.')}
      </span>
    </div>
  );
}
