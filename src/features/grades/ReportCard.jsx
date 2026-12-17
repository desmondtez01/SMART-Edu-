import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { FileText, School, X } from "lucide-react";
import { useTenant } from "../../tenancy/TenantContext";
import { GRADE_SCALE, buildReportModel, remarkKey } from "../../domain/reportCard";
import { signatureFor } from "../../domain/signatures";
import { fmtDate } from "../../lib/dates";
import { SignatureLine, SignaturePanel, SignatureSummary, useFingerprint, useReadGate } from "../signing/SignaturePanel";

const dash = <span className="rc-na">—</span>;
const orLines = (text) => (text ? text : "");

function Cell({ v, on }) {
  return <td className={`rc-c ${on ? "is-on" : ""}`}>{v ? <><strong>{v.letter}</strong><span className="rc-pct">{v.pct}%</span></> : dash}</td>;
}

/* Printable student report card. Structure follows a classic "home school" card: banner header, details grid,
   term-by-term subject table, remarks, behaviour/attendance + grading key, signatures. */
export function ReportCard({ data, student, term, rows, onClose, user, persist }) {
  const { schoolName, schoolId } = useTenant();
  const model = useMemo(() => buildReportModel({ data, student, term, rows }), [data, student, term, rows]);
  const [paper, setPaper] = useState("A4");
  const staff = !!user && !!persist && user.role !== "parent";
  const key = remarkKey(student.id, model.termName, model.year);
  const [draft, setDraft] = useState(model.remarks);
  const [savedMsg, setSavedMsg] = useState("");
  const { comments: rc0, excellent: rx0, improve: ri0 } = model.remarks;
  useEffect(() => { setDraft({ comments: rc0, excellent: rx0, improve: ri0 }); }, [rc0, rx0, ri0]);

  /* The signature identity must be the SAME for everyone who opens this card (admin, teacher, parent).
     It used to be built from the caller's own term label ("Term 1 · Year 7" for staff, "Term 1" for parents) and
     from the caller's row order, so parents never matched the signature staff had saved. Now both come from the
     school's data: student + term + academic year, and the student's term results sorted by assessment id. */
  const docKey = `reportCard:${student.id}:${model.termName}:${model.year ?? ""}`;
  const resultsForSignature = useMemo(() => {
    const byId = new Map((data.assessments || []).map((a) => [a.id, a]));
    return (data.grades || [])
      .filter((g) => g.studentId === student.id && (model.year == null || g.year === model.year))
      .map((g) => [byId.get(g.assessmentId), g])
      .filter(([a]) => a && a.term === model.termName)
      .map(([a, g]) => [a.id, a.title, a.max, g.score])
      .sort((x, y) => String(x[0]).localeCompare(String(y[0])));
  }, [data.assessments, data.grades, student.id, model.year, model.termName]);
  const fingerprint = useFingerprint({ student: student.id, term: model.termName, year: model.year ?? null, rows: resultsForSignature, remarks: model.remarks });
  const gate = useReadGate();
  const teacherSig = signatureFor(data, docKey, "teacher");
  const headSig = signatureFor(data, docKey, "head");
  const today = fmtDate(new Date().toISOString().slice(0, 10));

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape" && !/TEXTAREA|INPUT/.test(document.activeElement?.tagName || "")) onClose(); };
    document.addEventListener("keydown", onKey);
    document.body.classList.add("sm-printing-doc");
    return () => { document.removeEventListener("keydown", onKey); document.body.classList.remove("sm-printing-doc"); };
  }, [onClose]);

  const saveRemarks = () => {
    const rec = { id: key, studentId: student.id, term: model.termName, year: model.year, ...draft, updatedBy: user.id, updatedAt: new Date().toISOString() };
    persist({ ...data, reportRemarks: [...(data.reportRemarks || []).filter((r) => r.id !== key), rec] });
    setSavedMsg("Remarks saved.");
  };
  const comments = model.remarks.comments;
  const excellent = model.remarks.excellent || (model.best.length ? model.best.slice(0, 3).join(", ") : "");
  const improve = model.remarks.improve || (model.weak.length ? model.weak.slice(0, 3).join(", ") : "");
  const att = model.attendance;

  return createPortal(
    <div className="sm-root sm-portal">
      <style>{`@media print { @page { size: ${paper}; margin: 9mm; } }`}</style>
      <div className="sm-report-overlay" onClick={onClose}>
        <div className="sm-report-shell" onClick={(e) => e.stopPropagation()}>
          <div className="sm-report-actions">
            <label className="rc-paper">Paper
              <select value={paper} onChange={(e) => setPaper(e.target.value)} aria-label="Paper size"><option value="A4">A4</option><option value="Letter">Letter</option></select>
            </label>
            <button className="sm-btn-ghost" onClick={onClose}><X size={15} /> Close</button>
            <button className="sm-btn" onClick={() => window.print()}><FileText size={15} /> Print / Save as PDF</button>
          </div>

          <div className="sm-report rc" data-paper={paper}>
            <header className="rc-banner">
              <div className="rc-banner-text">
                <h1>{schoolName}</h1>
                <p>Student Report Card{schoolId ? <span> · {schoolId}</span> : null}</p>
              </div>
              <div className="rc-crest" aria-hidden="true"><School size={30} strokeWidth={1.6} /></div>
            </header>

            <section className="rc-meta">
              <div className="rc-row"><span className="rc-label">Name of student</span><span className="rc-value">{student.name}</span></div>
              <div className="rc-row"><span className="rc-label">School year</span><span className="rc-value">{model.academicYear || (model.year != null ? `Year ${model.year}` : "—")}</span></div>
              <div className="rc-row"><span className="rc-label">Class</span><span className="rc-value">{model.className || "Unassigned"}</span></div>
              <div className="rc-row"><span className="rc-label">Term</span><span className="rc-value">{model.termName || "—"}</span></div>
              <div className="rc-row"><span className="rc-label">Advisor</span><span className="rc-value">{model.advisor || "—"}</span></div>
              <div className="rc-row"><span className="rc-label">Guardian</span><span className="rc-value">{model.guardians.join(", ") || "—"}</span></div>
            </section>
            <div className="rc-band" />

            <table className="rc-table">
              <thead>
                <tr>
                  <th className="rc-subject">Subject</th>
                  {["Term 1", "Term 2", "Term 3"].map((t) => <th key={t} className={`rc-c ${t === model.termName ? "is-on" : ""}`}>{t.replace("Term ", "T")}</th>)}
                  <th>Results · {model.termName || "term"}</th>
                </tr>
              </thead>
              <tbody>
                {model.subjectRows.map((s) => (
                  <tr key={s.subject}>
                    <td className="rc-subject">{s.subject}</td>
                    {["Term 1", "Term 2", "Term 3"].map((t) => <Cell key={t} v={s.perTerm[t]} on={t === model.termName} />)}
                    <td className="rc-feedback">{s.details.length ? s.details.map((d) => `${d.kind} ${d.score}/${d.max}`).join(" · ") : dash}</td>
                  </tr>
                ))}
                {model.subjectRows.length === 0 && <tr><td colSpan={5} className="rc-empty">No results recorded for this student yet.</td></tr>}
              </tbody>
            </table>

            <div className="rc-band" />
            <section className="rc-summary">
              <div><span className="rc-label">Term average</span><strong>{model.overall == null ? "—" : `${model.overall}%`}</strong></div>
              <div><span className="rc-label">Overall grade</span><strong className="rc-badge">{model.overallLetter || "—"}</strong></div>
              <div><span className="rc-label">Subjects graded</span><strong>{model.subjectRows.filter((s) => s.perTerm[model.termName]).length}</strong></div>
              <div><span className="rc-label">Attendance</span><strong>{att.rate == null ? "—" : `${att.rate}%`}</strong></div>
            </section>

            <section className="rc-remarks">
              <div className="rc-row"><span className="rc-label">Teacher comments</span><span className="rc-value rc-multi">{orLines(comments)}</span></div>
              <div className="rc-row"><span className="rc-label">Excellent in</span><span className="rc-value">{excellent}</span></div>
              <div className="rc-row"><span className="rc-label">Can improve in</span><span className="rc-value">{improve}</span></div>
            </section>

            <section className="rc-lower">
              <div className="rc-panel">
                <h4>Attendance</h4>
                <dl>
                  <div><dt>Days present</dt><dd>{att.total ? att.present : "—"}</dd></div>
                  <div><dt>Days absent</dt><dd>{att.total ? att.absent : "—"}</dd></div>
                  <div><dt>Days recorded</dt><dd>{att.total || "—"}</dd></div>
                  <div><dt>Attendance rate</dt><dd>{att.rate == null ? "—" : `${att.rate}%`}</dd></div>
                </dl>
              </div>
              <div className="rc-panel">
                <h4>Grading system</h4>
                <dl>{GRADE_SCALE.map(([l, range, name]) => <div key={l}><dt>{l}: {name}</dt><dd>{range}</dd></div>)}</dl>
              </div>
            </section>

            <section className="rc-signs">
              <SignatureLine sig={teacherSig} fingerprint={fingerprint} label="Class teacher" />
              <SignatureLine sig={headSig} fingerprint={fingerprint} label="Head of school" />
              <div><div style={{ minHeight: 44 }} /><div className="sm-report-line" />Parent / Guardian</div>
              <div><div style={{ minHeight: 44, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>{today}</div><div className="sm-report-line" />Date of issue</div>
            </section>
            <p className="rc-foot">Grades are averages of the assessments recorded for each term as of the issue date. Issued via SKYschool · {schoolName}</p>
          </div>

          <div ref={gate.endRef} aria-hidden="true" style={{ height: 1 }} />
          <SignatureSummary data={data} docKey={docKey} fingerprint={fingerprint} slots={[["teacher", "Class teacher"], ["head", "Head of school"]]} />
          {staff && (
            <div className="sm-sign-panel rc-editor">
              <strong>Remarks for {student.name} · {model.termName}</strong>
              <p className="sm-subtle" style={{ margin: "4px 0 8px" }}>Shown on the printed card. Leave "Excellent in / Can improve in" blank to fill them from the highest and lowest subjects. Changing remarks voids earlier signatures.</p>
              <label className="sm-field"><span>Teacher comments</span><textarea rows={3} value={draft.comments} onChange={(e) => { setDraft({ ...draft, comments: e.target.value }); setSavedMsg(""); }} /></label>
              <div className="sm-modal-grid" style={{ marginTop: 8 }}>
                <label className="sm-field"><span>Excellent in</span><input value={draft.excellent} onChange={(e) => { setDraft({ ...draft, excellent: e.target.value }); setSavedMsg(""); }} /></label>
                <label className="sm-field"><span>Can improve in</span><input value={draft.improve} onChange={(e) => { setDraft({ ...draft, improve: e.target.value }); setSavedMsg(""); }} /></label>
              </div>
              <div className="sm-modal-actions">{savedMsg && <span className="sm-subtle">{savedMsg}</span>}<button className="sm-btn" type="button" onClick={saveRemarks}>Save remarks</button></div>
            </div>
          )}
          {user && persist && ["teacher", "head"].map((slot) => (
            <SignaturePanel key={slot} data={data} persist={persist} user={user} docType="reportCard" docKey={docKey} slot={slot}
              slotLabel={slot === "teacher" ? "Class teacher" : "Head of school"} fingerprint={fingerprint} read={gate.read} />
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
}
