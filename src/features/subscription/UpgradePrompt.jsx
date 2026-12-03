import { Lock } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { FEATURE_LABELS, PLANS, cheapestPlanWith } from "../../tenancy/plans";
import { useTenant } from "../../tenancy/TenantContext";

/* Shown in place of a module the current plan doesn't include. */
export function UpgradePrompt({ feature, user, onOpenSubscription }) {
  const { subscription } = useTenant();
  const needed = cheapestPlanWith(feature);
  const canManage = user.role === "admin" || user.role === "manager";
  return (
    <Card title={FEATURE_LABELS[feature] || "This feature"} eyebrow="Not included in your plan">
      <div className="sm-locked">
        <Lock size={22} strokeWidth={1.6} />
        <p>
          {FEATURE_LABELS[feature]} is available on the <strong>{PLANS[needed].label}</strong> plan and above.
          Your school is on <strong>{subscription.planMeta.label}</strong>.
        </p>
        {canManage ? (
          <button className="sm-btn" type="button" onClick={onOpenSubscription}>See plans</button>
        ) : (
          <span className="sm-subtle">Ask your school administrator to upgrade the plan.</span>
        )}
      </div>
    </Card>
  );
}
