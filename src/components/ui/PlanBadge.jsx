import { PLANS, STATUS_META } from "../../tenancy/plans";

export function PlanBadge({ plan }) {
  return <span className={`sm-plan-badge sm-plan-${plan}`}>{PLANS[plan]?.label || plan}</span>;
}

export function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.active;
  return <span className={`sm-status-badge sm-tone-${meta.tone}`}>{meta.label}</span>;
}
