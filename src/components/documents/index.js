/**
 * Reusable Documents components for future module integration.
 *
 * A module form can mount DocumentPicker to browse and select existing
 * frontend document records, and DocumentPreview to show one record. Both read
 * the DocumentsContext (frontend state only, no API).
 */
export { default as DocumentPicker } from './DocumentPicker';
export { default as DocumentPreview } from './DocumentPreview';
export { default as DocumentUploadDialog } from './DocumentUploadDialog';
