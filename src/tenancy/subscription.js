import { todayISO } from "../lib/dates";
import { addCycle, daysBetween } from "./dates";
import { PLANS, STATUS_META, planHasFeature } from "./plans";

/* All subscription decisions live here, as pure functions of a registry record.
   The UI never inspects `subscriptionStatus` directly — it asks for the evaluated state.
   (With a real backend, the same checks move into RLS policies / an edge function.) */

const fmt = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

/**
 * Evaluates a school's subscription as of `today`.
 * A stored "active"/"trialing" status whose validUntil has passed is treated as "expired",
 * so access lapses on time even if nothing ever rewrote the record.
 */
export function evaluateSubscription(school, today = todayISO()) {
  const plan = school.plan;
  const planMeta = PLANS[plan] || PLANS.starter;
  const stored = school.subscriptionStatus;
  const daysLeft = school.validUntil ? daysBetween(today, school.validUntil) : null;

  let status = stored;
  if ((stored === "active" || stored === "trialing") && daysLeft !== null && daysLeft < 0) status = "expired";

  const blocked = status === "suspended" || status === "expired";
  const statusMeta = STATUS_META[status] || STATUS_META.active;
  const until = school.validUntil ? fmt(school.validUntil) : "";
  const plural = (n) => `${n} day${n === 1 ? "" : "s"}`;

  let banner = null;
  if (!blocked) {
    if (status === "trialing") {
      banner = {
        tone: daysLeft <= 3 ? "bad" : "info",
        title: daysLeft <= 0 ? "Your free trial ends today" : `Free trial — ${plural(daysLeft)} left`,
        message: `Full Growth features until ${until}. Choose a plan to keep your data and access.`,
        cta: "Choose a plan",
      };
    } else if (status === "past_due") {
      banner = {
        tone: "warn",
        title: "Payment overdue",
        message: "Your last subscription payment didn't go through. Renew to avoid your center being suspended.",
        cta: "Renew now",
      };
    } else if (daysLeft !== null && daysLeft <= 14) {
      banner = {
        tone: daysLeft <= 7 ? "warn" : "info",
        title: `${planMeta.label} plan ends in ${plural(daysLeft)}`,
        message: `Access continues until ${until}. Renew now so there's no interruption.`,
        cta: "Renew plan",
      };
    }
  }

  return { status, storedStatus: stored, statusMeta, blocked, daysLeft, validUntil: school.validUntil, plan, planMeta, banner };
}

/** Effective limits: a per-school override (seatsLimit / staffLimit) wins over the plan default. */
export function limitsFor(school) {
  const planLimits = (PLANS[school.plan] || PLANS.starter).limits;
  return {
    students: school.seatsLimit ?? planLimits.students,
    staff: school.staffLimit ?? planLimits.staff,
  };
}

export function seatUsage(school, data) {
  const limits = limitsFor(school);
  const students = (data?.students || []).length;
  const staff = (data?.users || []).filter((u) => u.role === "teacher").length;
  return { students, staff, studentLimit: limits.students, staffLimit: limits.staff };
}

/** Can another student / teacher be added without exceeding the plan? */
export function checkSeat(school, data, kind) {
  const u = seatUsage(school, data);
  const used = kind === "teacher" ? u.staff : u.students;
  const limit = kind === "teacher" ? u.staffLimit : u.studentLimit;
  if (used < limit) return { ok: true, used, limit };
  const noun = kind === "teacher" ? "teachers" : "students";
  return {
    ok: false,
    used,
    limit,
    message: `Your ${(PLANS[school.plan] || PLANS.starter).label} plan allows up to ${limit} ${noun} and you're at ${used}/${limit}. Upgrade your plan under Subscription to add more.`,
  };
}

/* A per-school operator override (school.featureOverrides[feature] = true|false) wins over the plan. */
export function hasFeature(school, feature) {
  const override = school.featureOverrides?.[feature];
  return typeof override === "boolean" ? override : planHasFeature(school.plan, feature);
}

/* ---- Registry patches. Each returns the fields to merge into the school record. ---- */

/** Start or renew a paid plan. Extends from the current end date when still valid, else from today. */
export function renewPatch(school, { plan, billingCycle }, today = todayISO()) {
  const stillValid = school.validUntil && school.validUntil >= today && school.subscriptionStatus !== "suspended";
  const base = stillValid ? school.validUntil : today;
  const validUntil = addCycle(base, billingCycle);
  const limits = PLANS[plan].limits;
  return {
    plan,
    billingCycle,
    subscriptionStatus: "active",
    validUntil,
    nextBillingDate: validUntil,
    // Moving plans resets any per-school limit overrides to the plan's own limits.
    seatsLimit: limits.students,
    staffLimit: limits.staff,
  };
}
