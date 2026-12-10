import { Lock } from "lucide-react";
import { PLANS, cheapestPlanWith } from "../../tenancy/plans";
import { useTenant } from "../../tenancy/TenantContext";

/* A button for a feature the current plan lacks. Stays visible (so the upgrade path is discoverable)
   but disabled, with the plan that unlocks it in the tooltip. */
export function LockedButton({ feature, children, className = "sm-btn-ghost" }) {
  const { school } = useTenant();
  const needed = cheapestPlanWith(feature);
  const planPart = needed && !school.featureOverrides ? ` — available on ${PLANS[needed].label} and above` : needed ? ` — available on ${PLANS[needed].label} and above, or enabled by your operator` : "";
  return (
    <button type="button" className={className} disabled title={`Not included in your plan${planPart}`} style={{ opacity: 0.6, cursor: "not-allowed" }}>
      <Lock size={13} /> {children}
    </button>
  );
}
