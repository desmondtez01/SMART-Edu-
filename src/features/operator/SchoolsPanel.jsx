import { useEffect, useMemo, useState } from "react";
import { Pause, Play, Plus, RefreshCw, Search, Settings2, X } from "lucide-react";
import { PlanBadge, StatusBadge } from "../../components/ui/PlanBadge";
import { fmtDate, todayISO } from "../../lib/dates";
import { money } from "../../lib/format";
import { tenantRepository } from "../../services/tenantRepository";
import { PLANS, PLAN_ORDER, STATUS_META, SUBSCRIPTION_STATUSES } from "../../tenancy/plans";
import { evaluateSubscription, renewPatch } from "../../tenancy/subscription";
import { RegisterSchoolForm } from "../onboarding/RegisterSchoolForm";
import { RegistrationSuccess } from "../onboarding/RegistrationSuccess";
import { ManageSchoolModal } from "./ManageSchoolModal";

/* All registered schools, their subscription state and the operator's controls over it. */
export function SchoolsPanel({ registry, act, onRegistered }) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [planFilter, setPlanFilter] = useState("all");
  const [usage, setUsage] = useState({});
  const [managing, setManaging] = useState(null);
  const [registering, setRegistering] = useState(false);
  const [registered, setRegistered] = useState(null);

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

  const describe = (patch) => Object.entries(patch).map(([k, v]) => `${k}=${typeof v === "object" ? JSON.stringify(v) : v}`).join(", ");
  const closeRegister = () => { setRegistering(false); setRegistered(null); };

  return (
    <>
      <div className="sm-stat-row">
        {[["Schools & centers", stats.total], ["Active", stats.active], ["On trial", stats.trialing], ["Needs attention", stats.attention], ["Est. MRR", money(Math.round(stats.mrr))]].map(([label, value]) => (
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

      <div className="sm-table-wrap">
        <table className="sm-table sm-platform-table">
          <thead><tr><th>School / center</th><th>Plan</th><th>Status</th><th>Valid until</th><th>Students</th><th aria-label="Actions" /></tr></thead>
          <tbody>
            {visible.map(({ school, sub }) => {
              const u = usage[school.schoolId];
              const suspended = school.subscriptionStatus === "suspended";
              return (
                <tr key={school.schoolId} data-school={school.schoolId}>
                  <td><strong>{school.schoolName}</strong><div className="sm-subtle"><span className="sm-mono">{school.schoolId}</span> · {school.centerType}</div></td>
                  <td><PlanBadge plan={school.plan} /><div className="sm-subtle">{school.plan === "trial" ? "—" : school.billingCycle}</div></td>
                  <td><StatusBadge status={sub.status} /></td>
                  <td>{fmtDate(school.validUntil)}<div className="sm-subtle">{sub.daysLeft >= 0 ? `${sub.daysLeft} days left` : `${-sub.daysLeft} days ago`}</div></td>
                  <td className="sm-mono">{u ? `${u.students}/${school.seatsLimit}` : "—"}</td>
                  <td>
                    <div className="sm-row-actions">
                      <button className="sm-btn-ghost" type="button" onClick={() => setManaging(school)}><Settings2 size={14} /> Manage</button>
                      {suspended ? (
                        <button className="sm-btn-ghost" type="button" onClick={() => act(school.schoolId, { subscriptionStatus: "active" }, "reactivate", "Reactivated school")}><Play size={14} /> Reactivate</button>
                      ) : (
                        <>
                          {school.plan !== "trial" && (
                            <button className="sm-btn-ghost" type="button" onClick={() => act(school.schoolId, (s) => renewPatch(s, { plan: s.plan, billingCycle: s.billingCycle }, todayISO()), "renew", "Renewed one billing cycle")}><RefreshCw size={14} /> Renew</button>
                          )}
                          <button className="sm-btn-ghost" type="button" onClick={() => act(school.schoolId, { subscriptionStatus: "suspended" }, "suspend", "Suspended school")}><Pause size={14} /> Suspend</button>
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

      {managing && (
        <ManageSchoolModal
          school={managing}
          onClose={() => setManaging(null)}
          onSave={(patch) => { act(managing.schoolId, patch, "update-school", describe(patch)); setManaging(null); }}
        />
      )}

      {registering && (
        <div className="sm-modal-overlay" onClick={() => !registered && closeRegister()}>
          <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 640, maxHeight: "90vh", overflowY: "auto" }}>
            <div className="sm-modal-head">
              <h3>{registered ? "Center registered" : "Register a school or center"}</h3>
              <button className="sm-icon-btn" type="button" onClick={closeRegister} title="Close"><X size={16} /></button>
            </div>
            {registered ? (
              <RegistrationSuccess result={registered} continueLabel="Done" onContinue={closeRegister} />
            ) : (
              <RegisterSchoolForm registry={registry} submitLabel="Register center" onCancel={closeRegister} onRegistered={async (res) => { await onRegistered(res.school); setRegistered(res); }} />
            )}
          </div>
        </div>
      )}
    </>
  );
}
