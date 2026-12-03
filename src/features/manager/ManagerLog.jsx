import { useState } from "react";
import { FileText, Search, ShieldAlert } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { ROLE_META } from "../../config/roles";
import { AUDIT_ACTION_META } from "../../domain/audit";
import { todayISO } from "../../lib/dates";

export function ManagerLog({ data, user }) {
  const [q, setQ] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [actorFilter, setActorFilter] = useState("all");

  if (user.role !== "manager") {
    return <Card title="Log" eyebrow="Restricted"><EmptyState text="Only managers can view the change log." /></Card>;
  }

  const log = data.auditLog || [];
  const actors = [...new Set(log.map((e) => e.actorName))].sort();

  const filtered = log.filter((e) => {
    if (actionFilter !== "all" && e.action !== actionFilter) return false;
    if (actorFilter !== "all" && e.actorName !== actorFilter) return false;
    if (q.trim()) {
      const hay = `${e.actorName} ${e.entity} ${e.detail} ${(e.fields || []).join(" ")}`.toLowerCase();
      if (!hay.includes(q.trim().toLowerCase())) return false;
    }
    return true;
  });

  const fmtWhen = (iso) => {
    const d = new Date(iso);
    return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
  };

  const exportCsv = () => {
    const header = ["Timestamp", "Actor", "Role", "Action", "Entity", "Detail", "Fields"];
    const rows = filtered.map((e) => [
      new Date(e.at).toISOString(), e.actorName, e.actorRole, e.action, e.entity, e.detail, (e.fields || []).join("; "),
    ]);
    const csv = [header, ...rows].map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `audit-log-${todayISO()}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card
      title="Change log"
      eyebrow="Manager · Audit trail (read-only)"
      right={<button className="sm-btn-ghost" onClick={exportCsv}><FileText size={14} /> Export CSV</button>}
    >
      <div className="sm-log-note">
        <ShieldAlert size={14} /> This is a permanent, append-only record of every change made in the system. Entries can't be edited or deleted by anyone — including managers.
      </div>

      <div className="sm-inline-controls" style={{ marginBottom: 14, flexWrap: "wrap" }}>
        <div className="sm-input-icon" style={{ minWidth: 200 }}>
          <Search size={15} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search log…" />
        </div>
        <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)}>
          <option value="all">All actions</option>
          <option value="created">Created</option>
          <option value="updated">Updated</option>
          <option value="deleted">Deleted</option>
        </select>
        <select value={actorFilter} onChange={(e) => setActorFilter(e.target.value)}>
          <option value="all">All accounts</option>
          {actors.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <span className="sm-subtle">{filtered.length} of {log.length}</span>
      </div>

      <table className="sm-table">
        <thead><tr><th>When</th><th>Who</th><th>Action</th><th>What</th></tr></thead>
        <tbody>
          {filtered.map((e) => {
            const meta = AUDIT_ACTION_META[e.action] || { label: e.action, color: "var(--ink-soft)" };
            const roleMeta = ROLE_META[e.actorRole];
            return (
              <tr key={e.id}>
                <td className="sm-mono" style={{ fontSize: 12, whiteSpace: "nowrap" }}>{fmtWhen(e.at)}</td>
                <td>
                  <div style={{ fontWeight: 500 }}>{e.actorName}</div>
                  <div className="sm-subtle" style={{ fontSize: 11 }}>{roleMeta?.label || e.actorRole}</div>
                </td>
                <td><span className="sm-log-badge" style={{ "--chip": meta.color }}>{meta.label}</span></td>
                <td>
                  <span>{e.entity}: <strong>{e.detail}</strong></span>
                  {e.action === "updated" && e.fields && e.fields.length > 0 && (
                    <div className="sm-subtle" style={{ fontSize: 11, marginTop: 2 }}>changed: {e.fields.join(", ")}</div>
                  )}
                </td>
              </tr>
            );
          })}
          {filtered.length === 0 && <tr><td colSpan={4}><EmptyState text={log.length === 0 ? "No changes have been logged yet." : "No entries match your filters."} /></td></tr>}
        </tbody>
      </table>
    </Card>
  );
}
