import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, CloudOff, Loader2, Plus, RotateCcw } from 'lucide-react';
import Button from '../common/Button';
import Modal from '../common/Modal';

function formatClock(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatWhen(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  return sameDay
    ? `Today, ${formatClock(value)}`
    : `${date.toLocaleDateString([], { day: '2-digit', month: 'short' })}, ${formatClock(value)}`;
}

function statusView({ status, savedAt, drafts }) {
  if (status === 'error') {
    return { tone: 'error', icon: AlertTriangle, text: 'Save failed — Retry' };
  }
  if (status === 'saving') {
    return { tone: 'saving', icon: Loader2, text: 'Saving...' };
  }
  if (status === 'dirty') {
    return { tone: 'dirty', icon: CloudOff, text: 'Unsaved changes' };
  }
  if (status === 'saved' && savedAt) {
    const recent = Date.now() - new Date(savedAt).getTime() < 60000;
    return {
      tone: 'saved',
      icon: CheckCircle2,
      text: recent ? 'Saved just now' : `Saved at ${formatClock(savedAt)}`,
    };
  }
  return drafts.length
    ? { tone: 'idle', icon: CheckCircle2, text: 'Saved draft available' }
    : { tone: 'idle', icon: CloudOff, text: 'No saved draft' };
}

/**
 * Compact draft bar for creation forms: status, Resume Draft and New.
 * The New action asks for confirmation and never deletes the old draft.
 */
export default function DraftStatusBar({ draft, label = 'Draft', className = '' }) {
  const { status, savedAt, drafts, error, resume, startNew, retry } = draft;
  const [selected, setSelected] = useState('');
  const [confirmNew, setConfirmNew] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!selected && drafts[0]) setSelected(drafts[0].sessionId);
    if (selected && drafts.length && !drafts.some((row) => row.sessionId === selected)) {
      setSelected(drafts[0].sessionId);
    }
  }, [drafts, selected]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(''), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const view = statusView({ status, savedAt, drafts });
  const Icon = view.icon;

  const handleResume = async () => {
    const restored = await resume(selected || undefined);
    setNotice(restored ? 'Draft restored into the form.' : '');
  };

  return (
    <div className={`draft-bar ${className}`.trim()}>
      <div className="draft-bar-status">
        <span className={`draft-status is-${view.tone}`} role="status" aria-live="polite">
          <Icon aria-hidden="true" />
          <span>{view.text}</span>
        </span>
        {status === 'error' ? (
          <button type="button" className="draft-link" onClick={retry}>
            Retry
          </button>
        ) : (
          savedAt &&
          status !== 'dirty' &&
          status !== 'saving' && <span className="draft-time">Last saved: {formatWhen(savedAt)}</span>
        )}
        {error && status === 'error' && <span className="draft-time draft-error-text">{error}</span>}
        {notice && (
          <span className="draft-notice" role="status">
            {notice}
          </span>
        )}
      </div>

      <div className="draft-bar-actions">
        {drafts.length > 1 && (
          <select
            className="draft-select"
            aria-label={`Saved ${label.toLowerCase()} drafts`}
            value={selected}
            onChange={(event) => setSelected(event.target.value)}
          >
            {drafts.map((row, index) => (
              <option key={row.sessionId} value={row.sessionId}>
                {index === 0 ? 'Latest' : `Older ${index}`} · {formatWhen(row.updatedAt)}
              </option>
            ))}
          </select>
        )}
        <button
          type="button"
          className="draft-btn"
          onClick={handleResume}
          disabled={!drafts.length || status === 'saving'}
        >
          <RotateCcw aria-hidden="true" />
          Resume Draft
        </button>
        <button type="button" className="draft-btn" onClick={() => setConfirmNew(true)}>
          <Plus aria-hidden="true" />
          New
        </button>
      </div>

      <Modal
        open={confirmNew}
        onClose={() => setConfirmNew(false)}
        title="Start a new draft?"
        subtitle="Your current draft stays saved"
        maxWidth="max-w-sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmNew(false)}>
              Cancel
            </Button>
            <Button
              icon={Plus}
              onClick={() => {
                setConfirmNew(false);
                setNotice('New draft started. The earlier draft can still be resumed.');
                startNew();
              }}
            >
              Start new draft
            </Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          This clears the form and starts a new, independent draft. Your earlier draft is not
          deleted and nothing is submitted. You can resume the earlier draft at any time.
        </p>
      </Modal>
    </div>
  );
}
