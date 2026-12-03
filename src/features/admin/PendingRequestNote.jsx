import { ChevronRight, Clock3 } from "lucide-react";
import { CHANGE_STATUS_META, describeChange } from "../../domain/changeRequests";

/* Shows an admin the state of a request they've raised, on the record itself. */
export function PendingRequestNote({ data, req, onCancel }) {
  const { from, to } = describeChange(data, req);
  return (
    <div className="sm-pending-note">
      <div className="sm-pending-head">
        <span className="sm-status-dot" style={{ "--chip": CHANGE_STATUS_META.pending.color }}>
          <Clock3 size={11} /> {CHANGE_STATUS_META.pending.label}
        </span>
        <button className="sm-link-btn" onClick={onCancel}>Withdraw</button>
      </div>
      <div style={{ fontSize: 12.5, marginTop: 5 }}>
        <span className="sm-subtle">{from}</span>
        <ChevronRight size={12} style={{ verticalAlign: "-2px", margin: "0 3px" }} />
        <strong>{to}</strong>
      </div>
      <div className="sm-subtle" style={{ fontSize: 11.5, marginTop: 4 }}>Reason: {req.reason}</div>
      <div className="sm-subtle" style={{ fontSize: 11.5 }}>A manager needs to approve this before it takes effect.</div>
    </div>
  );
}
