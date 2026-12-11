import { ASSESSMENT_TERMS, ASSESSMENT_TYPES } from "../config/academics";
import { gradeLetter } from "./assessments";

/* Everything the printable report card shows, derived from the school's own records.
   Pure function: no UI, and every field has a safe fallback so empty data never breaks the layout. */

export const GRADE_SCALE = [
  ["A", "80% and above", "Excellent"], ["B", "70 – 79%", "Good"], ["C", "60 – 69%", "Satisfactory"],
  ["D", "50 – 59%", "Pass"], ["E", "40 – 49%", "Weak"], ["F", "Below 40%", "Fail"],
];

const pctOf = (g, assessment) => (assessment?.max ? Math.round((g.score / assessment.max) * 100) : null);
const avg = (list) => (list.length ? Math.round(list.reduce((s, n) => s + n, 0) / list.length) : null);

export const remarkKey = (studentId, term, year) => `${studentId}:${term}:${year ?? ""}`;
export const termNameOf = (label) => String(label || "").split(" · ")[0].trim();

export function buildReportModel({ data, student, term, rows }) {
  const termName = termNameOf(term);
  const year = rows[0]?.g?.year ?? (student.classIds?.length ? data.classes.find((c) => student.classIds.includes(c.id))?.year : null) ?? null;
  const cls = data.classes.find((c) => student.classIds?.includes(c.id)) || null;
  const advisor = cls ? data.users.find((u) => u.id === cls.homeroomTeacherId)?.name || "" : "";
  const guardians = (student.parentIds || []).map((pid) => data.users.find((u) => u.id === pid)?.name).filter(Boolean);

  // All of this student's results for the same year, across terms, so each subject shows a term-by-term row.
  const yearGrades = (data.grades || [])
    .filter((g) => g.studentId === student.id && (year == null || g.year === year))
    .map((g) => ({ g, assessment: (data.assessments || []).find((a) => a.id === g.assessmentId) }))
    .filter((r) => r.assessment);
  const subjects = new Map();
  for (const { g, assessment } of yearGrades) {
    const subject = assessment.subject || "General";
    if (!subjects.has(subject)) subjects.set(subject, { subject, scores: {}, details: [] });
    const entry = subjects.get(subject);
    (entry.scores[assessment.term] ||= []).push(pctOf(g, assessment));
    if (assessment.term === termName) {
      entry.details.push({ title: assessment.title, kind: ASSESSMENT_TYPES[assessment.type]?.short || assessment.type, score: g.score, max: assessment.max, pct: pctOf(g, assessment) });
    }
  }
  const subjectRows = [...subjects.values()]
    .sort((a, b) => a.subject.localeCompare(b.subject))
    .map((s) => {
      const perTerm = Object.fromEntries(ASSESSMENT_TERMS.map((t) => {
        const p = avg((s.scores[t] || []).filter((n) => n != null));
        return [t, p == null ? null : { pct: p, letter: gradeLetter(p) }];
      }));
      return { subject: s.subject, perTerm, details: s.details };
    });

  const termPcts = subjectRows.map((s) => s.perTerm[termName]?.pct).filter((n) => n != null);
  const overall = avg(termPcts);
  const best = subjectRows.filter((s) => s.perTerm[termName]?.pct >= 80).sort((a, b) => b.perTerm[termName].pct - a.perTerm[termName].pct).map((s) => s.subject);
  const weak = subjectRows.filter((s) => s.perTerm[termName] && s.perTerm[termName].pct < 60).sort((a, b) => a.perTerm[termName].pct - b.perTerm[termName].pct).map((s) => s.subject);

  // Attendance inside the term's date range when the school has set one; otherwise every record on file.
  const range = data.termDates?.[termName];
  const att = (data.attendance || []).filter((a) => a.studentId === student.id && (!range?.start || !range?.end || (a.date >= range.start && a.date <= range.end)));
  const present = att.filter((a) => a.status === "present").length;
  const attendance = { total: att.length, present, absent: att.filter((a) => a.status === "absent").length, rate: att.length ? Math.round((present / att.length) * 100) : null };

  const saved = (data.reportRemarks || []).find((r) => r.id === remarkKey(student.id, termName, year)) || null;
  return {
    termName, year, className: cls ? `${cls.name}${cls.year != null ? ` · Year ${cls.year}` : ""}` : "", advisor, guardians,
    academicYear: data.academicYear || "", subjectRows, overall, overallLetter: overall == null ? "" : gradeLetter(overall),
    attendance, best, weak, remarks: { comments: saved?.comments || "", excellent: saved?.excellent || "", improve: saved?.improve || "" },
  };
}
