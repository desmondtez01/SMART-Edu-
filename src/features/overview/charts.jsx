import { useState } from "react";

const shortDate = (iso) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });

/* Smooth path through points (Catmull-Rom → cubic Bézier). */
function smooth(pts) {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

/* Smooth area/line trend with a highlighted column and tooltip bubble on the hovered (or best) point. */
export function TrendChart({ series }) {
  const [hover, setHover] = useState(null);
  const W = 640, H = 230, L = 36, R = 12, T = 20, B = 28;
  const pw = W - L - R, ph = H - T - B;
  const lo = Math.max(0, Math.floor((Math.min(...series.map((p) => p.pct)) - 6) / 5) * 5);
  const hi = 100;
  const x = (i) => L + (series.length === 1 ? pw / 2 : (i / (series.length - 1)) * pw);
  const y = (v) => T + ph - ((v - lo) / (hi - lo)) * ph;
  const pts = series.map((p, i) => [x(i), y(p.pct)]);
  const line = smooth(pts);
  const area = `${line} L${x(series.length - 1)},${T + ph} L${x(0)},${T + ph} Z`;
  const best = series.reduce((b, p, i) => (p.pct > series[b].pct ? i : b), 0);
  const active = hover ?? best;
  const ticks = [lo, Math.round((lo + hi) / 2), hi];
  const labelEvery = Math.max(1, Math.ceil(series.length / 7));
  const tipW = 92;
  const tipX = Math.min(Math.max(x(active) - tipW / 2, L), W - R - tipW);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="ov-svg" role="img" aria-label="Attendance rate trend" preserveAspectRatio="xMidYMid meet">
      <defs><linearGradient id="ovArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--ov-green)" stopOpacity=".28" /><stop offset="100%" stopColor="var(--ov-green)" stopOpacity="0" /></linearGradient></defs>
      {ticks.map((g) => <g key={g}><line x1={L} x2={W - R} y1={y(g)} y2={y(g)} stroke="var(--ov-grid)" /><text x={L - 7} y={y(g) + 3.5} textAnchor="end" className="ov-axis">{g}%</text></g>)}
      <rect x={x(active) - Math.max(6, pw / series.length / 2.4)} y={T} width={Math.max(12, pw / series.length / 1.2)} height={ph} fill="url(#ovArea)" opacity=".9" />
      <path d={area} fill="url(#ovArea)" opacity=".6" />
      <path d={line} fill="none" stroke="var(--ov-green)" strokeWidth="2.4" strokeLinecap="round" />
      {series.map((p, i) => (
        <g key={p.date}>
          <circle cx={x(i)} cy={y(p.pct)} r={active === i ? 5 : 3.2} fill="#fff" stroke="var(--ov-green)" strokeWidth="2" />
          <rect x={x(i) - pw / series.length / 2} y={T} width={Math.max(pw / series.length, 10)} height={ph} fill="transparent" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0} aria-label={`${shortDate(p.date)}: ${p.pct}%`} />
          {i % labelEvery === 0 && <text x={x(i)} y={H - 8} textAnchor="middle" className="ov-axis">{shortDate(p.date)}</text>}
        </g>
      ))}
      <g transform={`translate(${tipX},${Math.max(2, y(series[active].pct) - 40)})`} pointerEvents="none">
        <rect width={tipW} height="26" rx="6" fill="var(--ov-dark)" />
        <text x={tipW / 2} y="17" textAnchor="middle" fill="#fff" fontSize="11.5" fontWeight="600">{series[active].pct}% · {shortDate(series[active].date)}</text>
      </g>
    </svg>
  );
}

/* Vertical bars; the tallest (or hovered) bar is the green hatched highlight with a value bubble. */
export function BarChart({ items }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...items.map((i) => i.count));
  const top = items.reduce((b, it, i) => (it.count > items[b].count ? i : b), 0);
  const active = hover ?? top;
  const W = 360, H = 230, L = 28, R = 8, T = 24, B = 28;
  const pw = W - L - R, ph = H - T - B;
  const bw = Math.min(26, (pw / items.length) * 0.62);
  const ticks = [0, Math.ceil(max / 2), max];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="ov-svg" role="img" aria-label="Students by class">
      <defs><pattern id="ovHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--ov-green)" /><rect width="3" height="6" fill="#fff" opacity=".28" /></pattern></defs>
      {ticks.map((g) => { const yy = T + ph - (g / max) * ph; return <g key={g}><line x1={L} x2={W - R} y1={yy} y2={yy} stroke="var(--ov-grid)" /><text x={L - 6} y={yy + 3.5} textAnchor="end" className="ov-axis">{g}</text></g>; })}
      {items.map((it, i) => {
        const cx = L + (i + 0.5) * (pw / items.length);
        const h = (it.count / max) * ph;
        return (
          <g key={it.id} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <rect x={cx - pw / items.length / 2} y={T} width={pw / items.length} height={ph} fill="transparent" />
            <rect x={cx - bw / 2} y={T + ph - h} width={bw} height={Math.max(h, 1)} rx="4" fill={i === active ? "url(#ovHatch)" : "var(--ov-bar)"} />
            <text x={cx} y={H - 9} textAnchor="middle" className="ov-axis">{it.label.length > 5 ? `${it.label.slice(0, 4)}…` : it.label}</text>
            {i === active && <g transform={`translate(${cx - 16},${T + ph - h - 24})`} pointerEvents="none"><rect width="32" height="19" rx="5" fill="var(--ov-dark)" /><text x="16" y="13" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="600">{it.count}</text></g>}
          </g>
        );
      })}
    </svg>
  );
}

/* Two overlapping discs whose AREAS are proportional to the two groups (like the reference's gender card). */
export function ProportionChart({ a, b, aLabel, bLabel }) {
  const total = a + b;
  const pa = total ? Math.round((a / total) * 100) : 0, pb = total ? 100 - pa : 0;
  const R = 74;
  const ra = total ? R * Math.sqrt(Math.max(a, 0.0001) / Math.max(a, b, 1)) : R * 0.7;
  const rb = total ? R * Math.sqrt(Math.max(b, 0.0001) / Math.max(a, b, 1)) : R * 0.7;
  const W = 300, H = 170, cy = 84;
  const ax = 16 + ra, bx = W - 16 - rb;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="ov-svg" role="img" aria-label={`${aLabel} ${pa}%, ${bLabel} ${pb}%`}>
        <circle cx={ax} cy={cy} r={ra} fill="var(--ov-green)" />
        <circle cx={bx} cy={cy} r={rb} fill="var(--ov-dark)" opacity=".96" />
        <text x={ax} y={cy + 6} textAnchor="middle" fill="#fff" fontSize="20" fontWeight="700">{pa}%</text>
        <text x={bx} y={cy + 6} textAnchor="middle" fill="#fff" fontSize="20" fontWeight="700">{pb}%</text>
      </svg>
      <div className="ov-legend"><span><i style={{ background: "var(--ov-green)" }} /> {aLabel} <strong>{a}</strong></span><span><i style={{ background: "var(--ov-dark)" }} /> {bLabel} <strong>{b}</strong></span></div>
    </div>
  );
}

/* Radar of a value per weekday. */
export function RadarChart({ items }) {
  const max = Math.max(1, ...items.map((i) => i.absent));
  const step = Math.max(1, Math.ceil(max / 3));
  const top = step * 3;
  const C = 105, R = 74, n = items.length;
  const ang = (i) => -Math.PI / 2 + (i / n) * Math.PI * 2;
  const pt = (i, v) => [C + Math.cos(ang(i)) * R * (v / top), C + Math.sin(ang(i)) * R * (v / top)];
  const ring = (v) => items.map((_, i) => pt(i, v).join(",")).join(" ");
  const shape = items.map((it, i) => pt(i, it.absent).join(",")).join(" ");
  return (
    <svg viewBox="0 0 210 210" className="ov-svg ov-radar" role="img" aria-label="Absences by weekday">
      {[1, 2, 3].map((k) => <polygon key={k} points={ring(step * k)} fill="none" stroke="var(--ov-grid)" />)}
      {items.map((_, i) => <line key={i} x1={C} y1={C} x2={pt(i, top)[0]} y2={pt(i, top)[1]} stroke="var(--ov-grid)" />)}
      <polygon points={shape} fill="var(--ov-green)" fillOpacity=".28" stroke="var(--ov-green)" strokeWidth="2" />
      {items.map((it, i) => <circle key={it.label} cx={pt(i, it.absent)[0]} cy={pt(i, it.absent)[1]} r="3" fill="var(--ov-green)"><title>{`${it.label}: ${it.absent} absence${it.absent === 1 ? "" : "s"}`}</title></circle>)}
      {items.map((it, i) => { const [lx, ly] = [C + Math.cos(ang(i)) * (R + 16), C + Math.sin(ang(i)) * (R + 16)]; return <text key={it.label} x={lx} y={ly + 3.5} textAnchor="middle" className="ov-axis">{it.label} {it.absent}</text>; })}
    </svg>
  );
}
