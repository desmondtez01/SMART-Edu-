/* Overview dashboard numbers, derived only from the active school's own dataset (data is already school-scoped). */

export const RANGES = [
  { id: "7", label: "Last 7 days", days: 7 },
  { id: "14", label: "Last 14 days", days: 14 },
  { id: "30", label: "Last 30 days", days: 30 },
  { id: "90", label: "Last 90 days", days: 90 },
];

const addDays = (iso, n) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const counts = (s) => s === "present" || s === "late";
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

export function buildDashboard(data, { classId = "all", rangeId = "30", today }) {
  const days = RANGES.find((r) => r.id === rangeId)?.days || 30;
  const from = addDays(today, -(days - 1));
  const students = (data.students || []).filter((s) => classId === "all" || (s.classIds || []).includes(classId));
  const ids = new Set(students.map((s) => s.id));
  const inRange = (data.attendance || []).filter((a) => ids.has(a.studentId) && a.date >= from && a.date <= today);

  // "Today" falls back to the latest recorded day so the cards aren't empty on weekends/holidays.
  const recordedDates = [...new Set(inRange.map((a) => a.date))].sort();
  const focusDate = recordedDates.includes(today) ? today : recordedDates.at(-1) || today;
  const focus = inRange.filter((a) => a.date === focusDate);
  const kpi = {
    total: students.length,
    present: focus.filter((a) => a.status === "present").length,
    absent: focus.filter((a) => a.status === "absent").length,
    late: focus.filter((a) => a.status === "late").length,
    date: focusDate, isToday: focusDate === today, recorded: focus.length,
  };

  const byDate = new Map();
  for (const a of inRange) {
    const d = byDate.get(a.date) || { present: 0, total: 0 };
    d.total++; if (counts(a.status)) d.present++;
    byDate.set(a.date, d);
  }
  const trend = [...byDate.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([date, v]) => ({ date, present: v.present, total: v.total, pct: Math.round((v.present / v.total) * 100) }));

  const classes = [...(data.classes || [])].sort((a, b) => a.year - b.year || a.name.localeCompare(b.name));
  const byClass = classes.map((c) => ({ id: c.id, label: c.name, count: (data.students || []).filter((s) => (s.classIds || []).includes(c.id)).length }));

  const g = { male: 0, female: 0, other: 0 };
  for (const s of students) g[s.gender === "male" ? "male" : s.gender === "female" ? "female" : "other"]++;

  const perStudent = new Map();
  for (const a of inRange) {
    const r = perStudent.get(a.studentId) || { days: 0, ok: 0 };
    r.days++; if (counts(a.status)) r.ok++;
    perStudent.set(a.studentId, r);
  }
  const ranked = students.map((s) => ({ student: s, ...(perStudent.get(s.id) || { days: 0, ok: 0 }) }))
    .filter((r) => r.days > 0)
    .map((r) => ({ ...r, pct: Math.round((r.ok / r.days) * 1000) / 10 }))
    .sort((a, b) => b.pct - a.pct || b.ok - a.ok || a.student.name.localeCompare(b.student.name))
    .slice(0, 6);

  const weekday = WEEKDAYS.map((label, i) => ({
    label,
    absent: inRange.filter((a) => a.status === "absent" && new Date(`${a.date}T00:00:00Z`).getUTCDay() === i + 1).length,
  }));

  const focusList = (status) => focus.filter((a) => a.status === status).map((a) => students.find((s) => s.id === a.studentId)).filter(Boolean);
  return { kpi, trend, byClass, gender: g, ranked, weekday, from, focusList, studentsInScope: students.length };
}
