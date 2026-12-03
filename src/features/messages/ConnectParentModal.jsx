import { useState } from "react";
import { ArrowRightLeft, Check, Search, ShieldCheck, X } from "lucide-react";
import { EmptyState } from "../../components/ui/EmptyState";

/* Admin opens a fresh parent conversation on the teacher's behalf. The staff
   chat it was launched from stays private — nothing said there is carried
   across. */
export function ConnectParentModal({ data, teacherName, defaultStudentId, onConnect, onClose }) {
  const [q, setQ] = useState("");
  const [studentId, setStudentId] = useState(defaultStudentId || "");
  const [opening, setOpening] = useState("");

  const rows = data.students
    .filter((s) => s.parentIds.length > 0)
    .map((s) => ({ s, parents: s.parentIds.map((pid) => data.users.find((u) => u.id === pid)).filter(Boolean) }))
    .filter(({ s, parents }) => {
      if (!q.trim()) return true;
      const hay = [s.name, ...parents.map((p) => p.name)].join(" ").toLowerCase();
      return hay.includes(q.trim().toLowerCase());
    })
    .slice(0, 8);

  const chosen = data.students.find((s) => s.id === studentId);
  const chosenParent = chosen ? data.users.find((u) => u.id === chosen.parentIds[0]) : null;

  return (
    <div className="sm-modal-overlay" onClick={onClose}>
      <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440, maxHeight: "88vh", overflowY: "auto" }}>
        <div className="sm-modal-head">
          <h3>Connect a parent</h3>
          <button className="sm-icon-btn" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="sm-privacy-note">
          <ShieldCheck size={14} />
          <span>
            This opens a <strong>new, empty</strong> conversation between {teacherName || "the teacher"} and the parent.
            Everything said in this staff chat stays private — the parent will not see any of it.
          </span>
        </div>

        <div className="sm-input-icon" style={{ marginBottom: 8 }}>
          <Search size={15} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by student or guardian…" autoFocus />
        </div>
        <ul className="sm-pick-list">
          {rows.map(({ s, parents }) => (
            <li key={s.id} onClick={() => setStudentId(s.id)} className={studentId === s.id ? "is-picked" : ""}>
              <span className="sm-avatar sm-avatar-sm" style={{ "--chip": "var(--gold)" }}>
                {s.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
              </span>
              <div>
                <div style={{ fontWeight: 500, fontSize: 13.5 }}>{s.name}</div>
                <div className="sm-subtle" style={{ fontSize: 11.5 }}>{parents.map((p) => p.name).join(", ")}</div>
              </div>
              {studentId === s.id && <Check size={15} style={{ marginLeft: "auto", color: "var(--sage)" }} />}
            </li>
          ))}
          {rows.length === 0 && <EmptyState text="No matching students with a linked guardian." />}
        </ul>

        {chosenParent && (
          <label className="sm-field" style={{ marginTop: 12 }}>
            <span>Opening message <span className="sm-subtle">(optional — sent as {teacherName || "the teacher"})</span></span>
            <textarea rows={3} value={opening} onChange={(e) => setOpening(e.target.value)} placeholder={`e.g. Hello, I'd like to discuss ${chosen?.name.split(" ")[0] || "your child"}'s progress…`} />
          </label>
        )}

        <div className="sm-modal-actions">
          <button className="sm-btn-ghost" type="button" onClick={onClose}>Cancel</button>
          <button
            className="sm-btn"
            type="button"
            disabled={!chosenParent}
            onClick={() => onConnect(chosenParent.id, studentId, opening)}
          >
            <ArrowRightLeft size={15} /> Open chat with {chosenParent ? chosenParent.name.split(" ")[0] : "parent"}
          </button>
        </div>
      </div>
    </div>
  );
}
