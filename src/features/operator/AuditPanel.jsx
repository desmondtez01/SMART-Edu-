import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";

/* Every operator action, newest first. Passwords are never recorded. */
export function AuditPanel({ registry }) {
  const log = registry.operatorAudit || [];
  return (
    <Card title="Operator audit trail" eyebrow="Operator · Accountability">
      {log.length === 0 ? <EmptyState text="No operator actions recorded yet." /> : (
        <div className="sm-table-wrap">
          <table className="sm-table">
            <thead><tr><th>When</th><th>Operator</th><th>Action</th><th>School</th><th>Detail</th></tr></thead>
            <tbody>
              {log.map((e) => (
                <tr key={e.id}>
                  <td className="sm-mono" style={{ whiteSpace: "nowrap" }}>{new Date(e.at).toLocaleString()}</td>
                  <td>{e.operatorName}</td>
                  <td><span className="sm-tag">{e.action}</span></td>
                  <td className="sm-mono">{e.schoolId || "—"}</td>
                  <td>{e.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
