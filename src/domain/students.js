/* Compresses a sorted list of year numbers into a compact label:
   [7,8,9,11] -> "Years 7–9, 11". */
export function yearsRangeLabel(years) {
  if (!years || years.length === 0) return "\u2014";
  const sorted = [...new Set(years)].sort((a, b) => a - b);
  const parts = [];
  let start = sorted[0], prev = sorted[0];
  for (let i = 1; i <= sorted.length; i++) {
    if (sorted[i] === prev + 1) { prev = sorted[i]; continue; }
    parts.push(start === prev ? `${start}` : `${start}\u2013${prev}`);
    start = sorted[i]; prev = sorted[i];
  }
  return "Year" + (sorted.length > 1 ? "s " : " ") + parts.join(", ");
}

/* Resolves a student's year level (7–11) from their homeroom class, falling
   back to parsing the grade string if they aren't assigned to a class yet. */
export function studentYear(data, student) {
  const cls = data.classes.find((c) => student.classIds.includes(c.id));
  if (cls) return cls.year;
  const parsed = parseInt(student.grade, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

/* The year levels a student actually has a record for: starts at the year they
   joined and runs up to the year they're in now. A student who joined in Year 8
   has no Year 7 to show, and one currently in Year 7 has no Year 8 yet — so
   neither appears as an option. */
export function studentYearOptions(data, student) {
  if (!student) return [];
  const current = studentYear(data, student);
  const joined = Number.isFinite(student.enrollmentYear) ? student.enrollmentYear : current;
  if (joined == null || current == null) return current == null ? [] : [current];
  const from = Math.min(joined, current); // guard against odd data
  const out = [];
  for (let y = from; y <= current; y++) out.push(y);
  return out;
}

/* Which year level a result belongs to. New grades carry it explicitly; older
   ones fall back to the class it was recorded against. */
export function gradeYear(data, g) {
  if (Number.isFinite(g.year)) return g.year;
  const cls = data.classes.find((c) => c.id === g.classId);
  return cls ? cls.year : null;
}
