import { useState } from "react";
import { AlertCircle, Check, Search, Send, X } from "lucide-react";
import { EmptyState } from "../../components/ui/EmptyState";
import { ROLE_META } from "../../config/roles";

/* Admin picks anyone in the school to start a chat with — parents or teachers,
   searchable by name (and by the parent's children, so "Khan" finds Aisha's
   guardian). Choosing a teacher opens a staff chat; a parent opens a normal
   parent conversation, skipping the bot since a human started it. */
export function AdminNewChatModal({ data, onSend, onClose }) {
  const [tab, setTab] = useState("parent");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState(null); // user object
  const [studentId, setStudentId] = useState("");
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  const pool = data.users.filter((u) => u.role === tab);
  const kidsOf = (parentId) => data.students.filter((s) => s.parentIds.includes(parentId));

  const results = pool.filter((u) => {
    if (!q.trim()) return true;
    const hay = [u.name, u.email || "", ...(tab === "parent" ? kidsOf(u.id).map((k) => k.name) : (u.subjects || []))].join(" ").toLowerCase();
    return hay.includes(q.trim().toLowerCase());
  }).slice(0, 8);

  const pick = (u) => {
    setPicked(u);
    setError("");
    if (u.role === "parent") {
      const kids = kidsOf(u.id);
      setStudentId(kids[0]?.id || "");
    } else setStudentId("");
  };

  const submit = () => {
    if (!picked) { setError("Choose who you'd like to message."); return; }
    if (!text.trim()) { setError("Write a message to send."); return; }
    onSend({ targetId: picked.id, targetRole: picked.role, studentId, subject, firstText: text });
  };

  const pickedKids = picked && picked.role === "parent" ? kidsOf(picked.id) : [];

  return (
    <div className="sm-modal-overlay" onClick={onClose}>
      <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460, maxHeight: "88vh", overflowY: "auto" }}>
        <div className="sm-modal-head">
          <h3>New chat</h3>
          <button className="sm-icon-btn" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="sm-chips" style={{ marginBottom: 12 }}>
          {["parent", "teacher"].map((r) => (
            <button
              key={r}
              type="button"
              className={`sm-chip-toggle${tab === r ? " is-on" : ""}`}
              onClick={() => { setTab(r); setPicked(null); setQ(""); }}
            >
              {tab === r && <Check size={13} />} {r === "parent" ? "Parents" : "Teachers"}
            </button>
          ))}
        </div>

        {picked ? (
          <div className="sm-picked-row">
            <div>
              <strong>{picked.name}</strong>
              <div className="sm-subtle" style={{ fontSize: 12 }}>
                {picked.role === "parent"
                  ? (kidsOf(picked.id).map((k) => k.name).join(", ") || "No children linked")
                  : ((picked.subjects || []).join(", ") || picked.title)}
              </div>
            </div>
            <button className="sm-link-btn" onClick={() => setPicked(null)}>Change</button>
          </div>
        ) : (
          <>
            <div className="sm-input-icon" style={{ marginBottom: 8 }}>
              <Search size={15} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tab === "parent" ? "Search parents or their children…" : "Search teachers or subjects…"} autoFocus />
            </div>
            <ul className="sm-pick-list">
              {results.map((u) => (
                <li key={u.id} onClick={() => pick(u)}>
                  <span className="sm-avatar sm-avatar-sm" style={{ "--chip": ROLE_META[u.role]?.color }}>
                    {u.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
                  </span>
                  <div>
                    <div style={{ fontWeight: 500, fontSize: 13.5 }}>{u.name}</div>
                    <div className="sm-subtle" style={{ fontSize: 11.5 }}>
                      {u.role === "parent"
                        ? (kidsOf(u.id).map((k) => k.name).join(", ") || "No children linked")
                        : ((u.subjects || []).join(", ") || u.title)}
                    </div>
                  </div>
                </li>
              ))}
              {results.length === 0 && <EmptyState text="No matches." />}
            </ul>
          </>
        )}

        {picked && (
          <>
            {picked.role === "parent" && pickedKids.length > 0 && (
              <label className="sm-field" style={{ marginTop: 12 }}>
                <span>About which student?</span>
                <select value={studentId} onChange={(e) => setStudentId(e.target.value)}>
                  {pickedKids.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                </select>
              </label>
            )}
            <label className="sm-field" style={{ marginTop: 12 }}>
              <span>Subject <span className="sm-subtle">(optional)</span></span>
              <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={picked.role === "teacher" ? "e.g. Cover for Friday" : "e.g. Upcoming parent evening"} />
            </label>
            <label className="sm-field" style={{ marginTop: 12 }}>
              <span>Message</span>
              <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write your message…" />
            </label>
          </>
        )}

        {error && <div className="sm-auth-error" style={{ marginTop: 10 }}><AlertCircle size={14} /> {error}</div>}
        <div className="sm-modal-actions">
          <button className="sm-btn-ghost" type="button" onClick={onClose}>Cancel</button>
          <button className="sm-btn" type="button" onClick={submit} disabled={!picked}><Send size={15} /> Send</button>
        </div>
      </div>
    </div>
  );
}
