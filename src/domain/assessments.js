import { ASSESSMENT_TERMS, FIXED_ASSESSMENT_SLOTS } from "../config/academics";
import { todayISO } from "../lib/dates";
import { uid } from "../lib/ids";

/* Map of subject -> Set(years) actually being taught, derived from which
   subjects/years each teacher is assigned to (Admin > Teachers). A subject
   with no teacher assigned to any year yields no fixed assessments. */
export function activeSubjectYearMap(users) {
  const map = new Map();
  (users || []).filter((u) => u.role === "teacher").forEach((t) => {
    (t.subjects || []).forEach((subject) => {
      if (!map.has(subject)) map.set(subject, new Set());
      (t.years || []).forEach((y) => map.get(subject).add(y));
    });
  });
  return map;
}

/* Which of Term 1/2/3 today's date actually falls inside, based on the date
   ranges admin sets under Assessments. Returns null in a gap (holidays,
   between years, or dates not configured yet) rather than guessing. */
export function computeCurrentTerm(termDates, today) {
  const t = today || todayISO();
  for (const term of ASSESSMENT_TERMS) {
    const range = termDates && termDates[term];
    if (range && range.start && range.end && t >= range.start && t <= range.end) return term;
  }
  return null;
}

/* A term's lifecycle from a teacher's point of view:
   "upcoming" — hasn't started, not visible to teachers at all
   "active"   — started and not yet ended, teachers can enter/edit scores
   "closed"   — end date has passed, teachers can still see it but not edit it
   Undated terms default to "active" so work isn't silently hidden before
   admin gets around to setting real dates. */
export function termStatus(termDates, term, today) {
  const range = termDates && termDates[term];
  const t = today || todayISO();
  if (!range || !range.start) return "active";
  if (t < range.start) return "upcoming";
  if (range.end && t > range.end) return "closed";
  return "active";
}

/* A term is "open" (visible to teachers for grading) once its start date has
   arrived — current and past terms, never a future one. Admin can still see
   and edit everything regardless of date. */
export function isTermOpen(termDates, term, today) {
  return termStatus(termDates, term, today) !== "upcoming";
}

/* Ensures every (subject, term) combo currently being taught has its 3 fixed
   assessment slots for the active academic year, and keeps their eligible
   years in sync with current teacher assignments. A new academic year (a
   new data.academicYear label) naturally produces a fresh set here — old
   years' assessments and grades are left exactly as they were, just no
   longer matched by the (subject, term, year) lookup below. Returns the
   same array (by reference) if nothing changed, so callers can skip
   persisting when there's no diff. */
export function syncFixedAssessments(data) {
  const existing = data.assessments || [];
  const academicYear = data.academicYear || "2025/2026";
  const subjectYears = activeSubjectYearMap(data.users);
  let changed = false;
  const next = [...existing];

  subjectYears.forEach((yearSet, subject) => {
    const years = [...yearSet].sort((a, b) => a - b);
    if (years.length === 0) return;
    ASSESSMENT_TERMS.forEach((term) => {
      FIXED_ASSESSMENT_SLOTS.forEach((slot) => {
        const idx = next.findIndex((a) => a.fixedSlot === slot.key && a.subject === subject && a.term === term && a.academicYear === academicYear);
        if (idx === -1) {
          next.push({
            id: uid("as"),
            title: `${subject} — ${slot.title}`,
            type: slot.type,
            term,
            academicYear,
            subject,
            years,
            max: 100,
            fixedSlot: slot.key,
            createdDate: todayISO(),
            createdBy: "system",
          });
          changed = true;
        } else if (JSON.stringify(next[idx].years) !== JSON.stringify(years)) {
          next[idx] = { ...next[idx], years };
          changed = true;
        }
      });
    });
  });

  return changed ? next : existing;
}

export const gradeLetter = (pct) =>
  pct >= 80 ? "A" : pct >= 70 ? "B" : pct >= 60 ? "C" : pct >= 50 ? "D" : pct >= 40 ? "E" : "F";
