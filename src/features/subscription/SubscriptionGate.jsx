import { Ban, Clock3, LogOut, ShieldAlert } from "lucide-react";
import { PlanBadge, StatusBadge } from "../../components/ui/PlanBadge";
import { fmtDate } from "../../lib/dates";
import { useTenant } from "../../tenancy/TenantContext";
import { PlanPicker } from "./PlanPicker";

/* Full-screen block shown when a school's subscription is suspended or expired.
   Heads of the school (admin/manager) can renew/upgrade right here; everyone else is told
   to contact their school. Nothing from the workspace renders behind it. */
export function SubscriptionGate({ user, onSignOut }) {
  const { school, subscription, usage, actions } = useTenant();
  const expired = subscription.status === "expired";
  const canManage = user.role === "admin" || user.role === "manager";
  const Icon = expired ? Clock3 : Ban;

  return (
    <div className="sm-gate">
      <div className="sm-gate-head">
        <span className={`sm-gate-icon ${expired ? "is-expired" : "is-suspended"}`}><Icon size={26} strokeWidth={1.6} /></span>
        <h1>{expired ? "Subscription expired" : "Account suspended"}</h1>
        <p>
          {expired
            ? <>The {subscription.planMeta.label} plan for <strong>{school.schoolName}</strong> ended on {fmtDate(school.validUntil)}.</>
            : <><strong>{school.schoolName}</strong> has been suspended, so its workspace is temporarily unavailable.</>}
        </p>
        <div className="sm-gate-meta">
          <span className="sm-mono">{school.schoolId}</span>
          <PlanBadge plan={school.plan} />
          <StatusBadge status={subscription.status} />
        </div>
      </div>

      {canManage ? (
        <>
          <p className="sm-gate-lead">
            <ShieldAlert size={14} /> Your data is safe and untouched. Renew or choose a plan to restore access for everyone at your school.
          </p>
          <PlanPicker school={school} usage={usage} onChoose={actions.renew} />
        </>
      ) : (
        <div className="sm-gate-contact">
          Please contact your school administrator — they can renew the subscription to restore access.
        </div>
      )}

      <div className="sm-gate-foot">
        <button className="sm-btn-ghost" type="button" onClick={onSignOut}><LogOut size={14} /> Sign out / switch school</button>
      </div>
    </div>
  );
}
