import { useState } from "react";
import { AlertCircle, Check, ChevronRight, CircleDot, X } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { CHANGE_STATUS_META, CHANGE_TYPES, applyChangeRequest, describeChange } from "../../domain/changeRequests";
import { timeAgo } from "../../lib/dates";

/* Read-only, append-only audit trail. There is intentionally no delete or edit
   control anywhere in this view — the log can only be read, filtered, and
   exported. Visible to managers only (enforced by role routing). */
/* The manager's approval queue. Guardian and class changes land here rather
   than being applied by the admin who raised them — the manager is the second
   pair of eyes, so this is the only place those changes can actually happen. */
export function ManagerApprovals({ data, persist, user }) {
  const [note, setNote] = useState({});
  const [err, setErr] = useState("");

  const requests = [...(data.changeRequests || [])].sort((a, b) => {
    if (a.status !== b.status) return a.status === "pending" ? -1 : 1;
    return (b.requestedAt || "").localeCompare(a.requestedAt || "");
  });
  const pending = requests.filter((r) => r.status === "pending");
  const decided = requests.filter((r) => r.status !== "pending").slice(0, 12);

  const decide = (req, status) => {
    setErr("");
    const now = new Date().toISOString();
    const stamp = (d) => ({
      ...d,
      changeRequests: (d.changeRequests || []).map((r) =>
        r.id === req.id
          ? { ...r, status, decidedBy: user.id, decidedAt: now, decisionNote: (note[req.id] || "").trim() }
          : r
      ),
    });

    if (status === "approved") {
      const applied = applyChangeRequest(data, { ...req, decidedBy: user.id, decidedByName: user.name });
      if (applied === null) {
        setErr("That class is now full — it filled up while this request was waiting. Reject it and ask for a different class.");
        return;
      }
      persist(stamp(applied));
    } else {
      persist(stamp(data));
    }
    setNote({ ...note, [req.id]: "" });
  };

  const Row = ({ req, showActions }) => {
    const student = data.students.find((s) => s.id === req.studentId);
    const requester = data.users.find((u) => u.id === req.requestedBy);
    const decider = data.users.find((u) => u.id === req.decidedBy);
    const meta = CHANGE_TYPES[req.type] || CHANGE_TYPES.class;
    const statusMeta = CHANGE_STATUS_META[req.status];
    const { from, to } = describeChange(data, req);
    return (
      <li className={`sm-approval${showActions ? " is-pending" : ""}`}>
        <div className="sm-approval-head">
          <div>
            <span className="sm-tag">{meta.short}</span>{" "}
            <strong>{meta.system ? (req.type === "einvoice" ? "e-Invoice settings" : "System-wide") : (student?.name || "Unknown student")}</strong>
          </div>
          <span className="sm-status-dot" style={{ "--chip": statusMeta.color }}>
            <CircleDot size={10} /> {statusMeta.label}
          </span>
        </div>

        <div className="sm-approval-change">
          <span className="sm-subtle">{from}</span>
          <ChevronRight size={14} />
          <strong>{to}</strong>
        </div>

        <div className="sm-approval-reason">“{req.reason}”</div>
        <div className="sm-subtle" style={{ fontSize: 11.5 }}>
          Requested by {requester?.name || "Unknown"} · {timeAgo(req.requestedAt)}
          {req.decidedAt && <> · {req.status} by {decider?.name || "Unknown"} {timeAgo(req.decidedAt)}</>}
        </div>
        {req.decisionNote && <div className="sm-subtle" style={{ fontSize: 11.5, marginTop: 3 }}>Note: {req.decisionNote}</div>}

        {showActions && (
          <div className="sm-approval-actions">
            <input
              value={note[req.id] || ""}
              onChange={(e) => setNote({ ...note, [req.id]: e.target.value })}
              placeholder="Add a note (optional)"
            />
            <button className="sm-btn-ghost" style={{ color: "var(--rust)", borderColor: "var(--rust)" }} onClick={() => decide(req, "rejected")}>
              <X size={14} /> Reject
            </button>
            <button className="sm-btn" onClick={() => decide(req, "approved")}>
              <Check size={15} /> Approve
            </button>
          </div>
        )}
      </li>
    );
  };

  return (
    <>
      <Card title="Awaiting your approval" eyebrow={`Manager · ${pending.length} pending`}>
        <p className="sm-subtle" style={{ marginTop: -6, marginBottom: 12 }}>
          Guardian links, class placements and e-Invoice settings can only be changed with your approval. Administrators raise the request and give a reason; approving it applies the change immediately and records it in the log.
        </p>
        {err && <div className="sm-auth-error" style={{ marginBottom: 12 }}><AlertCircle size={14} /> {err}</div>}
        {pending.length === 0 ? (
          <EmptyState text="Nothing waiting on you right now." />
        ) : (
          <ul className="sm-approval-list">
            {pending.map((r) => <Row key={r.id} req={r} showActions />)}
          </ul>
        )}
      </Card>

      {decided.length > 0 && (
        <Card title="Recent decisions" eyebrow="Manager · History">
          <ul className="sm-approval-list">
            {decided.map((r) => <Row key={r.id} req={r} showActions={false} />)}
          </ul>
        </Card>
      )}
    </>
  );
}
