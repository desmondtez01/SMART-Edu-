import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { EmptyState } from "../../components/ui/EmptyState";
import { todayISO } from "../../lib/dates";
import { uid } from "../../lib/ids";

/* Lets an admin enter or correct scores for any assessment directly, the same
   way a teacher would — picks a class, sees the roster, edits scores, saves.
   Unlike the teacher version this isn't limited to the admin's own subjects. */
/* The guard lives in a wrapper so the body below can call hooks unconditionally —
   assessment can vanish mid-session (e.g. deleted elsewhere and picked up by polling). */
export function AdminScoreModal(props) {
  if (!props.assessment) return null;
  return <AdminScoreModalBody {...props} />;
}

function AdminScoreModalBody({ data, persist, assessment, onClose }) {
  const eligibleClasses = data.classes
    .filter((c) => !assessment.years || assessment.years.length === 0 || assessment.years.includes(c.year))
    .sort((a, b) => a.year - b.year || a.name.localeCompare(b.name));
  const [classId, setClassId] = useState(eligibleClasses[0]?.id || "");
  const [scoreDraft, setScoreDraft] = useState({});
  const [savedFlash, setSavedFlash] = useState(false);

  const roster = data.students.filter((s) => s.classIds.includes(classId));

  useEffect(() => {
    const draft = {};
    (data.grades || []).forEach((g) => {
      if (g.classId === classId && g.assessmentId === assessment.id) draft[g.studentId] = String(g.score);
    });
    setScoreDraft(draft);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId, assessment.id]);

  const save = () => {
    const classYear = data.classes.find((c) => c.id === classId)?.year ?? null;
    const others = (data.grades || []).filter((g) => !(g.classId === classId && g.assessmentId === assessment.id));
    const entries = [];
    roster.forEach((s) => {
      const raw = scoreDraft[s.id];
      if (raw === undefined || raw === "") return;
      let score = Number(raw);
      if (Number.isNaN(score)) return;
      score = Math.max(0, Math.min(score, assessment.max));
      entries.push({ id: uid("g"), studentId: s.id, classId, assessmentId: assessment.id, score, year: classYear, date: todayISO() });
    });
    persist({ ...data, grades: [...others, ...entries] });
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1800);
  };

  return (
    <div className="sm-modal-overlay" onClick={onClose}>
      <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
        <div className="sm-modal-head">
          <h3>{assessment.title}</h3>
          <button className="sm-icon-btn" onClick={onClose}><X size={16} /></button>
        </div>
        <p className="sm-subtle" style={{ marginTop: -6, marginBottom: 14 }}>
          {assessment.subject} · {assessment.term} · Max {assessment.max}
        </p>
        <label className="sm-field" style={{ marginBottom: 12 }}>
          <span>Class</span>
          <select value={classId} onChange={(e) => setClassId(e.target.value)}>
            {eligibleClasses.map((c) => <option key={c.id} value={c.id}>{c.name} (Year {c.year})</option>)}
          </select>
        </label>
        {eligibleClasses.length === 0 ? (
          <EmptyState text="No classes match this assessment's year levels yet." />
        ) : (
          <div className="sm-roster-modal-scroll">
            <table className="sm-table">
              <thead><tr><th>Student</th><th>Score</th></tr></thead>
              <tbody>
                {roster.map((s) => (
                  <tr key={s.id}>
                    <td>{s.name}</td>
                    <td>
                      <input
                        type="number" min="0" max={assessment.max}
                        value={scoreDraft[s.id] ?? ""}
                        onChange={(e) => setScoreDraft({ ...scoreDraft, [s.id]: e.target.value })}
                        style={{ width: 80 }} placeholder="—"
                      />
                      <span className="sm-subtle"> / {assessment.max}</span>
                    </td>
                  </tr>
                ))}
                {roster.length === 0 && <tr><td colSpan={2}><EmptyState text="No students in this class." /></td></tr>}
              </tbody>
            </table>
          </div>
        )}
        <div className="sm-modal-actions">
          <button className="sm-btn-ghost" type="button" onClick={onClose}>Close</button>
          <button className="sm-btn" type="button" onClick={save} disabled={roster.length === 0}>
            {savedFlash ? <><Check size={15} /> Saved</> : <>Save scores</>}
          </button>
        </div>
      </div>
    </div>
  );
}
