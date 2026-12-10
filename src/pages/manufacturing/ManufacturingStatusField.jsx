import EditableStatusField from '../../components/common/EditableStatusField';
import { cleanStatusName } from '../../services/statusOptionStore';

/**
 * Statuses that only the review workflow may set. A custom status can never
 * replace one of these, so the approval and release path stays controlled.
 */
export const PROTECTED_STATUSES = ['Under Review', 'Approved', 'Released', 'Superseded'];

export { cleanStatusName };

/**
 * Manufacturing Definition status field. Uses the shared editable status
 * control; custom options come from the Manufacturing store.
 */
export default function ManufacturingStatusField({
  id = 'mfg-status',
  label = 'Status',
  value = 'Draft',
  options = [],
  onChange,
  onAdd,
  disabled = false,
}) {
  const current = cleanStatusName(value) || 'Draft';
  return (
    <EditableStatusField
      id={id}
      label={label}
      value={value}
      options={options}
      protectedStatuses={PROTECTED_STATUSES}
      onChange={onChange}
      onAdd={onAdd}
      disabled={disabled}
      hint={
        PROTECTED_STATUSES.includes(current)
          ? `"${current}" is set by the review workflow. Choosing another status returns the record to a working state.`
          : 'Pick an existing status or add a new one. Submit for Review and Release stay controlled steps.'
      }
    />
  );
}
