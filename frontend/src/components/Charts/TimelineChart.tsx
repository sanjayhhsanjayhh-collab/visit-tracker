import { useState } from 'react';
import type { TimelinePoint } from '../../types/api';

interface TimelineChartProps {
  series: TimelinePoint[];
  metric?: 'totalClicks' | 'uniqueVisitors' | 'returningVisitors' | 'estimatedInstagramVisits';
}

export function TimelineChart({ series, metric = 'totalClicks' }: TimelineChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (series.length === 0) {
    return (
      <div className="h-60 flex items-center justify-center text-sm text-slate-400">
        No visit data recorded in this range yet.
      </div>
    );
  }

  const width = 680;
  const height = 220;
  const padX = 32;
  const padY = 20;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const values = series.map((d) => d[metric]);
  const maxVal = Math.max(4, ...values);

  const points = series.map((d, idx) => {
    const x =
      series.length === 1
        ? padX + plotW / 2
        : padX + (idx / (series.length - 1)) * plotW;
    const y = padY + plotH - (d[metric] / maxVal) * plotH;
    return { x, y, point: d };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padY + plotH).toFixed(
          1
        )} L ${points[0].x.toFixed(1)} ${(padY + plotH).toFixed(1)} Z`
      : '';

  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-60 overflow-visible"
        role="img"
        aria-label="Visits timeline chart"
      >
        <defs>
          <linearGradient id="instatraceAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padY + plotH - t * plotH;
          const label = Math.round(t * maxVal);
          return (
            <g key={t}>
              <line
                x1={padX}
                x2={width - padX}
                y1={y}
                y2={y}
                stroke="rgba(255,255,255,0.06)"
                strokeDasharray="4 4"
              />
              <text
                x={padX - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 text-[10px] font-mono"
              >
                {label}
              </text>
            </g>
          );
        })}

        {/* Area + Line */}
        {areaPath && <path d={areaPath} fill="url(#instatraceAreaGrad)" />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="#8B5CF6"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Interactive nodes */}
        {points.map((p, idx) => (
          <g key={p.point.date}>
            <circle
              cx={p.x}
              cy={p.y}
              r={hoveredIdx === idx ? 5.5 : 3}
              fill={hoveredIdx === idx ? '#C4B5FD' : '#8B5CF6'}
              stroke="#0B0B0F"
              strokeWidth="2"
            />
            <rect
              x={p.x - plotW / Math.max(series.length * 2, 2)}
              y={padY}
              width={plotW / Math.max(series.length, 1)}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            />
          </g>
        ))}

        {/* X axis labels (sparse) */}
        {points.map((p, idx) => {
          const step = Math.max(1, Math.ceil(points.length / 6));
          if (idx % step !== 0 && idx !== points.length - 1) return null;
          return (
            <text
              key={`lbl-${p.point.date}`}
              x={p.x}
              y={height - 2}
              textAnchor="middle"
              className="fill-slate-500 text-[10px] font-mono"
            >
              {p.point.date.slice(5)}
            </text>
          );
        })}
      </svg>

      {hovered && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0B0B0F]/90 px-3.5 py-2 text-xs">
          <span className="font-mono text-slate-300">{hovered.point.date}</span>
          <div className="flex flex-wrap items-center gap-4 text-slate-300">
            <span>
              Clicks: <strong className="text-white">{hovered.point.totalClicks}</strong>
            </span>
            <span>
              Unique: <strong className="text-[#A78BFA]">{hovered.point.uniqueVisitors}</strong>
            </span>
            <span>
              Returning:{' '}
              <strong className="text-indigo-300">{hovered.point.returningVisitors}</strong>
            </span>
            <span>
              Est. IG:{' '}
              <strong className="text-emerald-300">
                {hovered.point.estimatedInstagramVisits}
              </strong>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
