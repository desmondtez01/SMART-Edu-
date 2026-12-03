import { todayISO } from "../lib/dates";
import { addDays, addMonths } from "../tenancy/dates";
import { PLANS } from "../tenancy/plans";

/* Demo registry: one center in each interesting subscription state, so every guardrail
   can be exercised without any setup. Dates are relative to "today" at first run. */

const today = () => todayISO();

function school(fields) {
  const limits = PLANS[fields.plan].limits;
  return {
    seatsLimit: limits.students,
    staffLimit: limits.staff,
    billingCycle: "monthly",
    nextBillingDate: null,
    createdAt: addMonths(today(), -6),
    demo: true,
    dataProfile: "sample",
    ...fields,
  };
}

export function buildDemoSchools() {
  const t = today();
  return [
    school({
      schoolId: "SKY-KL-001", schoolName: "Bright Horizon Academy", centerType: "School", region: "KL",
      plan: "enterprise", subscriptionStatus: "active", billingCycle: "yearly",
      validUntil: addMonths(t, 10), nextBillingDate: addMonths(t, 10),
      ownerName: "Priya Nair", ownerEmail: "office@brighthorizon.example",
    }),
    school({
      schoolId: "SKY-SG-002", schoolName: "Orchard Tuition Centre", centerType: "Tuition Center", region: "SG",
      plan: "growth", subscriptionStatus: "active", billingCycle: "monthly",
      validUntil: addDays(t, 9), nextBillingDate: addDays(t, 9), // inside the 14-day renewal window
      ownerName: "Daniel Cohen", ownerEmail: "hello@orchardtuition.example",
    }),
    school({
      schoolId: "SKY-PG-003", schoolName: "Little Sparks Enrichment Hub", centerType: "Enrichment Center", region: "PG",
      plan: "starter", subscriptionStatus: "active", billingCycle: "monthly",
      seatsLimit: 3, // deliberately at its student limit (3/3) so the upgrade guardrail is easy to test
      validUntil: addDays(t, 24), nextBillingDate: addDays(t, 24),
      ownerName: "Hana Kim", ownerEmail: "team@littlesparks.example",
    }),
    school({
      schoolId: "SKY-JB-004", schoolName: "Maple Grove Learning Centre", centerType: "Tuition Center", region: "JB",
      plan: "trial", subscriptionStatus: "trialing", createdAt: addDays(t, -5),
      validUntil: addDays(t, 9),
      ownerName: "Ravi Patel", ownerEmail: "ravi@maplegrove.example",
    }),
    school({
      schoolId: "SKY-IP-005", schoolName: "Riverside College", centerType: "School", region: "XX",
      plan: "growth", subscriptionStatus: "expired", billingCycle: "yearly",
      validUntil: addDays(t, -21), nextBillingDate: null,
      ownerName: "Marcus Bell", ownerEmail: "admin@riverside.example",
    }),
    school({
      schoolId: "SKY-MK-006", schoolName: "Summit Prep Centre", centerType: "Tuition Center", region: "XX",
      plan: "starter", subscriptionStatus: "suspended",
      validUntil: addDays(t, 30),
      ownerName: "Thomas Wright", ownerEmail: "office@summitprep.example",
    }),
    school({
      schoolId: "SKY-BK-007", schoolName: "Cedar Hill Language Centre", centerType: "Enrichment Center", region: "BKK",
      plan: "growth", subscriptionStatus: "past_due",
      validUntil: addDays(t, -3), nextBillingDate: addDays(t, -3),
      ownerName: "Sophie Laurent", ownerEmail: "bonjour@cedarhill.example",
    }),
  ];
}

/* Platform (super-admin) accounts live beside the registry, not inside any school. */
export const PLATFORM_ADMINS = [
  {
    id: "pa-1",
    name: "SKY Platform Admin",
    role: "platform",
    username: "platform.admin",
    passwordHash: "d9540851f710ef2da7bfdc47dc7100d57be6d4975603312ebe9ead1f092e0c56", // skyadmin123
  },
];

export const DEMO_PLATFORM_LOGIN = { user: "platform.admin", pass: "skyadmin123" };
