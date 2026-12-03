import { useEffect } from "react";
import { LockKeyhole, Printer, RotateCcw, X } from "lucide-react";
import { EmptyState } from "../../components/ui/EmptyState";
import { activityMatchesStudent, termsLabel, yearsLabel } from "../../domain/activities";
import { studentYear } from "../../domain/students";

/* The guard lives in a wrapper so the body below can call hooks unconditionally —
   activity can vanish mid-session (e.g. deleted elsewhere and picked up by polling). */
export function ActivityRosterModal(props) {
  if (!props.activity) return null;
  return <ActivityRosterModalBody {...props} />;
}

function ActivityRosterModalBody({ data, activity, category, enrollments, onSetStatus, onUnlock, onPrint, onClose }) {
  const actEnrollments = enrollments.filter((e) => e.activityId === activity.id);
  const eligibleStudents = data.students.filter((s) => activityMatchesStudent(activity, studentYear(data, s)));
  const joinedStudents = eligibleStudents
    .map((s) => ({ student: s, enr: actEnrollments.find((e) => e.studentId === s.id) }))
    .filter((row) => row.enr?.status === "joining");
  const notYetJoined = eligibleStudents.filter((s) => !joinedStudents.some((r) => r.student.id === s.id));

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="sm-modal-overlay" onClick={onClose}>
      <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 640 }}>
        <div className="sm-modal-head">
          <h3>{activity.title}</h3>
          <button className="sm-icon-btn" onClick={onClose}><X size={16} /></button>
        </div>
        <p className="sm-subtle" style={{ marginTop: -6, marginBottom: 14 }}>
          {yearsLabel(activity)} · {termsLabel(activity)} · {joinedStudents.length} joining{activity.capacity ? ` / ${activity.capacity}` : ""}
        </p>

        <div className="sm-roster-toolbar">
          <div className="sm-form-row" style={{ marginBottom: 0 }}>
            <select value="" onChange={(e) => { if (e.target.value) onSetStatus(category, activity.id, e.target.value, "joining"); }}>
              <option value="">+ Add a student to this {category === "trip" ? "trip" : "club"}…</option>
              {notYetJoined.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
          <button className="sm-btn-ghost" onClick={() => onPrint(joinedStudents)} disabled={joinedStudents.length === 0}>
            <Printer size={14} /> Print list
          </button>
        </div>

        <div className="sm-roster-modal-scroll">
          <table className="sm-table" style={{ marginTop: 10 }}>
            <thead><tr><th>Student</th><th>Guardian</th><th>Locked</th><th></th></tr></thead>
            <tbody>
              {joinedStudents.map(({ student: s, enr }) => {
                const guardian = s.parentIds.map((pid) => data.users.find((u) => u.id === pid)?.name).filter(Boolean).join(", ") || "—";
                return (
                  <tr key={s.id}>
                    <td>{s.name}</td>
                    <td className="sm-subtle">{guardian}</td>
                    <td>
                      {enr?.confirmed ? <span className="sm-lock-note"><LockKeyhole size={13} /> Confirmed</span> : <span className="sm-subtle">—</span>}
                    </td>
                    <td className="sm-row-actions">
                      {enr?.confirmed && (
                        <button className="sm-icon-btn" onClick={() => onUnlock(enr.id)} title="Unlock so the parent can change their response">
                          <RotateCcw size={14} />
                        </button>
                      )}
                      <button className="sm-icon-btn" onClick={() => onSetStatus(category, activity.id, s.id, "not_joining")} title="Remove from this list">
                        <X size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {joinedStudents.length === 0 && <tr><td colSpan={4}><EmptyState text="No students have joined yet." /></td></tr>}
            </tbody>
          </table>
        </div>
        <p className="sm-subtle" style={{ marginTop: 10, marginBottom: 0 }}>
          {category === "eca"
            ? "Setting a student to \u201cJoining\u201d here automatically releases any other compulsory club they held."
            : "Students may join more than one ASA activity, so adding one here doesn't affect the others."}{" "}
          Once a parent confirms theirs, it locks on the parent portal until you unlock it.
        </p>
      </div>
    </div>
  );
}
