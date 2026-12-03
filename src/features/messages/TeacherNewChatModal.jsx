import { useState } from "react";
import { AlertCircle, Send, X } from "lucide-react";

/* Teacher's direct line to the office. */
export function TeacherNewChatModal({ data, user, onSend, onClose }) {
  const myClassIds = data.classes.filter((c) => c.homeroomTeacherId === user.id).map((c) => c.id);
  const myStudents = data.students.filter((s) => s.classIds.some((cid) => myClassIds.includes(cid)));
  const [studentId, setStudentId] = useState("");
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  const submit = () => {
    if (!text.trim()) { setError("Write a message to send."); return; }
    onSend({ studentId, subject, firstText: text });
  };

  return (
    <div className="sm-modal-overlay" onClick={onClose}>
      <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 430 }}>
        <div className="sm-modal-head">
          <h3>Message the office</h3>
          <button className="sm-icon-btn" onClick={onClose}><X size={16} /></button>
        </div>
        <p className="sm-subtle" style={{ marginTop: -4, marginBottom: 12, fontSize: 12.5 }}>
          This goes straight to the school office. If it turns out a parent needs to be involved, the office can connect them into this same conversation.
        </p>
        {myStudents.length > 0 && (
          <label className="sm-field">
            <span>About a student <span className="sm-subtle">(optional)</span></span>
            <select value={studentId} onChange={(e) => setStudentId(e.target.value)}>
              <option value="">Not about a specific student</option>
              {myStudents.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        )}
        <label className="sm-field" style={{ marginTop: 12 }}>
          <span>Subject <span className="sm-subtle">(optional)</span></span>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Concern about attendance" />
        </label>
        <label className="sm-field" style={{ marginTop: 12 }}>
          <span>Message</span>
          <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write your message…" />
        </label>
        {error && <div className="sm-auth-error" style={{ marginTop: 10 }}><AlertCircle size={14} /> {error}</div>}
        <div className="sm-modal-actions">
          <button className="sm-btn-ghost" type="button" onClick={onClose}>Cancel</button>
          <button className="sm-btn" type="button" onClick={submit}><Send size={15} /> Send</button>
        </div>
      </div>
    </div>
  );
}
