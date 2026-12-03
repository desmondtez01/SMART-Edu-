import { hashPassword } from "../lib/crypto";
import { todayISO } from "../lib/dates";
import { buildEmptyTenantData } from "../data/tenantSeed";
import { addDays } from "../tenancy/dates";
import { CENTER_TYPES, PLANS, TRIAL_DAYS } from "../tenancy/plans";
import { normalizeSchoolId, validateSchoolId } from "../tenancy/schoolId";
import { renewPatch } from "../tenancy/subscription";
import { tenantRepository } from "./tenantRepository";

/* Registering a new school/center. Validates, builds the registry record + the tenant's
   starting dataset (one Manager account, no sample data), and writes the dataset. The caller adds the returned school to the
   registry. (Backend equivalent: a signup edge function creating the school, its owner
   user and a subscription row in one transaction.) */

export function validateRegistration(registry, f) {
  const errors = {};
  const existingIds = registry.schools.map((s) => s.schoolId);
  if (f.schoolName.trim().length < 2) errors.schoolName = "Enter the school or center's name.";
  if (!CENTER_TYPES.includes(f.centerType)) errors.centerType = "Choose a center type.";
  const idError = validateSchoolId(normalizeSchoolId(f.schoolId), existingIds);
  if (idError) errors.schoolId = idError;
  if (!PLANS[f.plan]) errors.plan = "Choose a plan.";
  if (!f.ownerName.trim()) errors.ownerName = "Enter the manager's name.";
  if (f.ownerEmail && !/^\S+@\S+\.\S+$/.test(f.ownerEmail.trim())) errors.ownerEmail = "That email doesn't look right.";
  if (!/^[a-z0-9._-]{3,30}$/i.test(f.username.trim())) errors.username = "3–30 letters, numbers, dots, dashes or underscores.";
  if (f.password.length < 8) errors.password = "Use at least 8 characters.";
  else if (!(/[a-zA-Z]/.test(f.password) && /[0-9]/.test(f.password))) errors.password = "Use a mix of letters and numbers.";
  return errors;
}

export async function registerSchool(registry, f) {
  const errors = validateRegistration(registry, f);
  if (Object.keys(errors).length) return { ok: false, errors };

  const schoolId = normalizeSchoolId(f.schoolId);
  const today = todayISO();
  const username = f.username.trim().toLowerCase();

  const base = {
    schoolId,
    schoolName: f.schoolName.trim(),
    centerType: f.centerType,
    region: schoolId.split("-")[1] || "XX",
    ownerName: f.ownerName.trim(),
    ownerEmail: f.ownerEmail.trim(),
    createdAt: today,
    demo: false,
    dataProfile: "empty",
    billingCycle: f.billingCycle,
    nextBillingDate: null,
  };
  const subscription = f.plan === "trial"
    ? {
        plan: "trial",
        subscriptionStatus: "trialing",
        validUntil: addDays(today, TRIAL_DAYS),
        seatsLimit: PLANS.trial.limits.students,
        staffLimit: PLANS.trial.limits.staff,
      }
    : renewPatch({ validUntil: null }, { plan: f.plan, billingCycle: f.billingCycle }, today);
  const school = { ...base, ...subscription };

  const owner = { name: school.ownerName, email: school.ownerEmail, username, passwordHash: await hashPassword(f.password) };
  // One primary Manager account — no admin/teacher/parent/student accounts are pre-created.
  // (Demo records are opt-in later via "Load Demo Sample Data" on the manager's overview.)
  await tenantRepository.create(schoolId, buildEmptyTenantData(school, owner));

  return {
    ok: true,
    school,
    session: { schoolId, userId: "u-mgr1" },
    accounts: { manager: username },
  };
}
