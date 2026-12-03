import { useState } from "react";
import { AlertCircle, Check, Megaphone, Trash2 } from "lucide-react";
import { useDeleteGuard } from "../../../components/DeleteGuard";
import { Card } from "../../../components/ui/Card";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ANNOUNCEMENT_AUDIENCES, announcementVisibleTo, audienceLabel } from "../../../domain/announcements";
import { fmtDate, todayISO } from "../../../lib/dates";
import { uid } from "../../../lib/ids";

export function AdminAnnouncementsTab({ data, persist, user }) {
  const { requestDelete } = useDeleteGuard();

  const [newAnn, setNewAnn] = useState({ title: "", body: "", audience: "all" });

  const [annError, setAnnError] = useState("");

  // Announcements are attributed to whoever posted them.
  const adminId = user?.id || "u-admin1";

  const postAnnouncement = () => {
    setAnnError("");
    if (!newAnn.title.trim()) { setAnnError("Give the announcement a title."); return; }
    const n = {
      id: uid("n"),
      authorId: adminId,
      audience: newAnn.audience,
      title: newAnn.title.trim(),
      body: newAnn.body.trim(),
      date: todayISO(),
    };
    persist({ ...data, announcements: [n, ...data.announcements] });
    setNewAnn({ title: "", body: "", audience: "all" });
  };

  const removeAnnouncement = (id) => {
    persist({ ...data, announcements: data.announcements.filter((n) => n.id !== id) });
  };

  const audienceMeta = ANNOUNCEMENT_AUDIENCES[newAnn.audience] || ANNOUNCEMENT_AUDIENCES.all;
  // Rough count of who this will actually land in front of.
  const reach = data.users
    .filter((u) => u.role !== "admin" && u.role !== "manager")
    .filter((u) => announcementVisibleTo(data, { audience: newAnn.audience }, u)).length;

  return (
    <Card title="Announcements" eyebrow="Admin · Notices">
      <div className="sm-modal-section-label" style={{ marginTop: 0, paddingTop: 0, borderTop: "none" }}>Who should see this?</div>
      <div className="sm-chips">
        {Object.entries(ANNOUNCEMENT_AUDIENCES).map(([key, meta]) => (
          <button
            key={key}
            type="button"
            className={`sm-chip-toggle${newAnn.audience === key ? " is-on" : ""}`}
            onClick={() => setNewAnn({ ...newAnn, audience: key })}
          >
            {newAnn.audience === key && <Check size={13} />} {meta.label}
          </button>
        ))}
      </div>
      <p className="sm-subtle" style={{ fontSize: 12, margin: "8px 0 0" }}>
        {audienceMeta.desc}
        {reach > 0 && <> · <strong>{reach}</strong> account{reach === 1 ? "" : "s"} will receive it</>}
      </p>

      <div className="sm-form-col" style={{ marginTop: 14 }}>
        <input placeholder="Title" value={newAnn.title} onChange={(e) => setNewAnn({ ...newAnn, title: e.target.value })} />
        <textarea placeholder="Message" rows={3} value={newAnn.body} onChange={(e) => setNewAnn({ ...newAnn, body: e.target.value })} />
        {annError && <div className="sm-auth-error"><AlertCircle size={14} /> {annError}</div>}
        <button className="sm-btn" style={{ alignSelf: "flex-start" }} onClick={postAnnouncement}>
          <Megaphone size={15} /> Post to {audienceMeta.short.toLowerCase()}
        </button>
      </div>

      <div className="sm-modal-section-label">Posted</div>
      <ul className="sm-ann-list">
        {[...data.announcements].sort((a, b) => (b.date || "").localeCompare(a.date || "")).map((n) => {
          const author = data.users.find((u) => u.id === n.authorId);
          return (
            <li key={n.id} className="sm-ann-item">
              <div className="sm-ann-mini-head">
                <strong>{n.title}</strong>
                <div className="sm-inline-controls">
                  <span className={`sm-tag${n.audience === "all" ? "" : " sm-tag-exam"}`}>{audienceLabel(data, n.audience)}</span>
                  <button className="sm-icon-btn" onClick={() => requestDelete({ label: `announcement "${n.title}"`, onConfirm: () => removeAnnouncement(n.id) })} title="Delete"><Trash2 size={14} /></button>
                </div>
              </div>
              <div className="sm-subtle" style={{ fontSize: 12.5, margin: "3px 0" }}>{n.body}</div>
              <div className="sm-subtle" style={{ fontSize: 11 }}>{author?.name || "Unknown"} · {fmtDate(n.date)}</div>
            </li>
          );
        })}
        {data.announcements.length === 0 && <EmptyState text="No announcements posted yet." />}
      </ul>
    </Card>
  );
}
