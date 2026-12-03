import { hashPassword } from "../lib/crypto";
import { normalizeSchoolId } from "../tenancy/schoolId";
import { tenantRepository } from "./tenantRepository";

/* Authentication boundary. Today it checks SHA-256 hashes held in browser storage; the
   signatures (School ID + username + password → session) are what a real auth provider
   replaces. See LOCAL_AUTH_NOTES.md for everything that must move server-side.

   Membership rule: an account belongs to exactly one school. Sign-in loads ONLY the School
   ID typed, and only accepts a user whose `schoolId` equals it. Every failure — unknown
   School ID, unknown user, wrong password, user from a different school — returns the same
   message, so the form can't be used to discover which schools or users exist. */

export const INVALID_LOGIN = "Invalid credentials or this account is not registered under this School ID.";

const fail = (code, error) => ({ ok: false, code, error });
const sameName = (a, b) => String(a || "").toLowerCase() === String(b || "").trim().toLowerCase();

/** The registry school for a typed School ID, or null. */
export function findSchool(registry, input) {
  const id = normalizeSchoolId(input);
  return id ? registry.schools.find((s) => s.schoolId === id) || null : null;
}

/** True when `user` is a member of `school` (the single membership check used everywhere). */
export const isMember = (user, school) => !!user && !!school && user.schoolId === school.schoolId;

export async function signIn(registry, { schoolId: input, username, password }) {
  if (!normalizeSchoolId(input)) return fail("SCHOOL_REQUIRED", "Enter your School ID.");
  if (!String(username || "").trim() || !password) return fail("MISSING", "Enter your username and password.");

  const hash = await hashPassword(password); // throws INSECURE_CONTEXT where Web Crypto is unavailable
  const school = findSchool(registry, input);
  if (!school) return fail("INVALID", INVALID_LOGIN);

  let data;
  try {
    ({ data } = await tenantRepository.load(school));
  } catch {
    return fail("INVALID", INVALID_LOGIN);
  }
  const user = data.users.find((u) => sameName(u.username, username) && u.passwordHash === hash && isMember(u, school));
  if (!user) return fail("INVALID", INVALID_LOGIN);
  return { ok: true, session: { schoolId: school.schoolId, userId: user.id } };
}

/** Operator sign-in for the dedicated console. Operators are not members of any school. */
export async function signInOperator(registry, { username, password }) {
  if (!String(username || "").trim() || !password) return fail("MISSING", "Enter your operator username and password.");
  const hash = await hashPassword(password);
  const op = registry.platformAdmins.find((a) => sameName(a.username, username) && a.passwordHash === hash);
  if (!op) return fail("INVALID", "Invalid operator credentials.");
  return { ok: true, session: { operatorId: op.id } };
}
