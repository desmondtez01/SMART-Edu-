import { useEffect, useMemo, useState } from "react";
import { ExternalLink, LogOut, Pause, Play, Plus, RefreshCw, Search, Settings2, X } from "lucide-react";
import { PlanBadge, StatusBadge } from "../../components/ui/PlanBadge";
import { Wordmark } from "../../components/ui/Wordmark";
import { fmtDate, todayISO } from "../../lib/dates";
import { money } from "../../lib/format";
import { startSupportSession } from "../../services/authService";
import { tenantRepository } from "../../services/tenantRepository";
import { PLANS, PLAN_ORDER, SUBSCRIPTION_STATUSES, STATUS_META } from "../../tenancy/plans";
import { evaluateSubscription, renewPatch } from "../../tenancy/subscription";
import { RegisterSchoolForm } from "../onboarding/RegisterSchoolForm";
import { RegistrationSuccess } from "../onboarding/RegistrationSuccess";
import { ManageSchoolModal } from "./ManageSchoolModal";

/* Platform (super-admin) console: every registered school/center, its subscription state and
   usage, with the controls an operator needs. Signing in here uses School ID SKY-HQ. */
export function PlatformConsole({ registry, admin, updateSchool, addSchool, onOpenWorkspace, onSignOut }) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [planFilter, setPlanFilter] = useState("all");
  const [usage, setUsage] = useState({});
  const [managing, setManaging] = useState(null);
  const [registering, setRegistering] = useState(false);
  const [registered, setRegistered] = useState(null);
  const [error, setError] = useState("");

  const ids = registry.schools.map((s) => s.schoolId).join("|");
  useEffect(() => {
    let alive = true;
    (async () => {
      const entries = await Promise.all(registry.schools.map(async (s) => [s.schoolId, await tenantRepository.peekCounts(s.schoolId)]));
      if (alive) setUsage(Object.fromEntries(entries));
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  const rows = useMemo(() => registry.schools.map((s) => ({ school: s, sub: evaluateSubscription(s) })), [registry]);

  const stats = useMemo(() => {
    const count = (fn) => rows.filter(fn).length;
    const mrr = rows.reduce((sum, { school, sub }) => {
      if (sub.status !== "active" || school.plan === "trial") return sum;
      const p = PLANS[school.plan].price;
      return sum + (school.billingCycle === "yearly" ? p.yearly / 12 : p.monthly);
    }, 0);
    return {
      total: rows.length,
      active: count((r) => r.sub.status === "active"),
      trialing: count((r) => r.sub.status === "trialing"),
      attention: count((r) => ["past_due", "suspended", "expired"].includes(r.sub.status)),
      mrr,
    };
  }, [rows]);

  const visible = rows.filter(({ school, sub }) => {
    if (statusFilter !== "all" && sub.status !== statusFilter) return false;
    if (planFilter !== "all" && school.plan !== planFilter) return false;
    const q = query.trim().toLowerCase();
    return !q || school.schoolName.toLowerCase().includes(q) || school.schoolId.toLowerCase().includes(q);
  });

  const open = async (schoolId) => {
    setError("");
    const res = await startSupportSession(registry, schoolId, admin.id);
    if (!res.ok) return setError(res.error);
    onOpenWorkspace(res.session);
  };

  return (
    <div className="sm-platform">
      <header className="sm-topbar">
        <div className="sm-brand"><Wordmark /><span className="sm-workspace-chip">Platform console</span></div>
        <div className="sm-user">
          <span className="sm-user-name">{admin.name}</span>
          <button className="sm-icon-btn" type="button" onClick={onSignOut} title="Sign out"><LogOut size={17} strokeWidth={1.75} /></button>
        </div>
      </header>

      <main className="sm-main">
        <div className="sm-stat-row">
          {[
            ["Schools & centers", stats.total],
            ["Active", stats.active],
            ["On trial", stats.trialing],
            ["Needs attention", stats.attention],
            ["Est. MRR", money(Math.round(stats.mrr))],
          ].map(([label, value]) => (
            <div key={label} className="sm-stat"><div className="sm-stat-value">{value}</div><div className="sm-stat-label">{label}</div></div>
          ))}
        </div>

        <div className="sm-toolbar">
          <div className="sm-input-icon sm-toolbar-search">
            <Search size={15} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name or School ID" aria-label="Search schools" />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
            <option value="all">All statuses</option>
            {SUBSCRIPTION_STATUSES.map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
          </select>
          <select value={planFilter} onChange={(e) => setPlanFilter(e.target.value)} aria-label="Filter by plan">
            <option value="all">All plans</option>
            {PLAN_ORDER.map((p) => <option key={p} value={p}>{PLANS[p].label}</option>)}
          </select>
          <button className="sm-btn" type="button" onClick={() => setRegistering(true)}><Plus size={15} /> Register center</button>
        </div>

        {error && <div className="sm-auth-error" role="alert">{error}</div>}

        <div className="sm-table-wrap">
          <table className="sm-table sm-platform-table">
            <thead>
              <tr><th>School / center</th><th>Plan</th><th>Status</th><th>Valid until</th><th>Seats</th><th aria-label="Actions" /></tr>
            </thead>
            <tbody>
              {visible.map(({ school, sub }) => {
                const u = usage[school.schoolId];
                const suspended = school.subscriptionStatus === "suspended";
                return (
                  <tr key={school.schoolId} data-school={school.schoolId}>
                    <td>
                      <strong>{school.schoolName}</strong>
                      <div className="sm-subtle"><span className="sm-mono">{school.schoolId}</span> · {school.centerType}</div>
                    </td>
                    <td><PlanBadge plan={school.plan} /><div className="sm-subtle">{school.plan === "trial" ? "—" : school.billingCycle}</div></td>
                    <td><StatusBadge status={sub.status} /></td>
                    <td>{fmtDate(school.validUntil)}<div className="sm-subtle">{sub.daysLeft >= 0 ? `${sub.daysLeft} days left` : `${-sub.daysLeft} days ago`}</div></td>
                    <td className="sm-mono">{u ? `${u.students}/${school.seatsLimit}` : "—"} <span className="sm-subtle">students</span></td>
                    <td>
                      <div className="sm-row-actions">
                        <button className="sm-btn-ghost" type="button" onClick={() => open(school.schoolId)} title="Open workspace"><ExternalLink size={14} /> Open</button>
                        <button className="sm-btn-ghost" type="button" onClick={() => setManaging(school)} title="Manage subscription"><Settings2 size={14} /> Manage</button>
                        {suspended ? (
                          <button className="sm-btn-ghost" type="button" onClick={() => updateSchool(school.schoolId, { subscriptionStatus: "active" })}><Play size={14} /> Reactivate</button>
                        ) : (
                          <>
                            {school.plan !== "trial" && (
                              <button className="sm-btn-ghost" type="button" onClick={() => updateSchool(school.schoolId, (s) => renewPatch(s, { plan: s.plan, billingCycle: s.billingCycle }, todayISO()))}><RefreshCw size={14} /> Renew</button>
                            )}
                            <button className="sm-btn-ghost" type="button" onClick={() => updateSchool(school.schoolId, { subscriptionStatus: "suspended" })}><Pause size={14} /> Suspend</button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {visible.length === 0 && <tr><td colSpan={6} className="sm-subtle" style={{ textAlign: "center", padding: 24 }}>No schools match your filters.</td></tr>}
            </tbody>
          </table>
        </div>
      </main>

      {managing && (
        <ManageSchoolModal
          school={managing}
          onClose={() => setManaging(null)}
          onSave={(patch) => { updateSchool(managing.schoolId, patch); setManaging(null); }}
        />
      )}

      {registering && (
        <div className="sm-modal-overlay" onClick={() => !registered && setRegistering(false)}>
          <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 640, maxHeight: "90vh", overflowY: "auto" }}>
            <div className="sm-modal-head">
              <h3>{registered ? "Center registered" : "Register a school or center"}</h3>
              <button className="sm-icon-btn" type="button" onClick={() => { setRegistering(false); setRegistered(null); }} title="Close"><X size={16} /></button>
            </div>
            {registered ? (
              <RegistrationSuccess result={registered} continueLabel="Open workspace" onContinue={() => onOpenWorkspace({ ...registered.session, support: { platformUserId: admin.id } })} />
            ) : (
              <RegisterSchoolForm
                registry={registry}
                submitLabel="Register center"
                onCancel={() => setRegistering(false)}
                onRegistered={async (res) => { await addSchool(res.school); setRegistered(res); }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
