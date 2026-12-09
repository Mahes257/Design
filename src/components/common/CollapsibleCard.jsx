import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

/**
 * CollapsibleCard — a card whose body can be collapsed from its header.
 *
 * defaultOpen is false, so registers and secondary tables start compact.
 * The body stays mounted and is only hidden, so table data, filters and
 * column settings survive a collapse/expand cycle.
 */
export default function CollapsibleCard({
  title,
  meta,
  count,
  actions,
  defaultOpen = false,
  className = '',
  bodyClassName = '',
  children,
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className={`collapsible-card${open ? '' : ' is-collapsed'} ${className}`.trim()}>
      <div className="collapsible-card-head">
        <button
          type="button"
          className="collapsible-card-title"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          <strong>{title}</strong>
          {meta ? <span className="collapsible-card-meta">{meta}</span> : null}
          {count != null ? <span className="collapsible-card-count">{count}</span> : null}
        </button>
        <div className="collapsible-card-side">
          {actions ? <div className="collapsible-card-actions">{actions}</div> : null}
          <button
            type="button"
            className="collapsible-card-toggle"
            aria-expanded={open}
            aria-label={`${open ? 'Collapse' : 'Expand'} ${title}`}
            onClick={() => setOpen((value) => !value)}
          >
            <ChevronDown aria-hidden="true" />
          </button>
        </div>
      </div>
      <div
        className={`collapsible-card-body ${bodyClassName}`.trim()}
        hidden={!open}
      >
        {children}
      </div>
    </section>
  );
}
