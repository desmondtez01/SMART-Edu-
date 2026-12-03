import { hashPassword } from "../lib/crypto";
import { uid } from "../lib/ids";
import { generateTempPassword } from "../lib/passwords";
import { isMember } from "./authService";
import { tenantRepository } from "./tenantRepository";

/* Operator-only actions. Everything an operator changes is recorded in `registry.operatorAudit`
   (who, when, which school, what) — never the password itself.
   Backend equivalent: privileged endpoints guarded by an operator role / service key, with the
   audit table written by the same transaction. */

const AUDIT_CAP = 500;

export const auditEntry = (operator, action, schoolId, detail) => ({
  id: uid("op"),
  at: new Date().toISOString(),
  operatorId: operator.id,
  operatorName: operator.name,
  action,
  schoolId: schoolId || null,
  detail,
});

export const appendAudit = (registry, entry) => ({
  ...registry,
  operatorAudit: [entry, ...(registry.operatorAudit || [])].slice(0, AUDIT_CAP),
});

/** Accounts of one school (id, name, username, role, pending-reset flag) — never hashes. */
export async function listAccounts(school) {
  const { data } = await tenantRepository.load(school);
  return data.users
    .filter((u) => isMember(u, school))
    .map((u) => ({ id: u.id, name: u.name, username: u.username, role: u.role, mustChangePassword: !!u.mustChangePassword }));
}

/** Issues a temporary password for one account of `school`; the user must replace it at next sign-in. */
export async function resetAccountPassword(school, userId, password = generateTempPassword()) {
  const { data } = await tenantRepository.load(school);
  const user = data.users.find((u) => u.id === userId);
  if (!isMember(user, school)) throw new Error("That account isn't registered under this School ID.");
  const passwordHash = await hashPassword(password);
  await tenantRepository.save(school.schoolId, {
    ...data,
    users: data.users.map((u) => (u.id === userId ? { ...u, passwordHash, mustChangePassword: true } : u)),
  });
  return { user: { id: user.id, name: user.name, username: user.username, role: user.role }, tempPassword: password };
}
