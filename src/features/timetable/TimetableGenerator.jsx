import { useState } from "react";
import { AlertCircle, ArrowLeft, ArrowRight, Check, CheckCircle2, Lock, Plus, Trash2, Wand2, X } from "lucide-react";
import { EmptyState } from "../../components/ui/EmptyState";
import { SCHOOL_SUBJECTS } from "../../config/academics";
import { blocksTotal, capacityReport, generateTimetable, longestTeachingRun, planBlocks } from "../../domain/timetableGenerator";
import { activePeriodIds } from "../../domain/timetableRules";
import { uid } from "../../lib/ids";

const STEPS = ["Subjects & teachers", "Classes & options", "Generate"];

/* Guided generator: 1) plan subjects, 2) pick classes + options, 3) run, review reasons, apply. */
export function TimetableGenerator({ data, persist, rules, onRules, onClose }) {
  const teachers = data.users.filter((u) => u.role === "teacher");
  const sortedClasses = [...data.classes].sort((a, b) => a.year - b.year || a.name.localeCompare(b.name));

  // Teachers are matched to subjects automatically from the subjects set on
  // their profile — no need to re-enter them here.
  const teachersForSubject = (subjectName) =>
    teachers.filter((tt) => (tt.subjects || []).includes(subjectName));

  // Subjects that at least one teacher can teach, used to seed the plan.
  const teachableSubjects = SCHOOL_SUBJECTS.filter((s) => teachersForSubject(s).length > 0);

  const initialPlan = () => {
    if (data.subjectPlan && data.subjectPlan.length) {
      return data.subjectPlan.map((s) => ({ id: s.id, name: s.name, blocks: planBlocks(s), teacherIds: s.teacherIds?.length ? s.teacherIds : undefined }));
    }
    // Sensible default: the core subjects that have a teacher, single periods.
    const defaults = [
      ["Mathematics", [{ periods: 1, count: 6 }]],
      ["English", [{ periods: 2, count: 2 }, { periods: 1, count: 2 }]],
      ["Science", [{ periods: 2, count: 1 }, { periods: 1, count: 3 }]],
      ["History", [{ periods: 1, count: 3 }]],
      ["Geography", [{ periods: 1, count: 3 }]],
      ["Physical Education", [{ periods: 2, count: 1 }]],
    ];
    return defaults.filter(([s]) => teachableSubjects.includes(s)).map(([s, blocks]) => ({ id: uid("sp"), name: s, blocks }));
  };

  const [plan, setPlan] = useState(initialPlan);
  const [selectedClassIds, setSelectedClassIds] = useState(sortedClasses.map((c) => c.id));
  const [replaceExisting, setReplaceExisting] = useState(true);
  const [step, setStep] = useState(0);
  const [effort, setEffort] = useState("standard");
  const [error, setError] = useState("");
  const [result, setResult] = useState(null); // { entries, unplaced, teacherLoad }

  const maxPerWeek = rules.days.length * activePeriodIds(rules).length;
  const totalPerWeek = plan.reduce((s, r) => s + blocksTotal(r.blocks || []), 0);
  const maxWindow = longestTeachingRun(rules);

  const chosenTeachers = (row) => {
    const pool = teachersForSubject(row.name);
    return row.teacherIds?.length ? pool.filter((tt) => row.teacherIds.includes(tt.id)) : pool;
  };
  const toggleTeacher = (row, id) => {
    const cur = row.teacherIds?.length ? row.teacherIds : teachersForSubject(row.name).map((tt) => tt.id);
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    setPlan(plan.map((r) => (r.id === row.id ? { ...r, teacherIds: next } : r)));
  };

  const capacity = capacityReport({
    classes: sortedClasses.filter((c) => selectedClassIds.includes(c.id)),
    plan: plan.filter((r) => r.name),
    teachersFor: (name) => chosenTeachers({ name, teacherIds: plan.find((r) => r.name === name)?.teacherIds }),
    rules,
    keptEntries: (data.timetable || []).filter((t) => t.locked || (replaceExisting ? !selectedClassIds.includes(t.classId) : true)),
  });

  const removeRow = (id) => setPlan(plan.filter((r) => r.id !== id));

  const addBlock = (rowId) => {
    setPlan(plan.map((r) => (r.id === rowId ? { ...r, blocks: [...(r.blocks || []), { periods: 1, count: 1 }] } : r)));
  };
  const updateBlock = (rowId, idx, patch) => {
    setPlan(plan.map((r) => {
      if (r.id !== rowId) return r;
      const blocks = (r.blocks || []).map((b, i) => (i === idx ? { ...b, ...patch } : b));
      return { ...r, blocks };
    }));
  };
  const removeBlock = (rowId, idx) => {
    setPlan(plan.map((r) => (r.id === rowId ? { ...r, blocks: (r.blocks || []).filter((_, i) => i !== idx) } : r)));
  };

  const usedSubjects = plan.map((r) => r.name);
  const availableToAdd = teachableSubjects.filter((s) => !usedSubjects.includes(s));

  const addSubject = (name) => {
    if (!name || usedSubjects.includes(name)) return;
    setPlan([...plan, { id: uid("sp"), name, blocks: [{ periods: 1, count: 4 }] }]);
  };

  const toggleClass = (id) => setSelectedClassIds(selectedClassIds.includes(id) ? selectedClassIds.filter((c) => c !== id) : [...selectedClassIds, id]);

  const runGenerate = () => {
    setError("");
    setResult(null);
    // Attach the auto-derived teacher pool to each subject row.
    const cleanPlan = plan
      .map((r) => ({
        id: r.id,
        name: r.name.trim(),
        blocks: (r.blocks || []).map((b) => ({ periods: Number(b.periods) || 1, count: Number(b.count) || 0 })).filter((b) => b.count > 0),
        teacherIds: chosenTeachers(r).map((tt) => tt.id),
      }))
      .filter((r) => r.name && blocksTotal(r.blocks) > 0);
    if (cleanPlan.length === 0) { setError("Add at least one subject with at least one session."); return; }
    if (selectedClassIds.length === 0) { setError("Select at least one class to generate for."); return; }
    const tooLong = cleanPlan.find((r) => r.blocks.some((b) => b.periods > maxWindow));
    if (tooLong) { setError(`A session can be at most ${maxWindow} consecutive periods (limited by breaks in the day). Check ${tooLong.name}.`); return; }
    const total = cleanPlan.reduce((s, r) => s + blocksTotal(r.blocks), 0);
    if (total > maxPerWeek) { setError(`Total periods per week (${total}) exceeds the ${maxPerWeek} available slots per class. Reduce some sessions.`); return; }

    const classes = sortedClasses.filter((c) => selectedClassIds.includes(c.id));
    // Locked lessons always stay put, even when replacing.
    const keptEntries = (data.timetable || []).filter((t) =>
      t.locked || (replaceExisting ? !selectedClassIds.includes(t.classId) : true)
    );
    const gen = generateTimetable({
      classes, subjectPlan: cleanPlan, keptEntries, rules, effort,
      names: {
        cls: (id) => { const c = data.classes.find((x) => x.id === id); return c ? `${c.name}` : "Class"; },
        teacher: (id) => data.users.find((u) => u.id === id)?.name || "A teacher",
      },
    });
    setResult({ ...gen, keptEntries, cleanPlan });
  };

  const applyResult = () => {
    if (!result) return;
    persist({
      ...data,
      subjectPlan: result.cleanPlan.map((r) => ({ id: r.id, name: r.name, blocks: r.blocks, teacherIds: r.teacherIds })),
      timetable: [...result.keptEntries, ...result.entries],
    });
    onClose();
  };

  return (
    <div className="sm-modal-overlay" onClick={onClose}>
      <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 640, maxHeight: "88vh", overflowY: "auto" }}>
        <div className="sm-modal-head">
          <h3>Auto-generate timetable</h3>
          <button className="sm-icon-btn" type="button" onClick={onClose} aria-label="Close"><X size={16} /></button>
        </div>
        <div className="tt-gen-steps">{STEPS.map((n, i) => <span key={n} className={i === step ? "is-on" : ""}>{i + 1}. {n}</span>)}</div>

        {step === 0 && (<>
        <div className="sm-modal-section-label">Weekly subject plan <span className="sm-subtle" style={{ textTransform: "none", letterSpacing: 0 }}>({totalPerWeek} / {maxPerWeek} periods per class)</span></div>
        <p className="sm-subtle" style={{ marginTop: -4, marginBottom: 10 }}>
          For each subject, set its sessions — a session can be a single period or a double/triple block. Example: English with <strong>2 periods × 3</strong> and <strong>1 period × 2</strong> gives three double sessions and two single sessions per week. Qualified teachers are matched automatically from each teacher's profile, and no teacher is ever booked into two classes at once.
        </p>
        {teachableSubjects.length === 0 && (
          <div className="sm-auth-error" style={{ marginBottom: 12 }}><AlertCircle size={14} /> No teachers have subjects assigned yet. Add teachers (with their subjects) from the Teachers tab first.</div>
        )}
        <div className="sm-subject-plan">
          {plan.map((row) => {
            const allPool = teachersForSubject(row.name);
            const picked = chosenTeachers(row);
            const rowTotal = blocksTotal(row.blocks || []);
            return (
              <div key={row.id} className="sm-subject-card">
                <div className="sm-subject-card-head">
                  <div>
                    <strong>{row.name}</strong>
                    <span className="sm-subtle" style={{ marginLeft: 8, fontSize: 12 }}>{rowTotal} period{rowTotal === 1 ? "" : "s"}/wk</span>
                  </div>
                  <button className="sm-icon-btn" onClick={() => removeRow(row.id)} title="Remove subject"><Trash2 size={14} /></button>
                </div>
                <div className="sm-blocks">
                  {(row.blocks || []).map((b, idx) => (
                    <div key={idx} className="sm-block-row">
                      <input type="number" min="1" max={maxWindow} value={b.periods} onChange={(e) => updateBlock(row.id, idx, { periods: e.target.value })} />
                      <span className="sm-subtle">period{Number(b.periods) === 1 ? "" : "s"} ×</span>
                      <input type="number" min="1" value={b.count} onChange={(e) => updateBlock(row.id, idx, { count: e.target.value })} />
                      <span className="sm-subtle">session{Number(b.count) === 1 ? "" : "s"}</span>
                      <button className="sm-icon-btn" onClick={() => removeBlock(row.id, idx)} title="Remove session type"><X size={13} /></button>
                    </div>
                  ))}
                  <button className="sm-link-btn" onClick={() => addBlock(row.id)}><Plus size={12} style={{ verticalAlign: "-2px" }} /> Add session type</button>
                </div>
                <div className="sm-subject-teachers">
                  {allPool.length > 0
                    ? allPool.map((tt) => {
                        const on = picked.some((x) => x.id === tt.id);
                        return <button type="button" key={tt.id} className={`sm-chip-toggle${on ? " is-on" : ""}`} onClick={() => toggleTeacher(row, tt.id)} aria-pressed={on}>{on && <Check size={12} />} {tt.name}</button>;
                      })
                    : <span className="sm-space-full" style={{ fontSize: 12 }}>No teacher for this subject</span>}
                </div>
              </div>
            );
          })}
          {plan.length === 0 && <EmptyState text="No subjects added. Add one below." />}
        </div>
        {availableToAdd.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <select value="" onChange={(e) => addSubject(e.target.value)} style={{ fontSize: 13, padding: "7px 10px" }}>
              <option value="">+ Add subject…</option>
              {availableToAdd.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        )}

        </>)}
        {step === 0 && capacity.some((c) => !c.ok) && (
          <ul className="tt-unplaced">
            {capacity.filter((c) => !c.ok).map((c) => <li key={c.subject} className="tt-cap is-bad"><AlertCircle size={13} style={{ verticalAlign: "-2px" }} /> {c.subject}: needs {c.demand} teaching periods/week but {c.teacherCount === 0 ? "no teacher is selected" : `selected teachers have only ${c.supply} free`}. Select more teachers or reduce sessions.</li>)}
          </ul>
        )}

        {step === 1 && (<>
        <div className="sm-modal-section-label" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span>Classes to generate for{selectedClassIds.length > 0 && <span className="sm-subtle" style={{ textTransform: "none", letterSpacing: 0 }}> · {selectedClassIds.length} selected</span>}</span>
          <button
            type="button"
            className="sm-link-btn"
            onClick={() => setSelectedClassIds(selectedClassIds.length === sortedClasses.length ? [] : sortedClasses.map((c) => c.id))}
          >
            {selectedClassIds.length === sortedClasses.length ? "Clear all" : "Select all"}
          </button>
        </div>
        <div className="sm-chips">
          {sortedClasses.map((c) => {
            const on = selectedClassIds.includes(c.id);
            return (
              <button
                type="button"
                key={c.id}
                className={`sm-chip-toggle${on ? " is-on" : ""}`}
                onClick={() => toggleClass(c.id)}
              >
                {on && <Check size={13} />} Year {c.year} — {c.name}
              </button>
            );
          })}
        </div>

        <label className="sm-check-item" style={{ marginTop: 14 }}>
          <input type="checkbox" checked={replaceExisting} onChange={(e) => setReplaceExisting(e.target.checked)} />
          Replace existing timetable entries for the selected classes
        </label>
        {!replaceExisting && (
          <p className="sm-subtle" style={{ fontSize: 12, margin: "4px 0 0 23px" }}>
            Existing entries will be kept and worked around — occupied slots and busy teachers stay untouched.
          </p>
        )}

        <div className="sm-modal-section-label">Effort</div>
        <div className="tt-seg" role="group" aria-label="Effort">
          <button type="button" className={effort === "standard" ? "is-on" : ""} onClick={() => setEffort("standard")}>Standard (fast)</button>
          <button type="button" className={effort === "thorough" ? "is-on" : ""} onClick={() => setEffort("thorough")}>Thorough (more attempts)</button>
        </div>
        {(data.timetable || []).some((t) => t.locked) && <p className="sm-subtle" style={{ fontSize: 12.5 }}><Lock size={12} style={{ verticalAlign: "-2px" }} /> {(data.timetable || []).filter((t) => t.locked).length} locked lesson(s) will stay exactly where they are.</p>}
        </>)}

        {error && <div className="sm-auth-error" style={{ marginTop: 12 }}><AlertCircle size={14} /> {error}</div>}

        {step === 2 && !result && (
          <div className="sm-gen-result">
            <div className="sm-modal-section-label" style={{ marginTop: 0, paddingTop: 0, borderTop: "none" }}>Ready to generate</div>
            <p style={{ fontSize: 13.5, margin: "0 0 6px" }}>{plan.length} subjects · {totalPerWeek} periods/class/week · {selectedClassIds.length} class{selectedClassIds.length === 1 ? "" : "es"} · {rules.days.length} days × {activePeriodIds(rules).length} periods</p>
            <p className="sm-subtle" style={{ fontSize: 12.5, margin: 0 }}>Rules applied: {rules.maxConsecutive ? `max ${rules.maxConsecutive} back-to-back` : "no back-to-back limit"}, {rules.maxPerDay ? `max ${rules.maxPerDay}/day per teacher` : "no daily limit"}, {Object.values(rules.teacherUnavailable).reduce((n, a) => n + a.length, 0)} time-off slot(s), {rules.rooms.length} room(s)/lab(s). {onRules && <button type="button" className="sm-link-btn" onClick={onRules}>Edit rules</button>}</p>
          </div>
        )}
        {step === 2 && result && (
          <div className="sm-gen-result">
            <div className="sm-modal-section-label" style={{ marginTop: 0, paddingTop: 0, borderTop: "none" }}>Result preview</div>
            <p style={{ fontSize: 13.5, margin: "0 0 6px" }}>
              <CheckCircle2 size={14} style={{ verticalAlign: "-2px", color: "var(--sage)" }} />{" "}
              <strong>{result.entries.length}</strong> lessons scheduled across <strong>{selectedClassIds.length}</strong> class{selectedClassIds.length === 1 ? "" : "es"} — no clashes (class, teacher, room, time-off).
            </p>
            {result.unplaced.length > 0 ? (
              <>
                <p style={{ fontSize: 13, margin: 0, color: "var(--rust)" }}><AlertCircle size={14} style={{ verticalAlign: "-2px" }} /> {result.unplaced.length} lesson{result.unplaced.length === 1 ? "" : "s"} could not be placed. Why, and what to do:</p>
                <ul className="tt-unplaced">{result.unplaced.slice(0, 12).map((u, i) => <li key={i}>{u.text} <strong>Fix:</strong> {u.advice}</li>)}</ul>
                {result.unplaced.length > 12 && <p className="sm-subtle">…and {result.unplaced.length - 12} more.</p>}
              </>
            ) : (
              <p className="sm-subtle" style={{ fontSize: 12.5, margin: 0 }}>Every lesson found a slot. Busiest teacher load: {Math.max(0, ...Object.values(result.teacherLoad))} periods/week.</p>
            )}
          </div>
        )}

        <div className="sm-modal-actions">
          <button className="sm-btn-ghost" type="button" onClick={onClose}>Cancel</button>
          {step > 0 && <button className="sm-btn-ghost" type="button" onClick={() => { setStep(step - 1); setResult(null); }}><ArrowLeft size={14} /> Back</button>}
          {step < 2 && <button className="sm-btn" type="button" onClick={() => setStep(step + 1)}>Next <ArrowRight size={14} /></button>}
          {step === 2 && <button className={result ? "sm-btn-ghost" : "sm-btn"} type="button" onClick={runGenerate}><Wand2 size={14} /> {result ? "Regenerate" : "Generate"}</button>}
          {step === 2 && result && <button className="sm-btn" type="button" onClick={applyResult}><Check size={15} /> Apply timetable</button>}
        </div>
      </div>
    </div>
  );
}
