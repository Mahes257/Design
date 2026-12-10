import { useEffect, useMemo, useRef, useState } from 'react';
import { formatReportNumber } from '../../data/reportingAnalyticsData';

const PALETTE = ['#075E54', '#0F766E', '#0891B2', '#2563EB', '#7C3AED', '#D97706', '#16A34A', '#DC2626', '#64748B'];

const toNumber = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);
const defaultFormat = (value) => formatReportNumber(Math.round(toNumber(value)));

/** Tracks the operating-system "reduce motion" preference. */
export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = (event) => setReduced(event.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  return reduced;
}

/** Animates a number from its previous value to the new value. */
export function useCountUp(value, { duration = 760 } = {}) {
  const target = toNumber(value);
  const reduced = usePrefersReducedMotion();
  const [display, setDisplay] = useState(reduced ? target : 0);
  const fromRef = useRef(reduced ? target : 0);

  useEffect(() => {
    if (reduced) {
      fromRef.current = target;
      setDisplay(target);
      return undefined;
    }
    const from = fromRef.current;
    if (from === target) {
      setDisplay(target);
      return undefined;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - (1 - progress) ** 3;
      setDisplay(from + (target - from) * eased);
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        fromRef.current = target;
      }
    };
    frame = requestAnimationFrame(tick);
    // Safety net: if animation frames are throttled (hidden tab), settle on the real value.
    const settle = window.setTimeout(() => {
      fromRef.current = target;
      setDisplay(target);
    }, duration + 80);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(settle);
    };
  }, [target, duration, reduced]);

  return display;
}

/** True after the first paint, so entrance transitions run once per mount. */
function useEntered() {
  const reduced = usePrefersReducedMotion();
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if (reduced) {
      setEntered(true);
      return undefined;
    }
    const frame = requestAnimationFrame(() => setEntered(true));
    // Fallback for throttled frames (hidden tab): still reveal the chart.
    const timer = window.setTimeout(() => setEntered(true), 80);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [reduced]);

  return reduced ? true : entered;
}

function EmptyChart({ message }) {
  return (
    <div className="rdash-empty">
      <span aria-hidden="true">—</span>
      <p>{message}</p>
    </div>
  );
}

function ChartTip({ tip, formatValue }) {
  if (!tip) return null;
  return (
    <div className="rdash-tip" style={{ left: `${tip.x}%`, top: `${tip.y}%` }} role="status">
      <span className="rdash-tip-head">
        <i style={{ background: tip.color }} aria-hidden="true" />
        {tip.label}
      </span>
      {tip.rows.map((row) => (
        <span className="rdash-tip-row" key={row.label}>
          <em>{row.label}</em>
          <b>{formatValue(row.value)}</b>
        </span>
      ))}
      {tip.note ? <span className="rdash-tip-note">{tip.note}</span> : null}
    </div>
  );
}

/** Donut with a circular reveal, hover highlight, tooltips and a linked legend. */
export function AnimatedDonut({
  data = [],
  centerLabel = 'Total',
  formatValue = defaultFormat,
  onSelect,
  ariaLabel,
  size = 188,
  thickness = 22,
  emptyMessage = 'No records match the current filters.',
}) {
  const rows = useMemo(() => data.filter((item) => toNumber(item.value) > 0), [data]);
  const total = rows.reduce((sum, item) => sum + toNumber(item.value), 0);
  const entered = useEntered();
  const animatedTotal = useCountUp(total);
  const [activeKey, setActiveKey] = useState(null);

  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  const gap = rows.length > 1 ? 2.5 : 0;

  const segments = useMemo(() => {
    let cursor = 0;
    return rows.map((item, index) => {
      const share = toNumber(item.value) / (total || 1);
      const segment = {
        ...item,
        index,
        share,
        start: cursor,
        color: item.color || PALETTE[index % PALETTE.length],
      };
      cursor += share;
      return segment;
    });
  }, [rows, total]);

  if (!rows.length) return <EmptyChart message={emptyMessage} />;

  const active = segments.find((segment) => segment.key === activeKey) || null;
  const tip = active
    ? {
        label: active.label,
        color: active.color,
        rows: [{ label: 'Records', value: active.value }],
        note: `${Math.round(active.share * 100)}% of ${Math.round(total)} total`,
        x: 50 + Math.cos((((active.start + active.share / 2) * 360 - 90) * Math.PI) / 180) * 33,
        y: 50 + Math.sin((((active.start + active.share / 2) * 360 - 90) * Math.PI) / 180) * 33,
      }
    : null;

  return (
    <div className="rdash-donut">
      <div className="rdash-donut-plot">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={ariaLabel || 'Distribution chart'}
        >
          <circle cx={center} cy={center} r={radius} fill="none" stroke="var(--dash-track)" strokeWidth={thickness} />
          <g transform={`rotate(-90 ${center} ${center})`}>
            {segments.map((segment) => {
              const length = segment.share * circumference;
              const dim = activeKey && activeKey !== segment.key;
              return (
                <circle
                  key={segment.key}
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke={segment.color}
                  strokeLinecap="butt"
                  strokeWidth={activeKey === segment.key ? thickness + 7 : thickness}
                  strokeDasharray={`${entered ? Math.max(length - gap, 0.6) : 0} ${circumference}`}
                  strokeDashoffset={-segment.start * circumference}
                  opacity={dim ? 0.38 : 1}
                  className={`rdash-donut-seg${onSelect ? ' is-clickable' : ''}`}
                  style={{ transitionDelay: entered ? `${segment.index * 55}ms` : '0ms' }}
                  tabIndex={onSelect ? 0 : undefined}
                  role={onSelect ? 'button' : undefined}
                  aria-label={
                    onSelect
                      ? `${segment.label}: ${formatValue(segment.value)}, ${Math.round(segment.share * 100)}%. Open filtered report.`
                      : `${segment.label}: ${formatValue(segment.value)}`
                  }
                  onMouseEnter={() => setActiveKey(segment.key)}
                  onMouseLeave={() => setActiveKey(null)}
                  onFocus={() => setActiveKey(segment.key)}
                  onBlur={() => setActiveKey(null)}
                  onClick={onSelect ? () => onSelect(segment) : undefined}
                  onKeyDown={
                    onSelect
                      ? (event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            onSelect(segment);
                          }
                        }
                      : undefined
                  }
                />
              );
            })}
          </g>
          <text className="rdash-donut-value" x={center} y={center - 1} textAnchor="middle">
            {formatValue(animatedTotal)}
          </text>
          <text className="rdash-donut-label" x={center} y={center + 15} textAnchor="middle">
            {active ? active.label : centerLabel}
          </text>
        </svg>
        <ChartTip tip={tip} formatValue={formatValue} />
      </div>

      <ul className="rdash-legend">
        {data.map((item, index) => {
          const share = total ? toNumber(item.value) / total : 0;
          const clickable = typeof onSelect === 'function';
          return (
            <li
              key={item.key}
              className={activeKey === item.key ? 'is-active' : undefined}
              onMouseEnter={() => setActiveKey(item.key)}
              onMouseLeave={() => setActiveKey(null)}
              onClick={clickable ? () => onSelect(item) : undefined}
              tabIndex={clickable ? 0 : undefined}
              role={clickable ? 'button' : undefined}
              onKeyDown={
                clickable
                  ? (event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        onSelect(item);
                      }
                    }
                  : undefined
              }
            >
              <i style={{ background: item.color || PALETTE[index % PALETTE.length] }} aria-hidden="true" />
              <span className="rdash-legend-label" title={item.label}>{item.label}</span>
              <b>{formatValue(item.value)}</b>
              <em>{Math.round(share * 100)}%</em>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Vertical bars with growth animation, gridlines, axis labels and hover tooltips. */
export function AnimatedBars({
  data = [],
  formatValue = defaultFormat,
  ariaLabel,
  onSelect,
  height = 176,
  axisWidth = 38,
  emptyMessage = 'No records match the current filters.',
}) {
  const rows = useMemo(() => data.filter((item) => toNumber(item.value) >= 0), [data]);
  const max = Math.max(...rows.map((item) => toNumber(item.value)), 1);
  const entered = useEntered();
  const [activeKey, setActiveKey] = useState(null);

  if (!rows.length) return <EmptyChart message={emptyMessage} />;

  const ticks = [1, 0.75, 0.5, 0.25, 0];
  const columns = `repeat(${rows.length}, minmax(0, 1fr))`;

  return (
    <div className="rdash-bars" role="img" aria-label={ariaLabel || 'Bar chart'}>
      <div className="rdash-bars-plot" style={{ height, paddingLeft: axisWidth }}>
        {ticks.map((tick) => (
          <div className="rdash-bars-grid" style={{ bottom: `${tick * 100}%`, left: axisWidth }} key={tick}>
            <span style={{ left: -axisWidth, width: axisWidth - 6 }}>{formatValue(max * tick)}</span>
          </div>
        ))}
        <div className="rdash-bars-cols" style={{ gridTemplateColumns: columns, left: axisWidth }}>
          {rows.map((item, index) => {
            const share = Math.max((toNumber(item.value) / max) * 100, 1.5);
            const color = item.color || PALETTE[index % PALETTE.length];
            const clickable = typeof onSelect === 'function';
            return (
              <div className="rdash-bar-col" key={item.key}>
                <button
                  type="button"
                  className={`rdash-bar${onSelect ? ' is-clickable' : ''}`}
                  style={{
                    height: entered ? `${share}%` : '0%',
                    background: `linear-gradient(180deg, ${color} 0%, ${color}cc 100%)`,
                    transitionDelay: entered ? `${index * 45}ms` : '0ms',
                  }}
                  aria-label={`${item.label}: ${formatValue(item.value)}`}
                  onMouseEnter={() => setActiveKey(item.key)}
                  onMouseLeave={() => setActiveKey(null)}
                  onFocus={() => setActiveKey(item.key)}
                  onBlur={() => setActiveKey(null)}
                  onClick={clickable ? () => onSelect(item) : undefined}
                />
                {activeKey === item.key ? (
                  <span className="rdash-bar-tip" style={{ bottom: `calc(${share}% + 8px)` }}>
                    <i style={{ background: color }} aria-hidden="true" />
                    <em>{item.label}</em>
                    <b>{formatValue(item.value)}</b>
                    <small>{Math.round((toNumber(item.value) / (rows.reduce((sum, row) => sum + toNumber(row.value), 0) || 1)) * 100)}% of total</small>
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
      <div className="rdash-bars-axis" style={{ gridTemplateColumns: columns, marginLeft: axisWidth }}>
        {rows.map((item) => (
          <span key={item.key} title={item.label}>{item.label}</span>
        ))}
      </div>
    </div>
  );
}

/** Horizontal bars with animated growth, labels that stay readable and hover tooltips. */
export function AnimatedHBars({
  data = [],
  formatValue = defaultFormat,
  ariaLabel,
  onSelect,
  emptyMessage = 'No records match the current filters.',
}) {
  const rows = useMemo(() => data.filter((item) => toNumber(item.value) >= 0), [data]);
  const entered = useEntered();
  const [activeKey, setActiveKey] = useState(null);
  const max = Math.max(...rows.map((item) => toNumber(item.value)), 1);
  const total = rows.reduce((sum, item) => sum + toNumber(item.value), 0);

  if (!rows.length) return <EmptyChart message={emptyMessage} />;

  return (
    <div className="rdash-hbars" role="img" aria-label={ariaLabel || 'Bar chart'}>
      {rows.map((item, index) => {
        const color = item.color || PALETTE[index % PALETTE.length];
        const value = toNumber(item.value);
        const clickable = typeof onSelect === 'function';
        return (
          <div className="rdash-hbar-row" key={item.key}>
            <span className="rdash-hbar-label" title={item.label}>{item.label}</span>
            <span className="rdash-hbar-track">
              <span
                className={`rdash-hbar-fill${clickable ? ' is-clickable' : ''}`}
                style={{
                  width: entered ? `${Math.max((value / max) * 100, 2)}%` : '0%',
                  background: `linear-gradient(90deg, ${color}b3, ${color})`,
                  transitionDelay: entered ? `${index * 40}ms` : '0ms',
                }}
                onMouseEnter={() => setActiveKey(item.key)}
                onMouseLeave={() => setActiveKey(null)}
                onClick={clickable ? () => onSelect(item) : undefined}
                role={clickable ? 'button' : undefined}
                tabIndex={clickable ? 0 : undefined}
                onKeyDown={
                  clickable
                    ? (event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          onSelect(item);
                        }
                      }
                    : undefined
                }
                aria-label={`${item.label}: ${formatValue(value)}`}
              />
              {activeKey === item.key ? (
                <span className="rdash-bar-tip rdash-hbar-tip">
                  <i style={{ background: color }} aria-hidden="true" />
                  <em>{item.label}</em>
                  <b>{formatValue(value)}</b>
                  <small>{Math.round((value / (total || 1)) * 100)}% of total</small>
                </span>
              ) : null}
            </span>
            <b className="rdash-hbar-value">{formatValue(value)}</b>
          </div>
        );
      })}
    </div>
  );
}

/** Horizontal stacked bars with an animated build-up and per-segment tooltips. */
export function AnimatedStackedBars({
  rows = [],
  series = [],
  formatValue = defaultFormat,
  ariaLabel,
}) {
  const entered = useEntered();
  const [tip, setTip] = useState(null);
  const totals = rows.map((row) => row.values.reduce((sum, value) => sum + toNumber(value), 0));
  const max = Math.max(...totals, 1);

  if (!rows.length) return <EmptyChart message="No monthly activity in this scope." />;

  return (
    <div className="rdash-stacked" role="img" aria-label={ariaLabel || 'Stacked bar chart'}>
      <div className="rdash-stacked-legend">
        {series.map((item) => (
          <span key={item.key}>
            <i style={{ background: item.color }} aria-hidden="true" />
            {item.label}
          </span>
        ))}
      </div>
      <div className="rdash-stacked-rows">
        {rows.map((row, rowIndex) => {
          const total = totals[rowIndex];
          return (
            <div className="rdash-stacked-row" key={row.key}>
              <div className="rdash-stacked-label">
                <strong title={row.label}>{row.label}</strong>
                {row.meta ? <small>{row.meta}</small> : null}
              </div>
              <div className="rdash-stacked-track">
                {row.values.map((value, index) => {
                  const numeric = toNumber(value);
                  if (!numeric) return null;
                  const item = series[index] || { label: `Series ${index + 1}`, color: PALETTE[index % PALETTE.length] };
                  const width = (numeric / max) * 100;
                  return (
                    <span
                      key={`${row.key}-${item.label}`}
                      className="rdash-stacked-seg"
                      style={{
                        width: entered ? `${width}%` : '0%',
                        background: item.color,
                        transitionDelay: entered ? `${rowIndex * 35 + index * 45}ms` : '0ms',
                      }}
                      onMouseEnter={(event) => {
                        const box = event.currentTarget.parentElement.getBoundingClientRect();
                        const rect = event.currentTarget.getBoundingClientRect();
                        setTip({
                          x: ((rect.left + rect.width / 2 - box.left) / box.width) * 100,
                          y: 0,
                          label: row.label,
                          color: item.color,
                          rows: [{ label: item.label, value: numeric }],
                          note: `${Math.round((numeric / (total || 1)) * 100)}% of this month`,
                        });
                      }}
                      onMouseLeave={() => setTip(null)}
                    />
                  );
                })}
                <ChartTip tip={tip} formatValue={formatValue} />
              </div>
              <span className="rdash-stacked-value">{formatValue(total)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function smoothPath(points) {
  if (!points.length) return '';
  if (points.length === 1) return `M${points[0].x} ${points[0].y}`;
  let path = `M${points[0].x} ${points[0].y}`;
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    const control = (previous.x + current.x) / 2;
    path += ` C${control} ${previous.y}, ${control} ${current.y}, ${current.x} ${current.y}`;
  }
  return path;
}

/** Multi-series line and area chart with a drawing animation and hover readout. */
export function AnimatedLineChart({
  rows = [],
  series = [],
  formatValue = defaultFormat,
  ariaLabel,
  height = 244,
}) {
  const width = 680;
  const pad = { top: 18, right: 18, bottom: 34, left: 44 };
  const entered = useEntered();
  const [hoverIndex, setHoverIndex] = useState(null);
  const wrapRef = useRef(null);

  const max = Math.max(
    ...rows.flatMap((row) => row.values.map(toNumber)),
    1,
  );
  const plotWidth = width - pad.left - pad.right;
  const plotHeight = height - pad.top - pad.bottom;
  const step = rows.length > 1 ? plotWidth / (rows.length - 1) : 0;
  const x = (index) => pad.left + (rows.length > 1 ? index * step : plotWidth / 2);
  const y = (value) => pad.top + (1 - toNumber(value) / max) * plotHeight;

  if (!rows.length) return <EmptyChart message="No dated activity in this scope." />;

  const labelStep = Math.max(Math.ceil(rows.length / 9), 1);
  const ticks = [1, 0.75, 0.5, 0.25, 0];
  const activeRow = hoverIndex == null ? null : rows[hoverIndex];

  const handleMove = (event) => {
    const box = wrapRef.current?.getBoundingClientRect();
    if (!box || !rows.length) return;
    const relative = ((event.clientX - box.left) / box.width) * width;
    const index = Math.round((relative - pad.left) / (step || plotWidth));
    setHoverIndex(Math.min(Math.max(index, 0), rows.length - 1));
  };

  return (
    <div className="rdash-line" ref={wrapRef}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        role="img"
        aria-label={ariaLabel || 'Monthly activity trend'}
        onMouseMove={handleMove}
        onMouseLeave={() => setHoverIndex(null)}
      >
        <defs>
          {series.map((item) => (
            <linearGradient id={`rdash-fill-${item.key}`} key={item.key} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={item.color} stopOpacity="0.26" />
              <stop offset="100%" stopColor={item.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>

        {ticks.map((tick) => (
          <g key={tick}>
            <line
              className="rdash-grid-line"
              x1={pad.left}
              x2={width - pad.right}
              y1={y(max * tick)}
              y2={y(max * tick)}
            />
            <text className="rdash-axis-text" x={pad.left - 10} y={y(max * tick) + 3} textAnchor="end">
              {formatValue(max * tick)}
            </text>
          </g>
        ))}

        {series.map((item, seriesIndex) => {
          const points = rows.map((row, index) => ({ x: x(index), y: y(row.values[seriesIndex]) }));
          const line = smoothPath(points);
          const area = `${line} L${x(rows.length - 1)} ${y(0)} L${x(0)} ${y(0)} Z`;
          return (
            <g key={item.key}>
              <path
                d={area}
                fill={`url(#rdash-fill-${item.key})`}
                className="rdash-line-area"
                style={{ opacity: entered ? 1 : 0, transitionDelay: `${seriesIndex * 90}ms` }}
              />
              <path
                d={line}
                fill="none"
                stroke={item.color}
                strokeWidth={seriesIndex === 0 ? 2.6 : 2.1}
                strokeLinecap="round"
                pathLength="1"
                className="rdash-line-path"
                style={{
                  strokeDasharray: 1,
                  strokeDashoffset: entered ? 0 : 1,
                  transitionDelay: `${seriesIndex * 110}ms`,
                }}
              />
            </g>
          );
        })}

        {activeRow ? (
          <line
            className="rdash-hover-guide"
            x1={x(hoverIndex)}
            x2={x(hoverIndex)}
            y1={pad.top}
            y2={height - pad.bottom}
          />
        ) : null}

        {rows.map((row, index) => (
          <g key={row.key}>
            {series.map((item, seriesIndex) => (
              <circle
                key={item.key}
                cx={x(index)}
                cy={y(row.values[seriesIndex])}
                r={hoverIndex === index ? 4.6 : 3}
                fill="#ffffff"
                stroke={item.color}
                strokeWidth={hoverIndex === index ? 2.6 : 1.8}
                className="rdash-line-dot"
              />
            ))}
            {index % labelStep === 0 ? (
              <text className="rdash-axis-text" x={x(index)} y={height - 10} textAnchor="middle">
                {row.label}
              </text>
            ) : null}
          </g>
        ))}
      </svg>

      {activeRow ? (
        <div
          className="rdash-tip is-static"
          style={{ left: `${(x(hoverIndex) / width) * 100}%`, top: '6%' }}
          role="status"
        >
          <span className="rdash-tip-head">{activeRow.label}</span>
          {series.map((item, seriesIndex) => (
            <span className="rdash-tip-row" key={item.key}>
              <i style={{ background: item.color }} aria-hidden="true" />
              <em>{item.label}</em>
              <b>{formatValue(activeRow.values[seriesIndex])}</b>
            </span>
          ))}
          {activeRow.meta ? <span className="rdash-tip-note">{activeRow.meta}</span> : null}
        </div>
      ) : null}

      <ul className="rdash-legend rdash-legend-inline">
        {series.map((item) => (
          <li key={item.key}>
            <i style={{ background: item.color }} aria-hidden="true" />
            <span className="rdash-legend-label">{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
