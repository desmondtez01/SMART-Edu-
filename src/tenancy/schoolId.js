/* School ID rules. Format: SKY-<REGION>-<NNN>, e.g. SKY-KL-001. IDs are matched
   case-insensitively and always stored upper-case. */

/* Reserved so no school can be registered under it (the operator console is not a school). */
export const PLATFORM_ID = "SKY-HQ";

export const REGION_CODES = [
  { code: "KL", label: "Kuala Lumpur" },
  { code: "SG", label: "Singapore" },
  { code: "PG", label: "Penang" },
  { code: "JB", label: "Johor Bahru" },
  { code: "BKK", label: "Bangkok" },
  { code: "JKT", label: "Jakarta" },
  { code: "HK", label: "Hong Kong" },
  { code: "LDN", label: "London" },
  { code: "XX", label: "Other" },
];

export const SCHOOL_ID_PATTERN = /^[A-Z0-9][A-Z0-9-]{3,23}$/;

export const normalizeSchoolId = (input) =>
  String(input || "").trim().toUpperCase().replace(/\s+/g, "-");

/** Next sequential ID across the whole platform, e.g. SKY-KL-001, SKY-SG-002, SKY-KL-003 … */
export function generateSchoolId(existingIds, regionCode = "XX") {
  const max = (existingIds || []).reduce((m, id) => {
    const hit = /^SKY-[A-Z]+-(\d+)$/.exec(id);
    return hit ? Math.max(m, parseInt(hit[1], 10)) : m;
  }, 0);
  return `SKY-${regionCode}-${String(max + 1).padStart(3, "0")}`;
}

/** Returns an error message, or "" when the ID is usable. */
export function validateSchoolId(id, existingIds) {
  if (!id) return "Enter a School ID.";
  if (id === PLATFORM_ID) return `${PLATFORM_ID} is reserved.`;
  if (!SCHOOL_ID_PATTERN.test(id)) {
    return "Use 4–24 letters, numbers or hyphens (e.g. SKY-KL-001).";
  }
  if ((existingIds || []).includes(id)) return "That School ID is already registered.";
  return "";
}
