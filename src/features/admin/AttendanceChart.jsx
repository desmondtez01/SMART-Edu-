import { useState } from "react";

/* Compact SVG line chart of daily attendance rate. Hand-drawn rather than a
   chart library so it inherits the app's palette and stays dependency-free.
   Hovering a point reveals the exact date and percentage. */
export function AttendanceChart({ series }) {
  const [hover, setHover] = useState(null);
  const W = 720, H = 200;
  const padL = 34, padR = 12, padT = 14, padB = 26;
  const plotW = W - padL - padR, plotH = H - padT - padB;

  // Y axis is anchored a little below the lowest point so the line isn't flat
  // against the frame, but never above 100 or below 0.
  const lo = Math.max(0, Math.min(...series.map((p) => p.pct)) - 8);
  const hi = 100;
  const x = (i) => padL + (series.length === 1 ? plotW / 2 : (i / (series.length - 1)) * plotW);
  const y = (pct) => padT + plotH - ((pct - lo) / (hi - lo)) * plotH;

  const linePath = series.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(p.pct).toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L${x(series.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)} L${x(0).toFixed(1)},${(padT + plotH).toFixed(1)} Z`;

  const avg = Math.round(series.reduce((s, p) => s + p.pct, 0) / series.length);
  const gridLines = [lo, Math.round((lo + hi) / 2), hi];
  const shortDate = (iso) => new Date(iso + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" });

  return (
    <div>
      <div className="sm-chart-legend">
        <span><strong style={{ fontSize: 22, color: "var(--navy)" }}>{avg}%</strong> <span className="sm-subtle">average attendance</span></span>
        {hover != null && (
          <span className="sm-chart-tip">{shortDate(series[hover].date)} · <strong>{series[hover].pct}%</strong> <span className="sm-subtle">({series[hover].total} records)</span></span>
        )}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="sm-chart" preserveAspectRatio="xMidYMid meet">
        {gridLines.map((g) => (
          <g key={g}>
            <line x1={padL} x2={W - padR} y1={y(g)} y2={y(g)} stroke="var(--line)" strokeWidth="1" strokeDasharray="3 3" />
            <text x={padL - 7} y={y(g) + 3.5} textAnchor="end" fontSize="10" fill="var(--ink-soft)">{g}%</text>
          </g>
        ))}
        <path d={areaPath} fill="var(--sage)" opacity="0.12" />
        <path d={linePath} fill="none" stroke="var(--sage)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {series.map((p, i) => (
          <g key={p.date}>
            <circle
              cx={x(i)} cy={y(p.pct)} r={hover === i ? 5 : 3.5}
              fill={hover === i ? "var(--navy)" : "var(--paper-raised)"}
              stroke="var(--sage)" strokeWidth="2"
            />
            {/* Generous invisible hit area so points are easy to hover */}
            <rect
              x={x(i) - plotW / (series.length * 2 || 1)} y={padT}
              width={Math.max(plotW / series.length, 12)} height={plotH}
              fill="transparent"
              onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
            />
            {(i === 0 || i === series.length - 1 || series.length <= 7) && (
              <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="9.5" fill="var(--ink-soft)">{shortDate(p.date)}</text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}
