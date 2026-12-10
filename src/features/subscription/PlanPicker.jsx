import { useState } from "react";
import { Check, Lock, ShieldCheck, X } from "lucide-react";
import { PlanBadge } from "../../components/ui/PlanBadge";
import { money } from "../../lib/format";
import { isNativeApp, WEB_URL } from "../../platform/native";
import { BILLING_CYCLES, PAID_PLANS, PLANS, PLAN_ORDER } from "../../tenancy/plans";

/* Plan chooser with a demo checkout. Used by the Subscription page and the renewal gate.
   Choosing a plan calls onChoose({ plan, billingCycle }); no real payment is taken. */
export function PlanPicker(props) {
  // Store apps don't sell plans (Apple/Google billing rules): point to the website instead.
  if (isNativeApp()) {
    return (
      <div className="sm-locked">
        <p>Plans and billing are managed on the SKYschool website. Sign in there with your School ID to renew or change plan; access in this app updates automatically.</p>
        <a className="sm-btn" href={WEB_URL} target="_blank" rel="noopener noreferrer">Open {WEB_URL.replace(/^https?:\/\//, "")}</a>
      </div>
    );
  }
  return <PlanPickerInner {...props} />;
}

function PlanPickerInner({ school, usage, onChoose }) {
  const [cycle, setCycle] = useState(school.billingCycle || "monthly");
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const isLive = school.subscriptionStatus === "active";

  const verbFor = (plan) => {
    if (plan === school.plan && isLive) return "Renew";
    const diff = PLAN_ORDER.indexOf(plan) - PLAN_ORDER.indexOf(school.plan);
    return diff > 0 ? "Upgrade to" : diff < 0 ? "Switch to" : "Choose";
  };
  const blockReason = (plan) => {
    const l = PLANS[plan].limits;
    if (usage && usage.students > l.students) return `You have ${usage.students} students; ${PLANS[plan].label} allows ${l.students}.`;
    if (usage && usage.staff > l.staff) return `You have ${usage.staff} teachers; ${PLANS[plan].label} allows ${l.staff}.`;
    return "";
  };

  const confirm = async () => {
    setBusy(true);
    await onChoose({ plan: pending, billingCycle: cycle });
    setBusy(false);
    setPending(null);
  };

  return (
    <div>
      <div className="sm-cycle-toggle" role="group" aria-label="Billing cycle">
        {BILLING_CYCLES.map((c) => (
          <button key={c} type="button" className={cycle === c ? "is-on" : ""} onClick={() => setCycle(c)}>
            {c === "monthly" ? "Monthly" : "Yearly · 2 months free"}
          </button>
        ))}
      </div>

      <div className="sm-plan-grid">
        {PAID_PLANS.map((plan) => {
          const meta = PLANS[plan];
          const reason = blockReason(plan);
          const current = plan === school.plan;
          return (
            <div key={plan} className={`sm-plan-card ${current ? "is-current" : ""} ${plan === "growth" ? "is-featured" : ""}`}>
              <div className="sm-plan-card-head">
                <PlanBadge plan={plan} />
                {plan === "growth" && <span className="sm-plan-ribbon">Most popular</span>}
                {current && <span className="sm-plan-ribbon sm-plan-ribbon-current">Current</span>}
              </div>
              <div className="sm-plan-price">
                {money(meta.price[cycle])}<span>/{cycle === "monthly" ? "mo" : "yr"}</span>
              </div>
              <p className="sm-subtle">{meta.tagline}</p>
              <ul className="sm-plan-list">
                {meta.highlights.map((h) => <li key={h}><Check size={13} /> {h}</li>)}
              </ul>
              <button className="sm-btn sm-btn-block" type="button" disabled={!!reason} onClick={() => setPending(plan)}>
                {reason ? <Lock size={14} /> : null} {verbFor(plan)} {meta.label}
              </button>
              {reason && <p className="sm-plan-reason">{reason}</p>}
            </div>
          );
        })}
      </div>

      {pending && (
        <div className="sm-modal-overlay" onClick={() => !busy && setPending(null)}>
          <div className="sm-modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="sm-modal-head">
              <h3>Confirm {PLANS[pending].label} plan</h3>
              <button className="sm-icon-btn" onClick={() => setPending(null)} aria-label="Close"><X size={16} /></button>
            </div>
            <p style={{ fontSize: 13.5, lineHeight: 1.55, margin: "0 0 10px" }}>
              {verbFor(pending)} <strong>{PLANS[pending].label}</strong> for {school.schoolName} at{" "}
              <strong>{money(PLANS[pending].price[cycle])} / {cycle === "monthly" ? "month" : "year"}</strong>.
            </p>
            <div className="sm-demo-note"><ShieldCheck size={14} /> Demo checkout — no payment is taken. The plan activates immediately.</div>
            <div className="sm-modal-actions">
              <button className="sm-btn-ghost" type="button" disabled={busy} onClick={() => setPending(null)}>Cancel</button>
              <button className="sm-btn" type="button" disabled={busy} onClick={confirm}>
                <Check size={15} /> {busy ? "Activating…" : "Activate plan"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
