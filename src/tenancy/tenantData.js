/* Tenant isolation helpers.
 *
 * Each school's data lives in its own document, so a client only ever loads one tenant.
 * These helpers add defence in depth, and give every record the `schoolId` field a
 * relational schema (school_id column + Row-Level Security) will need:
 *   - withTenant: stamps the dataset and every record in it with the school's ID
 *   - assertTenant: refuses data that carries a *different* school's ID
 */

export class TenantMismatchError extends Error {
  constructor(expected, found) {
    super(`Tenant mismatch: expected ${expected}, found ${found}`);
    this.name = "TenantMismatchError";
  }
}

/** Non-array top-level keys (academicYear, reads …) are settings, not records. */
const isCollection = (v) => Array.isArray(v) && v.every((x) => x && typeof x === "object");

export function withTenant(data, schoolId) {
  const out = { ...data, schoolId };
  for (const [key, value] of Object.entries(data)) {
    if (isCollection(value)) {
      out[key] = value.map((rec) => (rec.schoolId === schoolId ? rec : { ...rec, schoolId }));
    }
  }
  return out;
}

export function assertTenant(data, schoolId) {
  if (data.schoolId && data.schoolId !== schoolId) throw new TenantMismatchError(schoolId, data.schoolId);
  for (const value of Object.values(data)) {
    if (!isCollection(value)) continue;
    const stray = value.find((rec) => rec.schoolId && rec.schoolId !== schoolId);
    if (stray) throw new TenantMismatchError(schoolId, stray.schoolId);
  }
  return data;
}
