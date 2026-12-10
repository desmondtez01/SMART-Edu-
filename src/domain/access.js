import { CreditCard } from "lucide-react";
import { TABS_BY_ROLE } from "../config/roles";

/* Per-person page access, set by the school Manager.
     user.access = { department, denied: [tabId…], grants: ["subscription"] }
   - No access record → the role's default pages, except Subscription, which is Manager-only.
   - `denied` hides pages from an Administrator (e.g. Front desk: no Billing / Payroll).
   - `grants` adds the Subscription page (view-only) for any staff member.
   This is a UI/route rule in the browser; real enforcement belongs in the backend (see STORE_LAUNCH.md). */

export const DENIABLE_TABS = ["students", "parents", "teachers", "classes", "timetable", "grades", "activities", "billing", "messages", "announcements", "payroll"];

export const DEPARTMENTS = {
  full: { label: "Full administrator", denied: [] },
  frontdesk: { label: "Front desk", denied: ["billing", "payroll"] },
  finance: { label: "Finance", denied: ["students", "parents", "teachers", "classes", "timetable", "grades", "activities"] },
  academic: { label: "Academic office", denied: ["billing", "payroll"] },
  custom: { label: "Custom", denied: null },
};

const SUBSCRIPTION_TAB = { id: "subscription", label: "Subscription", icon: CreditCard };

export const hasGrant = (user, grant) => !!user?.access?.grants?.includes(grant);

/** The pages (nav items) this person may open. */
export function tabsForUser(user) {
  const base = TABS_BY_ROLE[user.role] || [];
  if (user.role === "manager") return base;
  const denied = new Set(user.access?.denied || []);
  let tabs = base.filter((t) => t.id !== "subscription" && !denied.has(t.id));
  if (hasGrant(user, "subscription") && user.role !== "parent") tabs = [...tabs, SUBSCRIPTION_TAB];
  return tabs;
}

/** Overview and profile are always reachable; everything else must be in the person's list. */
export function canOpenTab(user, tab) {
  if (tab === "overview" || tab === "profile") return true;
  return tabsForUser(user).some((t) => t.id === tab);
}

/** Only the Manager changes the plan; people granted the page can look but not change anything. */
export const canManagePlan = (user) => user?.role === "manager";
export const canSeeSubscription = (user) => user?.role === "manager" || hasGrant(user, "subscription");

export function applyDepartment(access, department) {
  const preset = DEPARTMENTS[department];
  return { ...(access || {}), department, denied: preset?.denied ? [...preset.denied] : access?.denied || [] };
}
