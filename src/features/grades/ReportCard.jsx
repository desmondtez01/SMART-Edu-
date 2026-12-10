import { useEffect } from "react";
import { useTenant } from "../../tenancy/TenantContext";
import { FileText, School, X } from "lucide-react";
import { ASSESSMENT_TYPES } from "../../config/academics";
import { gradeLetter } from "../../domain/assessments";
import { signatureFor } from "../../domain/signatures";
import { SignatureLine, SignaturePanel, useFingerprint, useReadGate } from "../signing/SignaturePanel";

export function ReportCard({ data, student, term, rows, onClose, user, persist }) {
  const { schoolName } = useTenant();
  const cls = data.classes.find((c) => student.classIds.includes(c.id));
  const guardians = student.parentIds
    .map((pid) => data.users.find((u) => u.id === pid)?.name)
    .filter(Boolean)
    .join(", ");
  const overall = rows.length
    ? Math.round(rows.reduce((s, r) => s + (r.g.score / r.assessment.max) * 100, 0) / rows.length)
    : 0;
  const today = new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });

  const docKey = `reportCard:${student.id}:${term}`;
  const fingerprint = useFingerprint({ student: student.id, term, rows: rows.map(({ g, assessment }) => [assessment.id, assessment.title, assessment.max, g.score]) });
  const gate = useReadGate();
  const teacherSig = signatureFor(data, docKey, "teacher");
  const headSig = signatureFor(data, docKey, "head");

  // Escape hatch on the overlay itself, so Esc closes it like any other modal.
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="sm-report-overlay" onClick={onClose}>
      <div className="sm-report-shell" onClick={(e) => e.stopPropagation()}>
        <div className="sm-report-actions">
          <button className="sm-btn-ghost" onClick={onClose}><X size={15} /> Close</button>
          <button className="sm-btn" onClick={() => window.print()}>
            <FileText size={15} /> Print / Save as PDF
          </button>
        </div>

        <div className="sm-report">
          <header className="sm-report-head">
            <div className="sm-report-crest"><School size={26} strokeWidth={1.5} /></div>
            <h1>{schoolName}</h1>
            <div className="sm-report-sub">Student Report Card</div>
          </header>

          <div className="sm-report-meta">
            <div><span>Student</span><strong>{student.name}</strong></div>
            <div><span>Class</span><strong>{cls ? `${cls.name} · Year ${cls.year}` : "Unassigned"}</strong></div>
            <div><span>Term</span><strong>{term}</strong></div>
            <div><span>Guardian</span><strong>{guardians || "—"}</strong></div>
            <div><span>Date of issue</span><strong>{today}</strong></div>
            <div><span>Results recorded</span><strong>{rows.length}</strong></div>
          </div>

          <table className="sm-report-table">
            <thead>
              <tr>
                <th>Subject</th><th>Assessment</th>
                <th className="c">Type</th><th className="c">Score</th>
                <th className="c">%</th><th className="c">Grade</th>
              </tr>
            </thead>
            <tbody>
              {[...rows]
                .sort((a, b) => (a.assessment.subject || "").localeCompare(b.assessment.subject || ""))
                .map(({ g, assessment }) => {
                  const pct = Math.round((g.score / assessment.max) * 100);
                  return (
                    <tr key={g.id}>
                      <td className="subj">{assessment.subject || "—"}</td>
                      <td>{assessment.title}</td>
                      <td className="c">{ASSESSMENT_TYPES[assessment.type]?.short || assessment.type}</td>
                      <td className="c mono">{g.score} / {assessment.max}</td>
                      <td className="c mono">{pct}%</td>
                      <td className="c mono grade">{gradeLetter(pct)}</td>
                    </tr>
                  );
                })}
              {rows.length === 0 && (
                <tr><td colSpan={6} style={{ textAlign: "center", padding: 20 }}>No results recorded for this term.</td></tr>
              )}
            </tbody>
          </table>

          <div className="sm-report-overall">
            <span>Term average</span>
            <strong>{overall}%</strong>
            <span className="sm-report-grade-badge">{gradeLetter(overall)}</span>
          </div>

          <div className="sm-report-signs">
            <SignatureLine sig={teacherSig} fingerprint={fingerprint} label="Class teacher" />
            <SignatureLine sig={headSig} fingerprint={fingerprint} label="Head of school" />
            <div><div className="sm-report-line" />Parent / Guardian</div>
          </div>

          <p className="sm-report-note">
            This report reflects assessment results recorded for {term} as of the issue date.
            Grades: A (80+), B (70–79), C (60–69), D (50–59), E (40–49), F (below 40).
          </p>
          <p className="sm-report-note sm-report-brand">Issued via SKYschool · {schoolName}</p>
        </div>
        <div ref={gate.endRef} aria-hidden="true" style={{ height: 1 }} />
        {user && persist && ["teacher", "head"].map((slot) => (
          <SignaturePanel key={slot} data={data} persist={persist} user={user} docType="reportCard" docKey={docKey} slot={slot}
            slotLabel={slot === "teacher" ? "Class teacher" : "Head of school"} fingerprint={fingerprint} read={gate.read} />
        ))}
      </div>
    </div>
  );
}
