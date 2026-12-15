import { useEffect, useMemo, useState } from "react";
import { AlertCircle, AlertTriangle, Check, Download, Lock, Move, Printer, Trash2, Unlock, Wand2, X } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { DAYS, PERIODS } from "../../config/academics";
import { detectConflicts, firstHardIssueFor, HARD_KINDS, issuesByEntry } from "../../domain/timetableChecks";
import { downloadText, timetableCSV } from "../../domain/timetableExport";
import { getRules, roomName, slotKey } from "../../domain/timetableRules";
import { uid } from "../../lib/ids";
import { LockedButton } from "../subscription/LockedButton";
import { useTenant } from "../../tenancy/TenantContext";
import { TimetableDiagnostics } from "./TimetableDiagnostics";
import { TimetableGenerator } from "./TimetableGenerator";
import { TimetableGrid } from "./TimetableGrid";
import { TimetablePrint } from "./TimetablePrint";
import { TimetableSetup } from "./TimetableSetup";

const VIEWS = [["class", "Class"], ["teacher", "Teacher"], ["room", "Room"]];

/* Timetable studio: Class / Teacher / Room grids, live conflict checks, move & swap, rules and diagnostics.
   Everything reads and writes the active school's dataset only. */
export function AdminTimetable({ data, persist }) {
  const { hasFeature, schoolId } = useTenant();
  const rules = useMemo(() => getRules(data), [data]);
  const timetable = useMemo(() => data.timetable || [], [data.timetable]);
  const classes = useMemo(() => [...data.classes].sort((a, b) => a.year - b.year || a.name.localeCompare(b.name)), [data.classes]);
  const teachers = useMemo(() => data.users.filter((u) => u.role === "teacher"), [data.users]);
  const issues = useMemo(() => detectConflicts(data, rules), [data, rules]);
  const byEntry = useMemo(() => issuesByEntry(issues), [issues]);
  const errors = issues.filter((i) => i.severity === "error").length;
  const showRooms = rules.rooms.length > 0 || timetable.some((e) => e.roomId);

  const [tab, setTab] = useState("grid");
  const [view, setView] = useState("class");
  const [sel, setSel] = useState({ class: classes[0]?.id || "", teacher: teachers[0]?.id || "", room: rules.rooms[0]?.id || "" });
  const [edit, setEdit] = useState(null); // { day, periodId, entryId? }
  const [form, setForm] = useState({ subject: "", teacherId: "", roomId: "", classId: "", locked: false });
  const [moving, setMoving] = useState(null);
  const [flash, setFlash] = useState(null);
  const [note, setNote] = useState(null);
  const [showGen, setShowGen] = useState(false);
  const [showPrint, setShowPrint] = useState(false);

  const selId = sel[view] || (view === "room" ? rules.rooms[0]?.id : "") || "";
  const owns = (e) => (view === "class" ? e.classId === selId : view === "teacher" ? e.teacherId === selId : e.roomId === selId);
  const mine = timetable.filter(owns);
  const entriesAt = (d, p) => mine.filter((e) => e.day === d && e.periodId === p);
  const userName = (id) => data.users.find((u) => u.id === id)?.name || "";
  const className = (id) => { const c = data.classes.find((x) => x.id === id); return c ? c.name : ""; };

  const days = DAYS.filter((d) => rules.days.includes(d) || timetable.some((e) => e.day === d));
  const periods = PERIODS.map((p) => ({ ...p, hidden: !p.isBreak && rules.disabledPeriods.includes(p.id) && !timetable.some((e) => e.periodId === p.id) }));

  useEffect(() => { if (!note) return undefined; const t = setTimeout(() => setNote(null), 5000); return () => clearTimeout(t); }, [note]);
  useEffect(() => {
    if (!moving) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setMoving(null); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [moving]);

  const describe = (e) => view === "class"
    ? { line1: userName(e.teacherId), line2: roomName(rules, e.roomId) }
    : view === "teacher" ? { line1: className(e.classId), line2: roomName(rules, e.roomId) }
      : { line1: className(e.classId), line2: userName(e.teacherId) };

  const shade = (d, p) => {
    if (view === "teacher" && (rules.teacherUnavailable[selId] || []).includes(slotKey(d, p))) return "Time off";
    return null;
  };

  /* ---------- moving / swapping ---------- */
  const tryMove = (entryId, day, periodId, commit) => {
    const e = timetable.find((x) => x.id === entryId);
    if (!e) return "Lesson not found.";
    if (e.locked) return "That lesson is locked. Unlock it first.";
    if (e.day === day && e.periodId === periodId) return "Already there.";
    const occupant = timetable.find((x) => x.id !== e.id && x.day === day && x.periodId === periodId && owns(x));
    if (occupant?.locked) return `${occupant.subject} in that slot is locked.`;
    const next = timetable.map((x) => (x.id === e.id ? { ...x, day, periodId } : occupant && x.id === occupant.id ? { ...x, day: e.day, periodId: e.periodId } : x));
    const blocking = firstHardIssueFor({ ...data, timetable: next }, rules, [e.id, occupant?.id].filter(Boolean));
    if (blocking) return blocking.message;
    if (commit) persist({ ...data, timetable: next });
    return null;
  };
  const applyMove = (entryId, day, periodId) => {
    const err = tryMove(entryId, day, periodId, true);
    setNote(err ? { bad: true, text: `Can't move: ${err}` } : { text: "Lesson moved." });
    if (!err) setFlash({ day, periodId });
    setMoving(null);
  };
  const targetState = moving ? (d, p) => (tryMove(moving, d, p, false) ? "bad" : "ok") : undefined;

  /* ---------- lesson modal ---------- */
  const openCell = (day, periodId, list) => {
    if (moving) { applyMove(moving, day, periodId); return; }
    const e = list[0];
    setForm({ subject: e?.subject || "", teacherId: e?.teacherId || (view === "teacher" ? selId : ""), roomId: e?.roomId || (view === "room" ? selId : ""), classId: e?.classId || (view === "class" ? selId : classes[0]?.id || ""), locked: !!e?.locked });
    setEdit({ day, periodId, entryId: e?.id });
  };
  const pickEntry = (e) => { setForm({ subject: e.subject, teacherId: e.teacherId || "", roomId: e.roomId || "", classId: e.classId, locked: !!e.locked }); setEdit({ ...edit, entryId: e.id }); };

  const draft = edit && form.subject.trim() && form.classId
    ? { id: edit.entryId || "__draft", classId: form.classId, day: edit.day, periodId: edit.periodId, subject: form.subject.trim(), teacherId: form.teacherId, roomId: form.roomId || undefined, locked: form.locked }
    : null;
  const draftIssues = useMemo(() => {
    if (!draft) return [];
    const list = edit.entryId ? timetable.map((e) => (e.id === edit.entryId ? draft : e)) : [...timetable, draft];
    return detectConflicts({ ...data, timetable: list }, rules).filter((i) => i.entryIds.includes(draft.id) && i.kind !== "unmet" && i.kind !== "empty");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, edit, timetable, rules]);
  const hard = draftIssues.filter((i) => HARD_KINDS.has(i.kind));
  const soft = draftIssues.filter((i) => !HARD_KINDS.has(i.kind));

  const saveLesson = () => {
    if (!draft || hard.length) return;
    const entry = { ...draft, id: edit.entryId || uid("tt") };
    if (!entry.roomId) delete entry.roomId;
    persist({ ...data, timetable: edit.entryId ? timetable.map((e) => (e.id === edit.entryId ? entry : e)) : [...timetable, entry] });
    setEdit(null);
  };
  const clearLesson = () => {
    if (edit.entryId) persist({ ...data, timetable: timetable.filter((e) => e.id !== edit.entryId) });
    setEdit(null);
  };
  const setLockAll = (locked) => {
    persist({ ...data, timetable: timetable.map((e) => (e.classId === sel.class ? { ...e, locked } : e)) });
    setNote({ text: locked ? "All lessons for this class are locked and will stay put when you regenerate." : "Lessons unlocked." });
  };

  const teacherOptions = useMemo(() => {
    const subj = form.subject.trim().toLowerCase();
    const q = teachers.filter((t) => (t.subjects || []).some((s) => s.toLowerCase() === subj));
    return { qualified: q, others: teachers.filter((t) => !q.includes(t)) };
  }, [teachers, form.subject]);
  const offLabel = (t) => (edit && (rules.teacherUnavailable[t.id] || []).includes(slotKey(edit.day, edit.periodId)) ? " (time off)" : "");
  const subjectNames = [...new Set([...(data.subjectPlan || []).map((s) => s.name), ...timetable.map((e) => e.subject)])];

  const showIssue = (i) => {
    const e = timetable.find((x) => x.id === i.entryIds[0]);
    const cid = i.classIds[0] || e?.classId;
    if (cid) { setView("class"); setSel((s) => ({ ...s, class: cid })); }
    setTab("grid");
    if (e) setFlash({ day: e.day, periodId: e.periodId }); else if (i.day) setFlash({ day: i.day, periodId: i.periodId });
  };

  const exportCsv = () => downloadText(`timetable-${schoolId || "school"}.csv`, timetableCSV(data, rules, schoolId || ""));
  const entities = view === "class" ? classes.map((c) => [c.id, `Year ${c.year} — ${c.name}`]) : view === "teacher" ? teachers.map((t) => [t.id, t.name]) : rules.rooms.map((r) => [r.id, `${r.name} (${r.type === "lab" ? "lab" : "room"})`]);

  return (
    <Card
      title="Timetable"
      eyebrow="Admin · Weekly schedule"
      right={
        <div className="tt-toolbar" style={{ margin: 0 }}>
          {hasFeature("timetableGenerator")
            ? <button className="sm-btn" type="button" onClick={() => setShowGen(true)}><Wand2 size={14} /> Auto-generate</button>
            : <LockedButton feature="timetableGenerator" className="sm-btn-ghost">Auto-generate</LockedButton>}
        </div>
      }
    >
      <div className="tt-tabs" role="tablist">
        <button role="tab" aria-selected={tab === "grid"} className={`tt-tab ${tab === "grid" ? "is-on" : ""}`} onClick={() => setTab("grid")}>Timetable</button>
        <button role="tab" aria-selected={tab === "rules"} className={`tt-tab ${tab === "rules" ? "is-on" : ""}`} onClick={() => setTab("rules")}>Rules</button>
        <button role="tab" aria-selected={tab === "issues"} className={`tt-tab ${tab === "issues" ? "is-on" : ""}`} onClick={() => setTab("issues")}>
          Conflicts {issues.length > 0 && <span className={`tt-badge ${errors ? "" : "is-warn"}`}>{issues.length}</span>}
        </button>
      </div>

      {tab === "rules" && <TimetableSetup data={data} persist={persist} />}
      {tab === "issues" && <TimetableDiagnostics issues={issues} onShow={showIssue} />}

      {tab === "grid" && (classes.length === 0 ? (
        <EmptyState text="No classes exist yet — add one under Classes first." />
      ) : (
        <>
          <div className="tt-toolbar">
            <div className="tt-seg" role="group" aria-label="View">
              {VIEWS.filter(([id]) => id !== "room" || showRooms).map(([id, label]) => (
                <button key={id} type="button" className={view === id ? "is-on" : ""} onClick={() => { setView(id); setMoving(null); }}>{label}</button>
              ))}
            </div>
            <select value={selId} onChange={(e) => setSel({ ...sel, [view]: e.target.value })} aria-label={`Select ${view}`}>
              {entities.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
            <span className="tt-spacer" />
            {view === "class" && <>
              <button className="sm-btn-ghost" type="button" onClick={() => setLockAll(true)} title="Pin every lesson of this class"><Lock size={13} /> Lock all</button>
              <button className="sm-btn-ghost" type="button" onClick={() => setLockAll(false)}><Unlock size={13} /> Unlock</button>
            </>}
            <button className="sm-btn-ghost" type="button" onClick={exportCsv}><Download size={13} /> CSV</button>
            <button className="sm-btn-ghost" type="button" onClick={() => setShowPrint(true)}><Printer size={13} /> Print</button>
          </div>

          <div className="tt-statusbar" role="status">
            {issues.length === 0
              ? <span className="tt-ok-msg"><Check size={14} /> No conflicts</span>
              : <button type="button" className="sm-link-btn" onClick={() => setTab("issues")}>{errors ? <span className="tt-bad-msg"><AlertCircle size={14} /> {errors} clash{errors === 1 ? "" : "es"}</span> : null}{issues.length - errors > 0 ? <span className="tt-warn-msg"> <AlertTriangle size={14} /> {issues.length - errors} warning{issues.length - errors === 1 ? "" : "s"}</span> : null} — view details</button>}
            <span className="sm-subtle">{mine.length} lesson{mine.length === 1 ? "" : "s"} in this {view} · click a cell to edit, drag a lesson to move or swap</span>
          </div>

          {note && <div className={`tt-banner ${note.bad ? "is-bad" : ""}`} role="status">{note.text}</div>}
          {moving && (
            <div className="tt-banner" role="status">
              <Move size={14} /> Pick the new slot (green = allowed). Dropping on an occupied slot swaps the two lessons.
              <span className="tt-spacer" /><button className="sm-btn-ghost" type="button" onClick={() => setMoving(null)}>Cancel (Esc)</button>
            </div>
          )}

          <TimetableGrid
            days={days} periods={periods} entriesAt={entriesAt} describe={describe}
            issuesFor={(e) => byEntry.get(e.id) || []} shade={shade}
            onCell={openCell} onDropLesson={applyMove} targetState={targetState} flash={flash}
          />
        </>
      ))}

      {edit && (
        <div className="sm-modal-overlay" onClick={() => setEdit(null)}>
          <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <div className="sm-modal-head">
              <h3>{edit.day} · {PERIODS.find((p) => p.id === edit.periodId)?.label}</h3>
              <button className="sm-icon-btn" type="button" onClick={() => setEdit(null)} aria-label="Close"><X size={16} /></button>
            </div>
            {entriesAt(edit.day, edit.periodId).length > 1 && (
              <div className="sm-chips" style={{ marginBottom: 10 }}>
                {entriesAt(edit.day, edit.periodId).map((e) => <button key={e.id} type="button" className={`sm-chip-toggle ${edit.entryId === e.id ? "is-on" : ""}`} onClick={() => pickEntry(e)}>{e.subject} · {className(e.classId)}</button>)}
              </div>
            )}
            <div className="sm-form-col">
              {view !== "class" && (
                <label className="sm-field"><span>Class</span>
                  <select value={form.classId} onChange={(e) => setForm({ ...form, classId: e.target.value })}>{classes.map((c) => <option key={c.id} value={c.id}>Year {c.year} — {c.name}</option>)}</select>
                </label>
              )}
              <label className="sm-field"><span>Subject</span>
                <input list="tt-subjects" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="e.g. Mathematics" />
                <datalist id="tt-subjects">{subjectNames.map((s) => <option key={s} value={s} />)}</datalist>
              </label>
              <label className="sm-field"><span>Teacher</span>
                <select value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })}>
                  <option value="">Unassigned</option>
                  {teacherOptions.qualified.length > 0 && <optgroup label="Teaches this subject">{teacherOptions.qualified.map((t) => <option key={t.id} value={t.id}>{t.name}{offLabel(t)}</option>)}</optgroup>}
                  <optgroup label={teacherOptions.qualified.length ? "Other teachers" : "Teachers"}>{teacherOptions.others.map((t) => <option key={t.id} value={t.id}>{t.name}{offLabel(t)}</option>)}</optgroup>
                </select>
              </label>
              {rules.rooms.length > 0 && (
                <label className="sm-field"><span>Room / lab</span>
                  <select value={form.roomId} onChange={(e) => setForm({ ...form, roomId: e.target.value })}>
                    <option value="">No room</option>{rules.rooms.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.type === "lab" ? "lab" : "room"})</option>)}
                  </select>
                </label>
              )}
              <label className="sm-check-item"><input type="checkbox" checked={form.locked} onChange={(e) => setForm({ ...form, locked: e.target.checked })} /> Lock this lesson (kept when regenerating)</label>
            </div>
            {hard.map((i) => <div key={i.id} className="sm-auth-error" style={{ marginTop: 10 }}><AlertCircle size={14} /> {i.message} <em>{i.fix}</em></div>)}
            {soft.map((i) => <div key={i.id} className="tt-banner" style={{ marginTop: 10 }}><AlertTriangle size={14} /> {i.message}</div>)}
            <div className="sm-modal-actions">
              {edit.entryId && <button className="sm-btn-ghost" type="button" onClick={() => { setMoving(edit.entryId); setEdit(null); }}><Move size={14} /> Move / swap…</button>}
              <button className="sm-btn-ghost" type="button" onClick={clearLesson}><Trash2 size={14} /> Clear</button>
              <button className="sm-btn" type="button" onClick={saveLesson} disabled={hard.length > 0 || !form.subject.trim()} title={hard.length ? "Resolve the clash first" : undefined}><Check size={15} /> Save</button>
            </div>
          </div>
        </div>
      )}

      {showGen && hasFeature("timetableGenerator") && <TimetableGenerator data={data} persist={persist} rules={rules} onRules={() => { setShowGen(false); setTab("rules"); }} onClose={() => setShowGen(false)} />}
      {showPrint && <TimetablePrint data={data} rules={rules} view={view} selectedId={selId} onClose={() => setShowPrint(false)} />}
    </Card>
  );
}
