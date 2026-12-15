import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { FileText, X } from "lucide-react";
import { PERIODS } from "../../config/academics";
import { roomName } from "../../domain/timetableRules";
import { useTenant } from "../../tenancy/TenantContext";
import { TimetableGrid } from "./TimetableGrid";

/* Print / Save-as-PDF sheets: one landscape page per class, teacher or room. */
export function TimetablePrint({ data, rules, view, selectedId, onClose }) {
  const { schoolName } = useTenant();
  const [scope, setScope] = useState("current");
  const [paper, setPaper] = useState("A4");
  const classes = useMemo(() => [...data.classes].sort((a, b) => a.year - b.year || a.name.localeCompare(b.name)), [data.classes]);
  const teachers = useMemo(() => data.users.filter((u) => u.role === "teacher"), [data.users]);
  const rooms = rules.rooms;
  const entries = useMemo(() => data.timetable || [], [data.timetable]);

  const sheets = useMemo(() => {
    const cls = (id) => data.classes.find((c) => c.id === id);
    const mk = (kind, id) => {
      if (kind === "class") { const c = cls(id); return { key: `c${id}`, kind, id, title: c ? `Year ${c.year} — ${c.name}` : "Class", sub: "Class timetable" }; }
      if (kind === "teacher") return { key: `t${id}`, kind, id, title: data.users.find((u) => u.id === id)?.name || "Teacher", sub: "Teacher timetable" };
      return { key: `r${id}`, kind, id, title: roomName(rules, id) || "Room", sub: "Room timetable" };
    };
    if (scope === "current") return selectedId ? [mk(view, selectedId)] : [];
    if (scope === "allClasses") return classes.map((c) => mk("class", c.id));
    if (scope === "allTeachers") return teachers.filter((t) => entries.some((e) => e.teacherId === t.id)).map((t) => mk("teacher", t.id));
    return rooms.map((r) => mk("room", r.id));
  }, [scope, view, selectedId, classes, teachers, rooms, entries, data, rules]);

  useEffect(() => {
    document.body.classList.add("sm-printing-doc");
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => { document.body.classList.remove("sm-printing-doc"); document.removeEventListener("keydown", onKey); };
  }, [onClose]);

  const periodsForPrint = PERIODS.map((p) => ({ ...p, hidden: !p.isBreak && rules.disabledPeriods.includes(p.id) }));
  const date = new Date().toLocaleDateString();

  return createPortal(
    <div className="sm-root sm-portal">
      <style>{`@media print { @page { size: ${paper} landscape; margin: 8mm; } }`}</style>
      <div className="sm-report-overlay" onClick={onClose}>
        <div className="sm-report-shell tt-print-shell" onClick={(e) => e.stopPropagation()}>
          <div className="sm-report-actions">
            <label className="rc-paper">Print
              <select value={scope} onChange={(e) => setScope(e.target.value)} aria-label="What to print">
                <option value="current">This {view}</option><option value="allClasses">All classes</option><option value="allTeachers">All teachers</option>{rules.rooms.length > 0 && <option value="allRooms">All rooms</option>}
              </select>
            </label>
            <label className="rc-paper">Paper
              <select value={paper} onChange={(e) => setPaper(e.target.value)} aria-label="Paper size"><option value="A4">A4</option><option value="Letter">Letter</option></select>
            </label>
            <button className="sm-btn-ghost" type="button" onClick={onClose}><X size={15} /> Close</button>
            <button className="sm-btn" type="button" disabled={sheets.length === 0} onClick={() => window.print()}><FileText size={15} /> Print / Save as PDF</button>
          </div>
          <div className="tt-sheets">
            {sheets.length === 0 && <p className="tt-sheet-empty">Nothing to print yet.</p>}
            {sheets.map((s) => {
              const mine = entries.filter((e) => (s.kind === "class" ? e.classId === s.id : s.kind === "teacher" ? e.teacherId === s.id : e.roomId === s.id));
              const describe = (e) => {
                const c = data.classes.find((x) => x.id === e.classId);
                const t = data.users.find((u) => u.id === e.teacherId)?.name;
                return s.kind === "class" ? { line1: t, line2: roomName(rules, e.roomId) } : { line1: c ? `${c.name}` : "", line2: s.kind === "teacher" ? roomName(rules, e.roomId) : t };
              };
              return (
                <section key={s.key} className="tt-sheet">
                  <header><div><h2>{s.title}</h2><p>{s.sub} · {schoolName}</p></div><span>Printed {date}</span></header>
                  <TimetableGrid days={rules.days} periods={periodsForPrint} entriesAt={(d, p) => mine.filter((e) => e.day === d && e.periodId === p)} describe={describe} issuesFor={() => []} readOnly compact />
                </section>
              );
            })}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
