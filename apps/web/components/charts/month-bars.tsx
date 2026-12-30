'use client';

import { useState } from 'react';
import { monthLong, monthShort } from '@/lib/finance/dates';
import type { Cents, Month } from '@/lib/finance/types';
import { ticksFor, useWidth } from './scale';

export interface MonthPair {
  month: Month;
  in: Cents;
  out: Cents;
  complete: boolean;
}

/** A bar that is rounded at its end and square on the baseline. */
function bar(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, w / 2, h);
  return `M${x} ${y + h}v${-(h - r)}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - r}Z`;
}

/** Two bars per month. The page that shows it also has the table. */
export function MonthBars({
  data,
  names,
  format,
  formatAxis,
  height = 240,
}: {
  data: MonthPair[];
  names: { in: string; out: string };
  format: (cents: Cents) => string;
  formatAxis: (cents: Cents) => string;
  height?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const ticks = ticksFor(data.flatMap((d) => [d.in, d.out]));
  const max = ticks[ticks.length - 1] ?? 1;
  const left = Math.max(...ticks.map((t) => formatAxis(t).length)) * 7 + 10;
  const bottom = height - 26;
  const band = Math.max(0, width - left) / Math.max(1, data.length);
  const size = Math.max(3, Math.min(24, band * 0.34));
  const y = (v: number) => 10 + (1 - Math.max(0, v) / max) * (bottom - 10);
  const every = Math.max(1, Math.ceil(36 / Math.max(1, band)));
  const current = active === null ? undefined : data[active];
  const middle = active === null ? 0 : left + band * (active + 0.5);

  return (
    <figure>
      <figcaption className="text-muted-foreground mb-3 flex gap-5 text-[13px]">
        {(['in', 'out'] as const).map((k) => (
          <span key={k} className="inline-flex items-center gap-2">
            <span
              className="size-2.5 rounded-[3px]"
              style={{ background: `hsl(var(--series-${k}))` }}
            />
            {names[k]}
          </span>
        ))}
      </figcaption>
      <div
        ref={ref}
        className="relative rounded-lg"
        style={{ height, touchAction: 'pan-y' }}
        role="img"
        aria-label={`${names.in} and ${names.out.toLowerCase()} per month. The same figures are in the table below.`}
        tabIndex={0}
        onPointerMove={(e) => {
          const px = e.clientX - e.currentTarget.getBoundingClientRect().left - left;
          setActive(px < 0 ? null : Math.min(data.length - 1, Math.floor(px / band)));
        }}
        onPointerLeave={() => setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={(e) => {
          const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (!step) return;
          e.preventDefault();
          setActive((i) => Math.min(data.length - 1, Math.max(0, (i ?? data.length) + step)));
        }}
      >
        {width > 0 && (
          <svg key={width} width={width} height={height} aria-hidden="true" className="block">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={left} x2={width} y1={y(t)} y2={y(t)} stroke="hsl(var(--border))" />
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
            {active !== null && (
              <rect
                x={left + band * active}
                y={6}
                width={band}
                height={bottom - 6}
                rx="6"
                fill="hsl(var(--muted))"
              />
            )}
            {data.map((d, i) => {
              const center = left + band * (i + 0.5);
              return (
                <g key={d.month} fillOpacity={d.complete ? 1 : 0.5}>
                  {d.in > 0 && (
                    <path
                      d={bar(center - size - 1, y(d.in), size, bottom - y(d.in))}
                      fill="hsl(var(--series-in))"
                    />
                  )}
                  {d.out > 0 && (
                    <path
                      d={bar(center + 1, y(d.out), size, bottom - y(d.out))}
                      fill="hsl(var(--series-out))"
                    />
                  )}
                  {(data.length - 1 - i) % every === 0 && (
                    <text
                      x={center}
                      y={height - 6}
                      textAnchor="middle"
                      className="fill-muted-foreground text-[11px]"
                    >
                      {monthShort(d.month)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        )}
        {current && (
          <div
            className="bg-card pointer-events-none absolute top-0 z-10 min-w-40 rounded-lg border px-3 py-2 text-[13px] shadow-md"
            style={
              middle > width / 2
                ? { right: width - middle + band / 2 + 6 }
                : { left: middle + band / 2 + 6 }
            }
          >
            <p className="text-muted-foreground">
              {monthLong(current.month)}
              {!current.complete && ' (partly)'}
            </p>
            {(['in', 'out'] as const).map((k) => (
              <p key={k} className="mt-1 flex items-center justify-between gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="size-2 rounded-[2px]"
                    style={{ background: `hsl(var(--series-${k}))` }}
                  />
                  {names[k]}
                </span>
                <span className="font-semibold tabular-nums">{format(current[k])}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    </figure>
  );
}
