import { useTenant } from "./TenantContext";

/* Renders the subscription gate instead of the workspace when the school is blocked
   (suspended/expired). Nothing of the workspace is mounted behind it. */
export function TenantView({ blockedGate, children }) {
  const { subscription } = useTenant();
  return subscription?.blocked ? blockedGate : children;
}
