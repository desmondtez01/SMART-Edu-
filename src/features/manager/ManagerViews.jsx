import { useDeleteGuard } from "../../components/DeleteGuard";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { Dashboard } from "../overview/Dashboard";
import { LoadSampleCard } from "./LoadSampleCard";
import { ManagerAdminsView } from "./ManagerAdminsView";
import { ManagerStaffView } from "./ManagerStaffView";
import { todayISO } from "../../lib/dates";

export function ManagerViews({ tab, data, persist, user, setTab }) {
  const { requestDelete } = useDeleteGuard();

  if (tab === "overview") {
    const log = data.auditLog || [];
    const today = todayISO();
    const todays = log.filter((e) => (e.at || "").slice(0, 10) === today);
    const byActor = {};
    log.forEach((e) => { byActor[e.actorName] = (byActor[e.actorName] || 0) + 1; });
    const topActors = Object.entries(byActor).sort((a, b) => b[1] - a[1]).slice(0, 4);
    return (
      <>
      <LoadSampleCard data={data} persist={persist} />
      <Dashboard data={data} user={user} setTab={setTab} />
      <div className="sm-grid">
        <Card title="Total changes logged" eyebrow="Manager · Audit">
          <div className="sm-big-stat">{log.length}</div>
          <div className="sm-subtle">tracked edits since records began</div>
        </Card>
        <Card title="Changes today" eyebrow="Manager · Audit">
          <div className="sm-big-stat">{todays.length}</div>
          <div className="sm-subtle">edits recorded today</div>
        </Card>
        <Card title="Most active accounts" eyebrow="Manager · Audit">
          {topActors.length === 0 ? <EmptyState text="No activity yet." /> : (
            <ul className="sm-mini-list">
              {topActors.map(([name, n]) => (
                <li key={name}><span>{name}</span><span className="sm-mono">{n}</span></li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      </>
    );
  }

  if (tab === "admins") {
    return <ManagerAdminsView data={data} persist={persist} />;
  }

  if (tab === "staff") {
    return <ManagerStaffView data={data} persist={persist} requestDelete={requestDelete} />;
  }

  return null;
}
