import { EmptyState } from "../../components/ui/EmptyState";
import { audienceLabel } from "../../domain/announcements";
import { fmtDate } from "../../lib/dates";

export function AnnouncementList({ items, users, data }) {
  if (items.length === 0) return <EmptyState text="No announcements yet." />;
  return (
    <ul className="sm-ann-list">
      {items.map((n) => (
        <li key={n.id} className="sm-ann">
          <div className="sm-ann-head">
            <strong>{n.title}</strong>
            <div className="sm-inline-controls">
              {data && <span className="sm-tag">{audienceLabel(data, n.audience)}</span>}
              <span className="sm-mono sm-subtle">{fmtDate(n.date)}</span>
            </div>
          </div>
          <p>{n.body}</p>
          <span className="sm-subtle">— {users.find((u) => u.id === n.authorId)?.name || "Staff"}</span>
        </li>
      ))}
    </ul>
  );
}
