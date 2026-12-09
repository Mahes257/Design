import { useEffect, useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';

/**
 * CollapsibleFormSection — the shared accordion card used by every creation form.
 *
 * Used uncontrolled (default) the section keeps its own open state and starts
 * collapsed. Used controlled (`open` + `onToggle`) the page keeps the state.
 * The body stays mounted while collapsed, so field values, drafts and
 * validation state are never lost and the height transition stays smooth.
 */
export default function CollapsibleFormSection({
  icon: Icon,
  title,
  description,
  badge,
  id,
  open: controlledOpen,
  onToggle,
  defaultOpen = false,
  className = '',
  children,
}) {
  const autoId = useId();
  const bodyId = `form-section-${id || autoId}`;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? Boolean(controlledOpen) : uncontrolledOpen;

  const toggle = () => {
    if (isControlled) {
      onToggle?.();
      return;
    }
    setUncontrolledOpen((previous) => !previous);
  };

  return (
    <section
      className={`form-section-card${open ? ' is-open' : ''}${className ? ` ${className}` : ''}`}
      data-section={id || undefined}
    >
      <button
        type="button"
        className="form-section-head"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={toggle}
      >
        {Icon && (
          <span className="form-section-icon" aria-hidden="true">
            <Icon />
          </span>
        )}
        <span className="form-section-text">
          <strong>{title}</strong>
          {description && <span>{description}</span>}
        </span>
        {badge != null && badge !== '' && <span className="mech-aside-count">{badge}</span>}
        <ChevronDown className="form-section-chevron" aria-hidden="true" />
      </button>
      <div className="form-section-collapse" id={bodyId} inert={!open}>
        <div className="form-section-body">{children}</div>
      </div>
    </section>
  );
}

/**
 * Opens the card that holds the first invalid control, then focuses it.
 * The collapsed body is still in the DOM, so the field can be found before the
 * card opens. Two frames let React commit the error state and the open card.
 */
export function revealField(marker) {
  if (!marker) return;
  const card = marker.closest?.('.form-section-card');
  const head = card?.querySelector('.form-section-head');
  if (head && head.getAttribute('aria-expanded') === 'false') head.click();
  const control = marker.matches?.('input, select, textarea')
    ? marker
    : marker.closest('.form-field')?.querySelector('input, select, textarea, button');
  window.requestAnimationFrame(() => {
    control?.focus({ preventScroll: true });
    (control || card)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
}

export function revealInvalidField() {
  const marker =
    document.querySelector('form [aria-invalid="true"]') ||
    document.querySelector('[aria-invalid="true"]') ||
    document.querySelector('form .form-input.is-invalid, form .form-select.is-invalid, form .form-textarea.is-invalid') ||
    document.querySelector('form .is-invalid') ||
    document.querySelector('form .form-error');
  if (!marker) return;
  revealField(marker);
}

/** Error-state watcher: every form calls this once to reveal invalid fields. */
export function useRevealInvalidField(errors) {
  useEffect(() => {
    if (!errors) return undefined;
    const empty = Array.isArray(errors)
      ? errors.length === 0
      : typeof errors === 'object'
        ? Object.keys(errors).length === 0
        : !errors;
    if (empty) return undefined;
    const timer = window.setTimeout(revealInvalidField, 80);
    return () => window.clearTimeout(timer);
  }, [errors]);
}
