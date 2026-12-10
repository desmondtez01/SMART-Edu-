import { FlaskConical } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { PlanBadge, StatusBadge } from "../../components/ui/PlanBadge";
import { fmtDate, todayISO } from "../../lib/dates";
import { addDays } from "../../tenancy/dates";
import { PLANS } from "../../tenancy/plans";
import { isNativeApp } from "../../platform/native";
import { useTenant } from "../../tenancy/TenantContext";
import { PlanPicker } from "./PlanPicker";

function UsageBar({ label, used, limit }) {
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const tone = pct >= 100 ? "bad" : pct >= 90 ? "warn" : "ok";
  return (
    <div className="sm-usage">
      <div className="sm-usage-row"><span>{label}</span><span className="sm-mono">{used} / {limit}</span></div>
      <div className="sm-usage-track"><div className={`sm-usage-fill sm-tone-${tone}`} style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

/* Local-testing shortcuts (demo schools only): jump the school into any subscription state. */
function DemoTools({ school, patch }) {
  const t = todayISO();
  const options = [
    ["Trial · 3 days left", { plan: "trial", subscriptionStatus: "trialing", validUntil: addDays(t, 3) }],
    ["Renews in 5 days", { subscriptionStatus: "active", validUntil: addDays(t, 5) }],
    ["Payment overdue", { subscriptionStatus: "past_due", validUntil: addDays(t, -2) }],
    ["Expire now", { subscriptionStatus: "expired", validUntil: addDays(t, -1) }],
    ["Suspend", { subscriptionStatus: "suspended" }],
  ];
  return (
    <Card title="Demo tools" eyebrow="Local testing only" right={<FlaskConical size={16} />}>
      <p className="sm-subtle" style={{ marginTop: 0 }}>
        Jump {school.schoolName} into a subscription state to see the banners and gates. You can always recover from the
        renewal screen, or from the platform console (School ID <span className="sm-mono">SKY-HQ</span>).
      </p>
      <div className="sm-demo-tools">
        {options.map(([label, p]) => (
          <button key={label} className="sm-btn-ghost" type="button" onClick={() => patch(p)}>{label}</button>
        ))}
      </div>
    </Card>
  );
}

export function SubscriptionPage({ readOnly = false }) {
  const { school, subscription, usage, actions } = useTenant();
  const meta = PLANS[school.plan];
  const rows = [
    ["School ID", <span className="sm-mono" key="id">{school.schoolId}</span>],
    ["Center type", school.centerType],
    ["Billing cycle", school.plan === "trial" ? "—" : school.billingCycle === "yearly" ? "Yearly" : "Monthly"],
    [subscription.status === "trialing" ? "Trial ends" : subscription.status === "expired" ? "Ended" : "Valid until",
      school.validUntil ? `${fmtDate(school.validUntil)}${subscription.daysLeft >= 0 ? ` · ${subscription.daysLeft} day${subscription.daysLeft === 1 ? "" : "s"} left` : ""}` : "—"],
    ["Next billing date", school.nextBillingDate ? fmtDate(school.nextBillingDate) : "—"],
  ];

  return (
    <>
      <Card title="Subscription" eyebrow="Plan & billing" right={<span className="sm-badge-row"><PlanBadge plan={school.plan} /><StatusBadge status={subscription.status} /></span>}>
        <p className="sm-subtle" style={{ marginTop: 0 }}>{meta.tagline}</p>
        <dl className="sm-sub-facts">
          {rows.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
        </dl>
        <UsageBar label="Students" used={usage.students} limit={usage.studentLimit} />
        <UsageBar label="Teachers" used={usage.staff} limit={usage.staffLimit} />
      </Card>

      {readOnly ? (
        <Card title="Plan changes" eyebrow="View only">
          <p className="sm-subtle" style={{ margin: 0 }}>You can view the subscription, but only the school Manager can change or renew the plan.</p>
        </Card>
      ) : (
        <Card title={school.plan === "trial" ? "Choose a plan" : "Change or renew your plan"} eyebrow="Plans">
          <PlanPicker school={school} usage={usage} onChoose={actions.renew} />
        </Card>
      )}

      {!readOnly && school.demo && !isNativeApp() && <DemoTools school={school} patch={actions.patch} />}
    </>
  );
}
