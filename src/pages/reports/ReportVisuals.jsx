import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { formatReportMonth, formatReportNumber } from '../../data/reportingAnalyticsData';
import { ReportTable } from './ReportUi';
import { useCountUp } from './DashboardCharts';

/** KPI tile in the same visual language as the analytics dashboard. */
function ReportKpi({ item }) {
  const Icon = item.icon;
  const display = useCountUp(item.value);
  const format = item.format || formatReportNumber;
  const clickable = typeof item.onClick === 'function';
  const Element = clickable ? 'button' : 'div';

  return (
    <Element
      type={clickable ? 'button' : undefined}
      className={`rdash-kpi rdash-kpi-${item.tone || 'teal'}${clickable ? ' is-action' : ''}`}
      onClick={clickable ? item.onClick : undefined}
    >
      <span className="rdash-kpi-icon" aria-hidden="true">
        {Icon ? <Icon /> : <span className="rrep-kpi-dot" />}
      </span>
      <span className="rdash-kpi-copy">
        <span className="rdash-kpi-label" title={item.label}>{item.label}</span>
        <span className="rdash-kpi-value">{format(Math.round(display))}</span>
        <span className="rdash-kpi-sub" title={item.sub}>{item.sub}</span>
      </span>
    </Element>
  );
}

export function ReportKpiGrid({ items }) {
  return (
    <div className="rdash-kpi-grid">
      {items.map((item) => (
        <ReportKpi key={item.key || item.label} item={item} />
      ))}
    </div>
  );
}

export function ReportSectionHead({ title, note }) {
  return (
    <div className="rdash-section-head">
      <h2>{title}</h2>
      {note ? <p>{note}</p> : null}
    </div>
  );
}

/**
 * Drill-down state for a report page. `accessors` maps a field name to a
 * function that returns the value used by the charts for that field.
 */
export function useReportDrill(rows, accessors) {
  const [drill, setDrill] = useState(null);

  const drillRows = useMemo(() => {
    if (!drill) return rows;
    const read = accessors[drill.field];
    if (!read) return rows;
    return rows.filter((row) => {
      const value = read(row);
      if (Array.isArray(value)) return value.map(String).includes(drill.value);
      return String(value ?? '') === drill.value;
    });
  }, [rows, drill, accessors]);

  const open = (field, value, label) => {
    if (value == null || value === '') return;
    setDrill({ field, value: String(value), label: label || String(value) });
  };
  const clear = () => setDrill(null);

  return { drill, drillRows, open, clear };
}

/** Month buckets from a real date field; months without records are not padded. */
export function monthlyBuckets(rows, dateKey) {
  const counts = new Map();
  rows.forEach((row) => {
    const raw = typeof dateKey === 'function' ? dateKey(row) : row?.[dateKey];
    const month = raw ? String(raw).slice(0, 7) : '';
    if (!/^\d{4}-\d{2}$/.test(month)) return;
    counts.set(month, (counts.get(month) || 0) + 1);
  });
  return [...counts.entries()]
    .sort((left, right) => left[0].localeCompare(right[0]))
    .map(([month, value]) => ({ key: month, label: formatReportMonth(month), value, raw: month }));
}

/** Groups a numeric field by a label field, keeping only recorded numbers. */
export function sumBy(rows, labelKey, valueKey) {
  const totals = new Map();
  rows.forEach((row) => {
    const label = typeof labelKey === 'function' ? labelKey(row) : row?.[labelKey];
    const value = Number(typeof valueKey === 'function' ? valueKey(row) : row?.[valueKey]);
    if (!label || !Number.isFinite(value) || value === 0) return;
    totals.set(label, (totals.get(label) || 0) + value);
  });
  return [...totals.entries()]
    .sort((left, right) => right[1] - left[1])
    .map(([label, value]) => ({ key: label, label, value }));
}

/**
 * Collapsed record detail for a report page. Opens by itself when a chart
 * segment or KPI narrows the records.
 */
export function ReportDrill({
  title,
  subtitle,
  columns,
  rows,
  filename,
  ariaLabel,
  getRowId,
  filterLabel,
  onClearFilter,
  emptyMessage,
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (filterLabel) setOpen(true);
  }, [filterLabel]);

  return (
    <div className="rrep-drill">
      <div className="rrep-drill-bar">
        <div className="rrep-drill-copy">
          <strong>{open ? 'Record detail' : 'Supporting records'}</strong>
          <span>
            {rows.length.toLocaleString('en-IN')} record{rows.length === 1 ? '' : 's'}
            {filterLabel ? ` · narrowed to “${filterLabel}”` : ' · current filters'}
          </span>
        </div>
        <div className="rrep-drill-actions">
          {filterLabel ? (
            <button type="button" className="rrep-chip" onClick={onClearFilter}>
              <X aria-hidden="true" />
              {filterLabel}
            </button>
          ) : null}
          <button type="button" className="rrep-toggle" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
            {open ? 'Hide records' : 'View records'}
            {open ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
          </button>
        </div>
      </div>
      {open ? (
        <ReportTable
          title={title}
          subtitle={subtitle}
          columns={columns}
          rows={rows}
          filename={filename}
          ariaLabel={ariaLabel || title}
          getRowId={getRowId}
          emptyMessage={emptyMessage}
        />
      ) : null}
    </div>
  );
}
