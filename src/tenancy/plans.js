/* Plan catalogue, center types and status metadata — the single source of truth for
   what each subscription tier includes. In a real backend this table lives in the
   database (plans / plan_limits); the shape here maps 1:1 onto it. */

export const PLAN_ORDER = ["trial", "starter", "growth", "enterprise"];
export const PAID_PLANS = ["starter", "growth", "enterprise"];
export const BILLING_CYCLES = ["monthly", "yearly"];
export const TRIAL_DAYS = 14;

export const CENTER_TYPES = ["School", "Tuition Center", "Enrichment Center"];

export const PLANS = {
  trial: {
    label: "Trial",
    tagline: `${TRIAL_DAYS} days of every Growth feature — no card needed`,
    price: { monthly: 0, yearly: 0 },
    limits: { students: 25, staff: 10 },
    features: ["core", "timetable", "billing", "messaging", "activities"],
    highlights: ["Up to 25 students", "Up to 10 teachers", "All Growth features"],
  },
  starter: {
    label: "Starter",
    tagline: "For small centers getting organised",
    price: { monthly: 29, yearly: 290 },
    limits: { students: 50, staff: 10 },
    features: ["core", "timetable", "billing", "messaging"],
    highlights: ["Up to 50 students", "Up to 10 teachers", "Attendance, grades, timetable & billing", "No Activities module"],
  },
  growth: {
    label: "Growth",
    tagline: "Most popular — everything a growing school needs",
    price: { monthly: 79, yearly: 790 },
    limits: { students: 300, staff: 50 },
    features: ["core", "timetable", "billing", "messaging", "activities"],
    highlights: ["Up to 300 students", "Up to 50 teachers", "Activities, clubs & trips", "Parent portal in 4 languages"],
  },
  enterprise: {
    label: "Enterprise",
    tagline: "For large schools and multi-site operators",
    price: { monthly: 199, yearly: 1990 },
    limits: { students: 2000, staff: 500 },
    features: ["core", "timetable", "billing", "messaging", "activities"],
    highlights: ["Up to 2,000 students", "Up to 500 teachers", "Everything in Growth", "Priority support"],
  },
};

export const STATUS_META = {
  active: { label: "Active", tone: "ok" },
  trialing: { label: "Trial", tone: "info" },
  past_due: { label: "Past due", tone: "warn" },
  suspended: { label: "Suspended", tone: "bad" },
  expired: { label: "Expired", tone: "bad" },
};
export const SUBSCRIPTION_STATUSES = Object.keys(STATUS_META);

/* Tabs that belong to a gated feature. Anything not listed is part of the core plan. */
export const FEATURE_BY_TAB = { activities: "activities", timetable: "timetable", billing: "billing", messages: "messaging" };
export const FEATURE_LABELS = {
  activities: "Activities, clubs & trips",
  timetable: "Timetable",
  billing: "Billing",
  messaging: "Messages",
};
/* Features an operator can switch on/off per school, overriding the plan (see hasFeature). */
export const TOGGLEABLE_FEATURES = ["activities", "timetable", "billing", "messaging"];

export const planHasFeature = (plan, feature) => !!PLANS[plan]?.features.includes(feature);

/* Cheapest plan that includes a feature (used by the upgrade prompt). */
export const cheapestPlanWith = (feature) =>
  PLAN_ORDER.filter((p) => p !== "trial").find((p) => planHasFeature(p, feature));
