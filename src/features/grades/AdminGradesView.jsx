import { useState } from "react";
import { ArrowLeft, FileText, Search, Stamp } from "lucide-react";
import { EmptyState } from "../../components/ui/EmptyState";
import { ASSESSMENT_TERMS, ASSESSMENT_TYPES } from "../../config/academics";
import { gradeYear, studentYearOptions } from "../../domain/students";
import { ReportCard } from "./ReportCard";
import { releaseNotice, releaseState } from "../../domain/reportRelease";
import { useNow } from "../../hooks/useNow";
import { LockedButton } from "../subscription/LockedButton";
import { useTenant } from "../../tenancy/TenantContext";

/* Read-only results browser for admins: find a student, see their complete
   record, and print a report card. Admins can look but never enter scores. */
export function AdminGradesView({ data, restrictSubjects, user, persist }) {
  const { hasFeature } = useTenant();
  const now = useNow();
  const [q, setQ] = useState("");
  const [studentId, setStudentId] = useState("");
  const [yearFilter, setYearFilter] = useState("all");
  const [reportCard, setReportCard] = useState(null); // { student, term, rows }

  const student = data.students.find((s) => s.id === studentId) || null;
  const inScope = (assessment) => !restrictSubjects || restrictSubjects.includes(assessment?.subject);

  // Search by student name, class, or guardian name.
  const results = data.students
    .filter((s) => {
      if (!q.trim()) return true;
      const cls = data.classes.find((c) => s.classIds.includes(c.id));
      const guardians = s.parentIds.map((pid) => data.users.find((u) => u.id === pid)?.name || "");
      const hay = [s.name, cls?.name || "", ...guardians].join(" ").toLowerCase();
      return hay.includes(q.trim().toLowerCase());
    })
    .sort((a, b) => a.name.localeCompare(b.name))
    .slice(0, 8);

  if (!student) {
    return (
      <>
        <p className="sm-subtle" style={{ marginTop: -4, marginBottom: 12 }}>
          {restrictSubjects
            ? `Search for a student to see their record for ${restrictSubjects.length > 1 ? "the subjects you teach" : restrictSubjects[0] || "your subject"}.`
            : "Search for a student to see their full record across every subject and term, and print a report card."}
        </p>
        <div className="sm-input-icon" style={{ marginBottom: 8, maxWidth: 380 }}>
          <Search size={15} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by student, class or guardian…" />
        </div>
        <ul className="sm-pick-list" style={{ maxWidth: 480 }}>
          {results.map((s) => {
            const cls = data.classes.find((c) => s.classIds.includes(c.id));
            const guardians = s.parentIds.map((pid) => data.users.find((u) => u.id === pid)?.name).filter(Boolean);
            const n = (data.grades || []).filter((g) => g.studentId === s.id && inScope(data.assessments?.find((a) => a.id === g.assessmentId))).length;
            return (
              <li key={s.id} onClick={() => setStudentId(s.id)}>
                <span className="sm-avatar sm-avatar-sm" style={{ "--chip": "var(--gold)" }}>
                  {s.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
                </span>
                <div>
                  <div style={{ fontWeight: 500, fontSize: 13.5 }}>{s.name}</div>
                  <div className="sm-subtle" style={{ fontSize: 11.5 }}>
                    {cls?.name || "Unassigned"}{guardians.length ? ` · ${guardians.join(", ")}` : ""}
                  </div>
                </div>
                <span className="sm-subtle sm-mono" style={{ marginLeft: "auto", fontSize: 11.5 }}>{n} result{n === 1 ? "" : "s"}</span>
              </li>
            );
          })}
          {results.length === 0 && <EmptyState text="No students match that search." />}
        </ul>
      </>
    );
  }

  // --- One student's complete record ---
  const cls = data.classes.find((c) => student.classIds.includes(c.id));
  const yearOpts = studentYearOptions(data, student);

  const records = (data.grades || [])
    .filter((g) => g.studentId === student.id)
    .filter((g) => yearFilter === "all" || gradeYear(data, g) === Number(yearFilter))
    .map((g) => ({ g, assessment: (data.assessments || []).find((a) => a.id === g.assessmentId) }))
    .filter((r) => r.assessment)
    .filter((r) => inScope(r.assessment));

  // Group by year, then term — a student may have several years of history.
  const byYear = {};
  records.forEach((r) => {
    const y = gradeYear(data, r.g) ?? "—";
    const term = r.assessment.term || "—";
    byYear[y] = byYear[y] || {};
    (byYear[y][term] = byYear[y][term] || []).push(r);
  });
  const years = Object.keys(byYear).sort((a, b) => Number(b) - Number(a)); // newest year first

  const overall = records.length
    ? Math.round(records.reduce((s, r) => s + (r.g.score / r.assessment.max) * 100, 0) / records.length)
    : null;

  return (
    <>
      <div className="sm-profile-head" style={{ marginBottom: 14 }}>
        <button className="sm-btn-ghost" onClick={() => { setStudentId(""); setYearFilter("all"); }}>
          <ArrowLeft size={15} /> Back
        </button>
        <div className="sm-avatar" style={{ "--chip": "var(--gold)" }}>
          {student.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
        </div>
        <div>
          <div style={{ fontWeight: 600, fontSize: 16 }}>{student.name}</div>
          <div className="sm-subtle" style={{ fontSize: 12.5 }}>
            {cls ? `${cls.name} · Year ${cls.year}` : "Unassigned"}
            {student.enrollmentYear ? ` · joined in Year ${student.enrollmentYear}` : ""}
          </div>
        </div>
        <div className="sm-inline-controls" style={{ marginLeft: "auto" }}>
          {overall != null && (
            <div className="sm-profile-rate">
              <span className="sm-subtle" style={{ fontSize: 11 }}>Overall</span>
              <strong style={{ color: overall >= 70 ? "var(--sage)" : overall >= 50 ? "var(--gold)" : "var(--rust)" }}>{overall}%</strong>
            </div>
          )}
          {yearOpts.length > 1 && (
            <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
              <option value="all">All years</option>
              {yearOpts.map((y) => <option key={y} value={y}>Year {y}</option>)}
            </select>
          )}
        </div>
      </div>

      {years.length === 0 ? (
        <EmptyState text="No results recorded for this student yet." />
      ) : (
        years.map((y) => {
          const terms = ASSESSMENT_TERMS.filter((term) => byYear[y][term]);
          return (
            <div key={y} className="sm-year-block">
              <div className="sm-year-head"><Stamp size={14} /> Year {y}</div>
              {terms.map((term) => {
                const rows = byYear[y][term];
                const avg = Math.round(rows.reduce((s, r) => s + (r.g.score / r.assessment.max) * 100, 0) / rows.length);
                return (
                  <div key={term} className="sm-term-block">
                    <div className="sm-term-head">
                      <h4>{term}</h4>
                      <div className="sm-inline-controls">
                        {(() => { const st = releaseState(data, y, term, now); return st.released ? null : <span className="sm-tag" title="Parents can't see this term yet">Not released · {releaseNotice(st).replace("Scheduled for release on ", "opens ")}</span>; })()}
                        <span className="sm-subtle">Average: <strong>{avg}%</strong></span>
                        {hasFeature("reportCards") ? (
                          <button className="sm-btn-ghost" onClick={() => setReportCard({ student, term: `${term} · Year ${y}`, rows })}>
                            <FileText size={14} /> Report card
                          </button>
                        ) : (
                          <LockedButton feature="reportCards">Report card</LockedButton>
                        )}
                      </div>
                    </div>
                    <table className="sm-table">
                      <thead><tr><th>Subject</th><th>Assessment</th><th>Type</th><th>Score</th><th>%</th></tr></thead>
                      <tbody>
                        {rows
                          .sort((a, b) => (a.assessment.subject || "").localeCompare(b.assessment.subject || ""))
                          .map(({ g, assessment }) => (
                            <tr key={g.id}>
                              <td style={{ fontWeight: 500 }}>{assessment.subject || "—"}</td>
                              <td>{assessment.title}</td>
                              <td><span className={`sm-tag${assessment.type === "exam" ? " sm-tag-exam" : ""}`}>{ASSESSMENT_TYPES[assessment.type]?.short}</span></td>
                              <td className="sm-mono">{g.score}/{assessment.max}</td>
                              <td className="sm-mono">{Math.round((g.score / assessment.max) * 100)}%</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                );
              })}
            </div>
          );
        })
      )}

      {reportCard && (
        <ReportCard
          user={user}
          persist={persist}
          data={data}
          student={reportCard.student}
          term={reportCard.term}
          rows={reportCard.rows}
          onClose={() => setReportCard(null)}
        />
      )}
    </>
  );
}
