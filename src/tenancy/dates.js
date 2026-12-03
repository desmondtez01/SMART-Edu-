/* Small UTC date helpers for subscription maths (ISO "YYYY-MM-DD" strings in, strings out). */
const parse = (iso) => new Date(`${iso}T00:00:00Z`);

export function addDays(iso, n) {
  const d = parse(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function addMonths(iso, n) {
  const d = parse(iso);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + n);
  if (d.getUTCDate() !== day) d.setUTCDate(0); // 31 Jan + 1 month → 28/29 Feb, not 3 Mar
  return d.toISOString().slice(0, 10);
}

export const addCycle = (iso, cycle) => addMonths(iso, cycle === "yearly" ? 12 : 1);

/** Whole days from `fromIso` to `toIso` (negative when `toIso` is in the past). */
export const daysBetween = (fromIso, toIso) =>
  Math.round((parse(toIso) - parse(fromIso)) / 86400000);
