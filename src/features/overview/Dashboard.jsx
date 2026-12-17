import { useEffect, useMemo, useRef, useState } from "react";
import { Clock, DoorOpen, Frown, GraduationCap, MoreHorizontal, X } from "lucide-react";
import { EmptyState } from "../../components/ui/EmptyState";
import { RANGES, buildDashboard } from "../../domain/dashboard";
import { todayISO, fmtDate } from "../../lib/dates";
import { BarChart, ProportionChart, RadarChart, TrendChart } from "./charts";

const initials = (name) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const hueOf = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
const pad2 = (n) => String(n).padStart(2, "0");

function Avatar({ name }) {
  return <span className="ov-avatar" style={{ "--h": hueOf(name) }} aria-hidden="true">{initials(name)}</span>;
}

/* "…" menu with a single "View Details" action. */
function CardMenu({ onDetails, label }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDoc); document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [open]);
  return (
    <div className="ov-menu" ref={ref}>
      <button type="button" className="ov-dots" aria-label={`${label} options`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}><MoreHorizontal size={16} /></button>
      {open && <div className="ov-pop" role="menu"><button type="button" role="menuitem" onClick={() => { setOpen(false); onDetails(); }}>View Details</button></div>}
    </div>
  );
}

function Kpi({ icon: Icon, value, label, sub, primary, onDetails }) {
  return (
    <div className={`ov-kpi ${primary ? "is-primary" : ""}`}>
      <CardMenu label={label} onDetails={onDetails} />
      <span className="ov-kpi-icon"><Icon size={20} strokeWidth={1.8} /></span>
      <div className="ov-kpi-num">{typeof value === "number" ? pad2(value) : value}</div>
      <div className="ov-kpi-label">{label}</div>
      {sub && <div className="ov-kpi-sub">{sub}</div>}
    </div>
  );
}

function Panel({ title, children, onDetails, className = "" }) {
  return (
    <section className={`ov-panel ${className}`}>
      <header><h3>{title}</h3>{onDetails && <CardMenu label={title} onDetails={onDetails} />}</header>
      {children}
    </section>
  );
}

/* Overview dashboard for Admin and Manager: greeting + filters on a dark strip, KPI cards, then analytics.
   All numbers come from the active school's data. */
export function Dashboard({ data, user, setTab }) {
  const [classId, setClassId] = useState("all");
  const [rangeId, setRangeId] = useState("30");
  const [details, setDetails] = useState(null); // { title, rows:[{name, sub}] }
  const today = todayISO();
  const classes = useMemo(() => [...data.classes].sort((a, b) => a.year - b.year || a.name.localeCompare(b.name)), [data.classes]);
  const d = useMemo(() => buildDashboard(data, { classId, rangeId, today }), [data, classId, rangeId, today]);
  const first = (user.name || "there").split(" ")[0];
  const clsLabel = (s) => { const c = data.classes.find((x) => s.classIds?.includes(x.id)); return c ? `Year ${c.year} — ${c.name}` : "No class"; };
  const when = d.kpi.isToday ? "today" : `on ${fmtDate(d.kpi.date)}`;
  const open = (title, list) => setDetails({ title, rows: list.map((s) => ({ id: s.id, name: s.name, sub: clsLabel(s) })) });

  return (
    <div className="ov">
      <section className="ov-hero">
        <div className="ov-hello">
          <Avatar name={user.name || "?"} />
          <div><h2>Hello {first}! <span aria-hidden="true">👋</span></h2><p>We hope you're having a great day.</p></div>
        </div>
        <div className="ov-filters">
          <select value={classId} onChange={(e) => setClassId(e.target.value)} aria-label="Class filter">
            <option value="all">All Classes</option>
            {classes.map((c) => <option key={c.id} value={c.id}>Year {c.year} — {c.name}</option>)}
          </select>
          <select value={rangeId} onChange={(e) => setRangeId(e.target.value)} aria-label="Date range">
            {RANGES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        </div>
      </section>

      <div className="ov-kpis">
        <Kpi icon={GraduationCap} value={d.kpi.total} label="Total students" onDetails={() => setTab("students")} />
        <Kpi icon={DoorOpen} value={d.kpi.present} label={`Present ${d.kpi.isToday ? "today" : "(latest)"}`} sub={d.kpi.recorded ? (d.kpi.isToday ? null : fmtDate(d.kpi.date)) : "No roll taken yet"} primary onDetails={() => open(`Present ${when}`, d.focusList("present"))} />
        <Kpi icon={Frown} value={d.kpi.absent} label={`Absent ${d.kpi.isToday ? "today" : "(latest)"}`} onDetails={() => open(`Absent ${when}`, d.focusList("absent"))} />
        <Kpi icon={Clock} value={d.kpi.late} label="Late students" onDetails={() => open(`Late ${when}`, d.focusList("late"))} />
      </div>

      <div className="ov-grid">
        <Panel title="Total attendance report" className="ov-span-2" onDetails={() => setTab("students")}>
          {d.trend.length < 2 ? <EmptyState text="Not enough attendance recorded in this range yet — the trend appears once the roll has been taken on two days." /> : <TrendChart series={d.trend} />}
        </Panel>
        <Panel title="Students by class" onDetails={() => setTab("classes")}>
          {d.byClass.length === 0 ? <EmptyState text="No classes yet." /> : <BarChart items={d.byClass} />}
        </Panel>
        <Panel title="Students by gender">
          {d.studentsInScope === 0 ? <EmptyState text="No students in this class." /> : <ProportionChart a={d.gender.male} b={d.gender.female} aLabel="Male" bLabel="Female" />}
          {d.gender.other > 0 && <p className="sm-subtle" style={{ margin: "6px 0 0", textAlign: "center" }}>{d.gender.other} not specified</p>}
        </Panel>
        <Panel title="Top attendance">
          {d.ranked.length === 0 ? <EmptyState text="Ranks appear once attendance is recorded." /> : (
            <ul className="ov-rank">
              {d.ranked.map((r) => (
                <li key={r.student.id}>
                  <Avatar name={r.student.name} />
                  <span className="ov-rank-name">{r.student.name}</span>
                  <span className="ov-chip">{r.pct}%</span>
                  <strong>{r.ok} <small>days</small></strong>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Weekly absent">
          {d.weekday.every((w) => w.absent === 0) ? <EmptyState text="No absences recorded in this range." /> : <RadarChart items={d.weekday} />}
        </Panel>
      </div>

      {details && (
        <div className="sm-modal-overlay" onClick={() => setDetails(null)}>
          <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="sm-modal-head"><h3>{details.title}</h3><button className="sm-icon-btn" type="button" aria-label="Close" onClick={() => setDetails(null)}><X size={16} /></button></div>
            {details.rows.length === 0 ? <EmptyState text="Nobody in this list." /> : (
              <ul className="ov-rank ov-details">{details.rows.map((r) => <li key={r.id}><Avatar name={r.name} /><span className="ov-rank-name">{r.name}<small className="sm-subtle">{r.sub}</small></span></li>)}</ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
