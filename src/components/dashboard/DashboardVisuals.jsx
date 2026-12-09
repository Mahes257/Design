/**
 * Dashboard-only animated visualisations.
 *
 * The app has no chart library; the existing dashboard/report charts are
 * hand-rolled SVG (see ./Charts.jsx). These components extend that approach
 * for the Mechanical Design Dashboard with entrance animations, tooltips and
 * legend/filter interaction, without adding a dependency.
 *
 * All animations are CSS/`requestAnimationFrame` based, avoid layout shifts and
 * are disabled when the user asks for reduced motion.
 */
import { useEffect, useRef, useState } from 'react';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function prefersReducedMotion() {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(REDUCED_MOTION_QUERY).matches
    : false;
}

/** Counts a numeric KPI up from zero, honouring reduced-motion. */
export function useCountUp(target, duration = 900) {
  const numeric = Number(target) || 0;
  const [value, setValue] = useState(() => (prefersReducedMotion() ? numeric : 0));
  const shownRef = useRef(prefersReducedMotion() ? numeric : 0);

  useEffect(() => {
    const from = shownRef.current;
    shownRef.current = numeric;

    if (prefersReducedMotion() || from === numeric) {
      setValue(numeric);
      return undefined;
    }

    let frame = 0;
    const startedAt = performance.now();
    const tick = (now) => {
      const progress = Math.min((now - startedAt) / duration, 1);
      const eased = 1 - (1 - progress) ** 3;
      setValue(from + (numeric - from) * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    // Frames pause in background tabs; settle on the target regardless.
    const settle = setTimeout(() => setValue(numeric), duration + 120);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(settle);
    };
  }, [numeric, duration]);

  return Math.round(value);
}

/** KPI tile with an animated count-up value. */
export function DashboardKpi({
  icon: Icon,
  label,
  value,
  sub,
  tone = 'teal',
  suffix = '',
  onClick,
}) {
  const shown = useCountUp(value);
  const interactive = typeof onClick === 'function';

  return (
    <div
      className={`dash-kpi tone-${tone}${interactive ? ' is-clickable' : ''}`}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        interactive
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      <span className="dash-kpi-icon" aria-hidden="true">
        <Icon />
      </span>
      <div className="dash-kpi-body">
        <div className="dash-kpi-value">{`${shown}${suffix}`}</div>
        <div className="dash-kpi-label" title={label}>
          {label}
        </div>
        {sub && (
          <div className="dash-kpi-sub" title={sub}>
            {sub}
          </div>
        )}
      </div>
    </div>
  );
}

/** Animated donut with centre total, legend counts/percentages and selection. */
export function StatusDonut({
  data = [],
  centerValue,
  centerLabel = 'Total',
  selectedKey,
  onSelect,
  ariaLabel,
}) {
  const [hoveredKey, setHoveredKey] = useState('');
  const [entered, setEntered] = useState(false);
  const size = 184;
  const thickness = 24;
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const safeTotal = total || 1;

  useEffect(() => {
    const timer = setTimeout(() => setEntered(true), 900);
    return () => clearTimeout(timer);
  }, []);

  let cursor = 0;
  const segments = data
    .filter((item) => item.value > 0)
    .map((item) => {
      const length = (item.value / safeTotal) * circumference;
      const segment = {
        ...item,
        length,
        rotation: (cursor / circumference) * 360 - 90,
      };
      cursor += length;
      return segment;
    });

  const active = segments.find((segment) => segment.key === hoveredKey) ||
    segments.find((segment) => segment.key === selectedKey);

  return (
    <div className="dash-donut-wrap">
      <svg
        className="dash-donut"
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={ariaLabel || 'Distribution chart'}
      >
        <circle
          className="dash-donut-track"
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          strokeWidth={thickness}
        />
        {/* Full arc lengths: the segments together cover the whole ring. */}
        {segments.map((segment, index) => (
          <circle
            key={segment.key}
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={segment.color}
            strokeWidth={selectedKey && selectedKey !== segment.key ? thickness - 7 : thickness}
            transform={`rotate(${segment.rotation} ${center} ${center})`}
            className={[
              'dash-donut-seg',
              !entered ? 'is-entering' : '',
              onSelect ? 'is-clickable' : '',
              selectedKey === segment.key ? 'is-selected' : '',
              selectedKey && selectedKey !== segment.key ? 'is-dimmed' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            style={{
              '--dash-seg-length': `${segment.length}px`,
              '--dash-circumference': `${circumference}px`,
              strokeDasharray: `${segment.length} ${circumference}`,
              animationDelay: `${index * 80}ms`,
            }}
            onMouseEnter={() => setHoveredKey(segment.key)}
            onMouseLeave={() => setHoveredKey('')}
            onClick={onSelect ? () => onSelect(segment) : undefined}
            role={onSelect ? 'button' : undefined}
            tabIndex={onSelect ? 0 : undefined}
            aria-pressed={onSelect ? selectedKey === segment.key : undefined}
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
          >
            <title>{`${segment.label}: ${segment.value}`}</title>
          </circle>
        ))}
        <text className="dash-donut-center-value" x={center} y={center - 3} textAnchor="middle">
          {active ? active.value : centerValue ?? total}
        </text>
        <text className="dash-donut-center-label" x={center} y={center + 14} textAnchor="middle">
          {active ? active.label : centerLabel}
        </text>
      </svg>

      <ul className="dash-donut-legend">
        {data.map((item) => {
          const percent = Math.round((item.value / safeTotal) * 100);
          const isSelected = selectedKey === item.key;
          return (
            <li key={item.key}>
              <button
                type="button"
                className={`dash-legend-btn${isSelected ? ' is-selected' : ''}`}
                onClick={onSelect ? () => onSelect(item) : undefined}
                disabled={!onSelect}
                aria-pressed={onSelect ? isSelected : undefined}
              >
                <span className="dash-legend-dot" style={{ background: item.color }} aria-hidden="true" />
                <span className="dash-legend-label" title={item.label}>
                  {item.label}
                </span>
                <span className="dash-legend-value">
                  {item.value}
                  <span className="dash-legend-pct">{percent}%</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function smoothPath(points) {
  if (points.length === 0) return '';
  if (points.length === 1) return `M${points[0][0]} ${points[0][1]}`;
  let path = `M${points[0][0]} ${points[0][1]}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[index - 1] || points[index];
    const current = points[index];
    const next = points[index + 1];
    const after = points[index + 2] || next;
    const control1x = current[0] + (next[0] - previous[0]) / 6;
    const control1y = current[1] + (next[1] - previous[1]) / 6;
    const control2x = next[0] - (after[0] - current[0]) / 6;
    const control2y = next[1] - (after[1] - current[1]) / 6;
    path += ` C${control1x} ${control1y}, ${control2x} ${control2y}, ${next[0]} ${next[1]}`;
  }
  return path;
}

/** Monthly trend line with legend toggles, drawn curves and hover tooltips. */
export function TrendLineChart({ data = [], series = [], ariaLabel, valueSuffix = '' }) {
  const [hiddenSeries, setHiddenSeries] = useState([]);

  const visibleSeries = series.filter((item) => !hiddenSeries.includes(item.key));
  const width = 560;
  const height = 226;
  const pad = { top: 18, right: 18, bottom: 30, left: 34 };
  const plotWidth = width - pad.left - pad.right;
  const plotHeight = height - pad.top - pad.bottom;
  const step = data.length > 1 ? plotWidth / (data.length - 1) : 0;
  const highest = Math.max(
    1,
    ...data.flatMap((row) => series.map((item) => Number(row[item.key]) || 0)),
  );
  const yMax = Math.max(2, Math.ceil(highest / 2) * 2);
  const ticks = [...new Set([0, Math.round(yMax / 2), yMax])];
  const xAt = (index) => pad.left + index * step;
  const yAt = (value) => pad.top + (1 - (Number(value) || 0) / yMax) * plotHeight;

  const pathFor = (key) =>
    smoothPath(data.map((row, index) => [xAt(index), yAt(row[key])]));

  const toggleSeries = (key) =>
    setHiddenSeries((previous) =>
      previous.includes(key) ? previous.filter((item) => item !== key) : [...previous, key],
    );

  return (
    <div className="dash-line-wrap">
      <ul className="dash-chart-legend" aria-label="Toggle chart series">
        {series.map((item) => {
          const off = hiddenSeries.includes(item.key);
          return (
            <li key={item.key}>
              <button
                type="button"
                className={`dash-legend-toggle${off ? ' is-off' : ''}`}
                onClick={() => toggleSeries(item.key)}
                aria-pressed={!off}
              >
                <span
                  className="dash-legend-swatch"
                  style={{ background: item.color }}
                  aria-hidden="true"
                />
                {item.label}
              </button>
            </li>
          );
        })}
      </ul>

      <svg
        className="dash-line-chart"
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={ariaLabel || 'Monthly trend chart'}
      >
        {ticks.map((tick) => (
          <g key={`tick-${tick}`}>
            <line
              className="dash-grid-line"
              x1={pad.left}
              x2={width - pad.right}
              y1={yAt(tick)}
              y2={yAt(tick)}
            />
            <text className="dash-axis-text" x={pad.left - 8} y={yAt(tick) + 3} textAnchor="end">
              {tick}
            </text>
          </g>
        ))}

        {visibleSeries.map((item) => (
          <path
            key={item.key}
            d={pathFor(item.key)}
            className="dash-line-path"
            stroke={item.color}
            pathLength="1"
            style={{ strokeDasharray: 1, animationDelay: '80ms' }}
          />
        ))}

        {visibleSeries.map((item) =>
          data.map((row, index) => (
            <circle
              key={`${item.key}-${index}-dot`}
              className="dash-line-dot"
              cx={xAt(index)}
              cy={yAt(row[item.key])}
              r="3.2"
              stroke={item.color}
              style={{ animationDelay: `${index * 50}ms` }}
            />
          )),
        )}

        {data.map((row, index) => {
          if (data.length > 8 && index % 2 !== 0) return null;
          return (
            <text
              key={`${row.key}-label`}
              className="dash-axis-text"
              x={xAt(index)}
              y={height - 8}
              textAnchor="middle"
            >
              {row.label}
            </text>
          );
        })}

        {data.map((row, index) => {
          const tipValue = visibleSeries.length
            ? Math.min(...visibleSeries.map((item) => yAt(row[item.key]))) - 10
            : pad.top + 4;
          const tipX = Math.min(
            Math.max(xAt(index) - 62, 4),
            width - 148,
          );
          const tipHeight = 20 + visibleSeries.length * 12;
          return (
            <g key={`${row.key}-hover`} className="dash-hover-group">
              <rect
                className="dash-hover-zone"
                x={xAt(index) - Math.max(step / 2, 12)}
                y={pad.top}
                width={Math.max(step, 24)}
                height={plotHeight}
              />
              {visibleSeries.length > 0 && (
                <g
                  className="dash-chart-tip"
                  aria-hidden="true"
                  transform={`translate(${tipX}, ${Math.max(tipValue - tipHeight, 2)})`}
                >
                  <rect className="dash-tip-box" width="144" height={tipHeight} rx="7" />
                  <text className="dash-tip-title" x="8" y="13">
                    {row.label}
                  </text>
                  {visibleSeries.map((item, seriesIndex) => (
                    <text
                      key={`${row.key}-${item.key}-tip`}
                      className="dash-tip-line"
                      x="8"
                      y={26 + seriesIndex * 12}
                    >
                      {`${item.label}: ${row[item.key]}${valueSuffix}`}
                    </text>
                  ))}
                </g>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** Vertical bar chart used for the domain column chart and workload histogram. */
export function AnimatedBarChart({
  data = [],
  variant = 'column',
  ariaLabel,
  selectedKey,
  onSelect,
  xLabel,
  yLabel,
  color = '#3676D9',
}) {
  const width = 560;
  const height = 236;
  const pad = { top: 24, right: 12, bottom: variant === 'histogram' ? 42 : 36, left: 38 };
  const plotWidth = width - pad.left - pad.right;
  const plotHeight = height - pad.top - pad.bottom;
  const max = Math.max(1, ...data.map((item) => Number(item.value) || 0));
  const ticks = [...new Set([0, Math.round(max / 2), max])];
  const slot = plotWidth / Math.max(data.length, 1);
  const barWidth = Math.min(variant === 'histogram' ? 56 : 44, slot * 0.56);
  const baseline = height - pad.bottom;
  const yAt = (value) => pad.top + (1 - (Number(value) || 0) / max) * plotHeight;

  return (
    <svg
      className="dash-bar-chart"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ariaLabel || 'Bar chart'}
    >
      {ticks.map((tick) => (
        <g key={`tick-${tick}`}>
          <line
            className="dash-grid-line"
            x1={pad.left}
            x2={width - pad.right}
            y1={yAt(tick)}
            y2={yAt(tick)}
          />
          <text className="dash-axis-text" x={pad.left - 8} y={yAt(tick) + 3} textAnchor="end">
            {tick}
          </text>
        </g>
      ))}

      {yLabel && (
        <text className="dash-axis-title" x={pad.left} y={12} textAnchor="start">
          {yLabel}
        </text>
      )}

      {data.map((item, index) => {
        const value = Number(item.value) || 0;
        const barHeight = Math.max(plotHeight - (yAt(value) - pad.top), value > 0 ? 4 : 0);
        const x = pad.left + slot * index + (slot - barWidth) / 2;
        const y = baseline - barHeight;
        const isSelected = selectedKey === item.key;
        const tipHeight = 32;
        const tipX = Math.min(Math.max(x + barWidth / 2 - 66, 4), width - 140);

        return (
          <g
            key={item.key}
            className={[
              'dash-bar-group',
              onSelect ? 'is-clickable' : '',
              isSelected ? 'is-selected' : '',
              selectedKey && selectedKey !== item.key ? 'is-dimmed' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={onSelect ? () => onSelect(item) : undefined}
            role={onSelect ? 'button' : undefined}
            tabIndex={onSelect ? 0 : undefined}
            aria-pressed={onSelect ? isSelected : undefined}
            onKeyDown={
              onSelect
                ? (event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onSelect(item);
                    }
                  }
                : undefined
            }
          >
            <rect
              className="dash-bar-hit"
              x={pad.left + slot * index}
              y={pad.top}
              width={slot}
              height={plotHeight}
            />
            <rect
              className="dash-bar is-entering"
              x={x}
              y={y}
              width={barWidth}
              height={barHeight}
              rx={variant === 'histogram' ? 4 : 6}
              fill={item.color || color}
              style={{ animationDelay: `${index * 70}ms` }}
            />
            <text
              className="dash-bar-value"
              x={x + barWidth / 2}
              y={y - 7}
              textAnchor="middle"
            >
              {item.value}
            </text>
            <text
              className="dash-axis-text"
              x={x + barWidth / 2}
              y={height - (variant === 'histogram' ? 20 : 16)}
              textAnchor="middle"
            >
              {item.label}
            </text>

            <g
              className="dash-chart-tip"
              aria-hidden="true"
              transform={`translate(${tipX}, ${Math.max(y - tipHeight - 10, 2)})`}
            >
              <rect className="dash-tip-box" width="132" height={tipHeight} rx="7" />
              <text className="dash-tip-title" x="8" y="13">
                {item.fullLabel || item.label}
              </text>
              <text className="dash-tip-line" x="8" y="26">
                {`${item.value} ${variant === 'histogram' ? 'engineers' : 'projects'}`}
              </text>
            </g>
          </g>
        );
      })}

      {xLabel && (
        <text
          className="dash-axis-title"
          x={width - pad.right}
          y={height - 2}
          textAnchor="end"
        >
          {xLabel}
        </text>
      )}
    </svg>
  );
}

/** Project progress bar that grows into place on render. */
export function ProgressMeter({ value, tone = 'teal' }) {
  const width = Math.min(Math.max(Number(value) || 0, 0), 100);
  return (
    <span
      className="dash-meter"
      role="progressbar"
      aria-valuenow={width}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span
        className={`dash-meter-fill tone-${tone}`}
        style={{ '--dash-meter-width': `${width}%` }}
      />
    </span>
  );
}
