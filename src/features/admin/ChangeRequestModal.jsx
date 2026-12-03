import { useState } from "react";
import { AlertCircle, Send, ShieldCheck, X } from "lucide-react";
import { CHANGE_TYPES } from "../../domain/changeRequests";

/* Everything about one student, opened by clicking their name on the roster.
   Keeps the list itself scannable while still giving admins the full picture —
   and this is where class and guardian links are changed after enrolment. */
/* Raise a guardian or class change for manager approval. The reason is
   mandatory — it's what the manager actually judges, and it's what ends up in
   the audit trail. */
export function ChangeRequestModal({ data, student, type, onSubmit, onClose }) {
  const meta = CHANGE_TYPES[type];
  const parents = data.users.filter((u) => u.role === "parent");
  const [guardianIds, setGuardianIds] = useState([...student.parentIds]);
  const [classId, setClassId] = useState(student.classIds[0] || "");
  const [reason, setReason] = useState("");
  const [err, setErr] = useState("");

  const currentClass = student.classIds[0] || "";
  const unchanged =
    type === "guardian"
      ? JSON.stringify([...guardianIds].sort()) === JSON.stringify([...student.parentIds].sort())
      : classId === currentClass;

  const submit = () => {
    setErr("");
    if (unchanged) { setErr("Nothing has changed yet — choose the new value you're requesting."); return; }
    if (type === "guardian" && guardianIds.length === 0) { setErr("A student must have at least one guardian."); return; }
    if (reason.trim().length < 10) { setErr("Give the manager a reason (at least 10 characters) — they need it to make a decision."); return; }
    onSubmit({
      type,
      fromValue: type === "guardian" ? [...student.parentIds] : currentClass,
      toValue: type === "guardian" ? guardianIds : classId,
      reason: reason.trim(),
    });
  };

  const toggleGuardian = (id) =>
    setGuardianIds(guardianIds.includes(id) ? guardianIds.filter((x) => x !== id) : [...guardianIds, id]);

  return (
    <div className="sm-modal-overlay" onClick={onClose}>
      <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460, maxHeight: "88vh", overflowY: "auto" }}>
        <div className="sm-modal-head">
          <h3>Request {meta.short.toLowerCase()} change</h3>
          <button className="sm-icon-btn" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="sm-privacy-note">
          <ShieldCheck size={14} />
          <span>{meta.why} Nothing changes until then.</span>
        </div>

        <p className="sm-subtle" style={{ fontSize: 12.5, marginTop: -4 }}>
          Student: <strong style={{ color: "var(--ink)" }}>{student.name}</strong>
        </p>

        {type === "guardian" ? (
          <>
            <div className="sm-modal-section-label">Requested guardians</div>
            <div className="sm-check-list">
              {parents.map((p) => (
                <label key={p.id} className="sm-check-item">
                  <input type="checkbox" checked={guardianIds.includes(p.id)} onChange={() => toggleGuardian(p.id)} />
                  {p.name}
                  <span className="sm-subtle sm-mono"> ({p.username})</span>
                  {student.parentIds.includes(p.id) && <span className="sm-tag" style={{ marginLeft: 6 }}>Current</span>}
                </label>
              ))}
              {parents.length === 0 && <span className="sm-subtle">No guardian accounts yet — create one on the Parents tab.</span>}
            </div>
          </>
        ) : (
          <>
            <div className="sm-modal-section-label">Requested class</div>
            <label className="sm-field">
              <span>Move to</span>
              <select value={classId} onChange={(e) => setClassId(e.target.value)}>
                <option value="">Unassigned</option>
                {[...data.classes].sort((a, b) => a.year - b.year || a.name.localeCompare(b.name)).map((c) => {
                  const enrolled = data.students.filter((st) => st.id !== student.id && st.classIds.includes(c.id)).length;
                  const left = c.capacity - enrolled;
                  const isCurrent = c.id === currentClass;
                  return (
                    <option key={c.id} value={c.id} disabled={!isCurrent && left <= 0}>
                      Year {c.year} — {c.name}{isCurrent ? " (current)" : left <= 0 ? " (Full)" : ` (${left} left)`}
                    </option>
                  );
                })}
              </select>
            </label>
          </>
        )}

        <label className="sm-field" style={{ marginTop: 14 }}>
          <span>Reason for the change <span className="sm-subtle">(the manager will read this)</span></span>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={type === "guardian"
              ? "e.g. Custody transferred to the father following a court order dated 12 June; documents held in the office."
              : "e.g. Parents requested a move to 7B to be with their sibling; 7B has space and the year head agrees."}
          />
        </label>

        {err && <div className="sm-auth-error" style={{ marginTop: 10 }}><AlertCircle size={14} /> {err}</div>}

        <div className="sm-modal-actions">
          <button className="sm-btn-ghost" type="button" onClick={onClose}>Cancel</button>
          <button className="sm-btn" type="button" onClick={submit}><Send size={15} /> Send for approval</button>
        </div>
      </div>
    </div>
  );
}
