'use client';

import { useId, useMemo, useState } from 'react';
import { ticksFor, useWidth } from './scale';

export interface Line {
  name: string;
  color: 'in' | 'out' | 'base';
  points: { x: number; y: number }[];
  dashed?: boolean;
  area?: boolean;
}

interface Props {
  lines: Line[];
  height?: number;
  /** One sentence that says what the chart shows, for screen readers. */
  summary: string;
  formatX: (x: number) => string;
  formatTick: (x: number) => string;
  formatY: (y: number) => string;
  formatAxis: (y: number) => string;
  ticksX: number[];
  /** A vertical line, for example at today. */
  marker?: { x: number; label: string };
  legend?: boolean;
}

const COLOR = {
  in: 'hsl(var(--series-in))',
  out: 'hsl(var(--series-out))',
  base: 'hsl(var(--series-base))',
};
const TOP = 20;
const BOTTOM = 26;
const RIGHT = 10;

export function LineChart(props: Props) {
  const {
    lines,
    height = 260,
    summary,
    formatX,
    formatTick,
    formatY,
    formatAxis,
    ticksX,
    marker,
    legend,
  } = props;
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const gradient = useId();

  const chart = useMemo(() => {
    const all = lines.flatMap((l) => l.points);
    const xs = [...new Set(all.map((p) => p.x))].sort((a, b) => a - b);
    const minX = xs[0] ?? 0;
    const maxX = xs[xs.length - 1] ?? 1;
    const ticks = ticksFor(
      all.map((p) => p.y),
      height < 200 ? 3 : 4,
    );
    const minY = ticks[0] ?? 0;
    const maxY = ticks[ticks.length - 1] ?? 1;
    const left = Math.max(...ticks.map((t) => formatAxis(t).length)) * 7 + 10;
    const x = (v: number) =>
      left + ((v - minX) / (maxX - minX || 1)) * Math.max(0, width - left - RIGHT);
    const y = (v: number) => TOP + (1 - (v - minY) / (maxY - minY || 1)) * (height - TOP - BOTTOM);
    return { xs, ticks, left, x, y };
  }, [lines, width, height, formatAxis]);

  const { xs, ticks, left, x, y } = chart;
  const path = (points: Line['points']) =>
    points.map((p, i) => `${i ? 'L' : 'M'}${x(p.x).toFixed(1)} ${y(p.y).toFixed(1)}`).join('');

  const at = active === null ? undefined : xs[active];
  const found =
    at === undefined
      ? []
      : lines.flatMap((l) => {
          const point = l.points.find((p) => p.x === at);
          return point ? [{ line: l, y: point.y }] : [];
        });
  // Where history meets the forecast both lines have a point; show it once.
  const shown = found.filter((f, i) => found.findIndex((g) => g.line.color === f.line.color) === i);

  function follow(clientX: number, box: DOMRect) {
    const px = clientX - box.left;
    let best = 0;
    xs.forEach((v, i) => {
      if (Math.abs(x(v) - px) < Math.abs(x(xs[best] ?? 0) - px)) best = i;
    });
    setActive(best);
  }

  const atX = at === undefined ? 0 : x(at);
  return (
    <figure className="min-w-0">
      {legend && (
        <figcaption className="text-muted-foreground mb-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
          {lines.map((l) => (
            <span key={l.name} className="inline-flex items-center gap-2">
              <svg width="18" height="8" aria-hidden="true">
                <path
                  d="M1 4h16"
                  stroke={COLOR[l.color]}
                  strokeWidth="2.5"
                  strokeDasharray={l.dashed ? '4 3' : undefined}
                />
              </svg>
              {l.name}
            </span>
          ))}
        </figcaption>
      )}
      <div
        ref={ref}
        className="relative rounded-lg"
        style={{ height, touchAction: 'pan-y' }}
        role="img"
        aria-label={summary}
        tabIndex={0}
        onPointerMove={(e) => follow(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerDown={(e) => follow(e.clientX, e.currentTarget.getBoundingClientRect())}
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={(e) => {
          const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (!step) return;
          e.preventDefault();
          setActive((i) => Math.min(xs.length - 1, Math.max(0, (i ?? xs.length - 1) + step)));
        }}
      >
        {width > 0 && (
          <svg
            key={width}
            width={width}
            height={height}
            aria-hidden="true"
            className="block overflow-visible"
          >
            <defs>
              <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={COLOR.in} stopOpacity="0.16" />
                <stop offset="1" stopColor={COLOR.in} stopOpacity="0.02" />
              </linearGradient>
            </defs>
            {ticks.map((t) => (
              <g key={t}>
                <line
                  x1={left}
                  x2={width - RIGHT}
                  y1={y(t)}
                  y2={y(t)}
                  stroke={t === 0 ? 'hsl(var(--muted-foreground))' : 'hsl(var(--border))'}
                  strokeOpacity={t === 0 ? 0.55 : 1}
                />
                <text
                  x={left - 10}
                  y={y(t)}
                  dy="0.32em"
                  textAnchor="end"
                  className="fill-muted-foreground text-[11px] tabular-nums"
                >
                  {formatAxis(t)}
                </text>
              </g>
            ))}
            {ticksX.map((t) => (
              <text
                key={t}
                x={x(t)}
                y={height - 6}
                textAnchor="middle"
                className="fill-muted-foreground text-[11px]"
              >
                {formatTick(t)}
              </text>
            ))}
            {marker && (
              <g>
                <line
                  x1={x(marker.x)}
                  x2={x(marker.x)}
                  y1={TOP}
                  y2={height - BOTTOM}
                  stroke="hsl(var(--muted-foreground))"
                  strokeDasharray="2 3"
                />
                <text x={x(marker.x) + 6} y={TOP - 7} className="fill-muted-foreground text-[11px]">
                  {marker.label}
                </text>
              </g>
            )}
            {lines.map((l) => {
              const first = l.points[0];
              const last = l.points[l.points.length - 1];
              if (!first || !last) return null;
              return (
                <g key={l.name}>
                  {l.area && (
                    <path
                      d={`${path(l.points)}L${x(last.x)} ${y(0)}L${x(first.x)} ${y(0)}Z`}
                      fill={`url(#${gradient})`}
                    />
                  )}
                  <path
                    d={path(l.points)}
                    fill="none"
                    stroke={COLOR[l.color]}
                    strokeWidth="2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    strokeDasharray={l.dashed ? '5 5' : undefined}
                  />
                </g>
              );
            })}
            {at !== undefined && (
              <line
                x1={atX}
                x2={atX}
                y1={TOP}
                y2={height - BOTTOM}
                stroke="hsl(var(--foreground))"
                strokeOpacity="0.35"
              />
            )}
            {shown.map(({ line, y: value }) => (
              <circle
                key={line.name}
                cx={atX}
                cy={y(value)}
                r="4.5"
                fill={COLOR[line.color]}
                stroke="hsl(var(--card))"
                strokeWidth="2"
              />
            ))}
          </svg>
        )}
        {at !== undefined && (
          <div
            className="bg-card pointer-events-none absolute top-0 z-10 min-w-36 rounded-lg border px-3 py-2 text-[13px] shadow-md"
            style={atX > width / 2 ? { right: width - atX + 12 } : { left: atX + 12 }}
          >
            <p className="text-muted-foreground">{formatX(at)}</p>
            {shown.map(({ line, y: value }) => (
              <p key={line.name} className="mt-1 flex items-center justify-between gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full" style={{ background: COLOR[line.color] }} />
                  {line.name}
                </span>
                <span className="font-semibold tabular-nums">{formatY(value)}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    </figure>
  );
}
