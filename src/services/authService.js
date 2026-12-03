import { hashPassword } from "../lib/crypto";
import { PLATFORM_ID, normalizeSchoolId } from "../tenancy/schoolId";
import { tenantRepository } from "./tenantRepository";

/* Authentication boundary. Today it checks SHA-256 hashes held in storage; the signature
   (School ID + username + password → session) is what a real auth provider would replace.
   It never returns another school's data: it loads exactly one tenant. */

const fail = (code, error) => ({ ok: false, code, error });

/** Finds the registry school for a typed School ID. Returns "platform", a school, or null. */
export function resolveSchool(registry, input) {
  const id = normalizeSchoolId(input);
  if (!id) return null;
  if (id === PLATFORM_ID) return "platform";
  return registry.schools.find((s) => s.schoolId === id) || null;
}

const sameName = (a, b) => a.toLowerCase() === b.trim().toLowerCase();

export async function signIn(registry, { schoolId: input, username, password }) {
  const schoolId = normalizeSchoolId(input);
  if (!schoolId) return fail("SCHOOL_REQUIRED", "Enter your School ID.");
  if (!username.trim() || !password) return fail("MISSING", "Enter your username and password.");

  const target = resolveSchool(registry, schoolId);
  if (!target) return fail("SCHOOL_NOT_FOUND", `We couldn't find a school with ID “${schoolId}”. Check the ID or register a new school.`);

  const hash = await hashPassword(password); // throws INSECURE_CONTEXT where Web Crypto is unavailable

  if (target === "platform") {
    const admin = registry.platformAdmins.find((a) => sameName(a.username, username) && a.passwordHash === hash);
    if (!admin) return fail("BAD_CREDENTIALS", "That username and password don't match.");
    return { ok: true, session: { schoolId: PLATFORM_ID, userId: admin.id } };
  }

  const { data } = await tenantRepository.load(target);
  const user = data.users.find((u) => sameName(u.username, username) && u.passwordHash === hash);
  if (!user) return fail("BAD_CREDENTIALS", `That username and password don't match for ${target.schoolName}.`);
  return { ok: true, session: { schoolId: target.schoolId, userId: user.id } };
}

/** For the live "Signing in as …" hint: who owns this username in this school (no password check). */
export async function lookupAccount(registry, schoolInput, username) {
  const target = resolveSchool(registry, schoolInput);
  if (!target || !username.trim()) return null;
  if (target === "platform") {
    const a = registry.platformAdmins.find((x) => sameName(x.username, username));
    return a ? { name: a.name, role: a.role } : null;
  }
  const { data } = await tenantRepository.load(target);
  const u = data.users.find((x) => sameName(x.username, username));
  return u ? { name: u.name, role: u.role } : null;
}

/** Platform support access: sign in as a school's head administrator, remembering the way back. */
export async function startSupportSession(registry, schoolId, platformUserId) {
  const school = registry.schools.find((s) => s.schoolId === schoolId);
  if (!school) return fail("SCHOOL_NOT_FOUND", "That school is no longer registered.");
  const { data } = await tenantRepository.load(school);
  const user = data.users.find((u) => u.role === "admin") || data.users.find((u) => u.role === "manager");
  if (!user) return fail("NO_ADMIN", "That school has no administrator account.");
  return { ok: true, session: { schoolId, userId: user.id, support: { platformUserId } } };
}
