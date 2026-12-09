import { useEffect } from 'react';
import { FileText, ImageOff } from 'lucide-react';
import { Modal } from '../common';
import { useDocuments } from '../../context/DocumentsContext';
import { formatFileSize } from '../../data/documentsData';

/**
 * DocumentPreview — read-only preview of one document record.
 *
 * A file chosen from the computer in this tab can be shown inline (images) or
 * in the browser's PDF viewer. Mock/library records are metadata only, so the
 * dialog says so instead of pretending the file exists.
 */
export default function DocumentPreview({ open, document, onClose }) {
  const { localFiles } = useDocuments();

  /* The preview can open on top of another dialog. Close only this preview on
     Escape so the dialog underneath stays open. */
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      onClose?.();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  if (!document) return null;

  const url = localFiles[document.id]?.url;
  const type = String(document.fileType || '').toUpperCase();
  const isImage = ['PNG', 'JPG'].includes(type);
  const isPdf = type === 'PDF';

  const facts = [
    ['Document ID', document.id],
    ['Category', document.category || '—'],
    ['File type', type || '—'],
    ['File size', formatFileSize(document.size)],
    ['Source module', document.sourceModule || '—'],
    ['Uploaded by', document.uploadedBy || '—'],
    ['Upload date', document.uploadedAt || '—'],
    ['Storage', document.storage === 'local' ? 'This browser tab (temporary)' : 'Metadata record (demo)'],
  ];

  return (
    <Modal open={open} onClose={onClose} title={document.name} subtitle={document.id} maxWidth="max-w-3xl">
      <div className="doc-preview-grid">
        <div className="doc-preview-stage">
          {url && isImage ? (
            <img className="doc-preview-image" src={url} alt={document.name} />
          ) : url && isPdf ? (
            <iframe className="doc-preview-frame" src={url} title={`${document.name} preview`} />
          ) : (
            <div className="doc-preview-empty">
              <FileText aria-hidden="true" />
              <strong>No file preview</strong>
              <span>
                {document.storage === 'local'
                  ? 'The file was chosen in this tab, but this format has no inline preview. Use the browser to open it.'
                  : 'This record describes a document. No file bytes are stored in this frontend-only build.'}
              </span>
            </div>
          )}
        </div>

        <dl className="doc-preview-facts">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value || '—'}</dd>
            </div>
          ))}
        </dl>
      </div>

      {!url && isImage && (
        <p className="doc-preview-note">
          <ImageOff aria-hidden="true" /> Image preview needs a file selected in this browser tab.
        </p>
      )}
    </Modal>
  );
}
