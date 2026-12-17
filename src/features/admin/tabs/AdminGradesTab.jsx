import { useState } from "react";
import { CalendarDays, GraduationCap, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useDeleteGuard } from "../../../components/DeleteGuard";
import { Card } from "../../../components/ui/Card";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ASSESSMENT_TERMS, ASSESSMENT_TYPES } from "../../../config/academics";
import { computeCurrentTerm } from "../../../domain/assessments";
import { BLANK_ASSESS_FORM } from "../../../domain/forms";
import { yearsRangeLabel } from "../../../domain/students";
import { PendingRequestNote } from "../PendingRequestNote";
import { AdminGradesView } from "../../grades/AdminGradesView";
import { AdminScoreModal } from "../../grades/AdminScoreModal";
import { AssessmentModal } from "../../grades/AssessmentModal";
import { ReportReleaseCard } from "../../grades/ReportReleaseCard";
import { TermDatesModal } from "../../grades/TermDatesModal";
import { fmtDate, todayISO } from "../../../lib/dates";
import { uid } from "../../../lib/ids";

export function AdminGradesTab({ data, persist, user }) {
  const { requestDelete } = useDeleteGuard();

  const [showAssessModal, setShowAssessModal] = useState(false);

  const [assessForm, setAssessForm] = useState(BLANK_ASSESS_FORM);

  const [assessError, setAssessError] = useState("");

  const [editingAssessId, setEditingAssessId] = useState(null);

  const [scoringAssessmentId, setScoringAssessmentId] = useState(null);

  const [assessSubjectFilter, setAssessSubjectFilter] = useState("all");

  const [assessYearFilter, setAssessYearFilter] = useState("all");

  const [assessYearFilterAcademic, setAssessYearFilterAcademic] = useState(data.academicYear || "2025/2026");

  const computedCurrentTerm = computeCurrentTerm(data.termDates, todayISO());

  const [assessTermFilter, setAssessTermFilter] = useState(computedCurrentTerm || "all");

  const [showTermDatesModal, setShowTermDatesModal] = useState(false);

  const saveTermDatesDirect = (academicYear, termDates) => persist({ ...data, academicYear, termDates });

  const pendingYearRequest = (data.changeRequests || []).find((r) => r.type === "academicYear" && r.status === "pending");

  const openAddAssessment = () => {
    setEditingAssessId(null);
    setAssessForm(BLANK_ASSESS_FORM);
    setAssessError("");
    setShowAssessModal(true);
  };

  const openEditAssessment = (a) => {
    setEditingAssessId(a.id);
    setAssessForm({ title: a.title, type: a.type, term: a.term, max: String(a.max), subject: a.subject || "", years: a.years ? [...a.years] : [] });
    setAssessError("");
    setShowAssessModal(true);
  };

  const saveAssessment = () => {
    setAssessError("");
    if (!assessForm.title.trim()) { setAssessError("Give the assessment a title."); return; }
    if (!assessForm.subject) { setAssessError("Select the subject this assessment is for."); return; }
    if (assessForm.years.length === 0) { setAssessError("Select at least one year level."); return; }
    const max = Number(assessForm.max);
    if (!max || max <= 0) { setAssessError("Enter a valid maximum score (e.g. 100)."); return; }
    const common = {
      title: assessForm.title.trim(),
      type: assessForm.type,
      term: assessForm.term,
      max,
      subject: assessForm.subject,
      years: [...assessForm.years].sort((a, b) => a - b),
    };
    const assessments = data.assessments || [];
    if (editingAssessId) {
      persist({
        ...data,
        assessments: assessments.map((a) => {
          if (a.id !== editingAssessId) return a;
          if (a.fixedSlot) return { ...a, title: common.title, max: common.max };
          return { ...a, ...common };
        }),
      });
    } else {
      persist({ ...data, assessments: [{ id: uid("as"), ...common, createdDate: todayISO() }, ...assessments] });
    }
    setShowAssessModal(false);
  };

  const removeAssessment = (id) => {
    persist({
      ...data,
      assessments: (data.assessments || []).filter((a) => a.id !== id),
      grades: data.grades.filter((g) => g.assessmentId !== id),
    });
  };

  const cancelChangeRequest = (id) => {
    persist({ ...data, changeRequests: (data.changeRequests || []).filter((r) => r.id !== id) });
  };

  const submitAcademicYearRequest = (yearLabel, termDates, reason) => {
    const req = {
      id: uid("cr"),
      type: "academicYear",
      studentId: null,
      fromValue: data.academicYear || "2025/2026",
      toValue: { academicYear: yearLabel, termDates },
      reason,
      requestedBy: user?.id || "u-admin1",
      requestedAt: new Date().toISOString(),
      status: "pending",
      decidedBy: null,
      decidedAt: null,
      decisionNote: "",
    };
    persist({ ...data, changeRequests: [req, ...(data.changeRequests || [])] });
  };

  const allAssessments = data.assessments || [];
  const activeAcademicYear = data.academicYear || "2025/2026";
  const yearsInUse = [...new Set(allAssessments.map((a) => a.academicYear).filter(Boolean))];
  if (!yearsInUse.includes(activeAcademicYear)) yearsInUse.push(activeAcademicYear);
  yearsInUse.sort().reverse();
  const assessments = [...allAssessments]
    .filter((a) => (a.academicYear || activeAcademicYear) === assessYearFilterAcademic)
    .filter((a) => assessSubjectFilter === "all" || a.subject === assessSubjectFilter)
    .filter((a) => assessYearFilter === "all" || (a.years || []).includes(Number(assessYearFilter)))
    .filter((a) => assessTermFilter === "all" || a.term === assessTermFilter)
    .sort((a, b) => {
      const termDiff = ASSESSMENT_TERMS.indexOf(a.term) - ASSESSMENT_TERMS.indexOf(b.term);
      if (termDiff !== 0) return termDiff;
      return (a.subject || "").localeCompare(b.subject || "") || (a.fixedSlot || "").localeCompare(b.fixedSlot || "");
    });
  const subjectsInUse = [...new Set(allAssessments.map((a) => a.subject).filter(Boolean))].sort();
  const grades = data.grades || [];
  const filtersActive = assessSubjectFilter !== "all" || assessYearFilter !== "all" || assessTermFilter !== "all";
  const isNarrowedDown = assessSubjectFilter !== "all" || assessYearFilter !== "all";
  const termRangeLabel = (term) => {
    const r = data.termDates && data.termDates[term];
    if (!r || !r.start) return "no dates set";
    return `${fmtDate(r.start)} – ${fmtDate(r.end)}`;
  };
  return (
    <>
      <Card
        title="Assessments"
        eyebrow="Admin · Exams & continuous assessment"
        right={<button className="sm-btn" onClick={openAddAssessment}><Plus size={15} /> Add extra assessment</button>}
      >
        <p className="sm-subtle" style={{ marginTop: -4, marginBottom: 12 }}>
          Every subject a teacher is assigned to automatically gets 2 Continuous Assessments and 1 Term Exam each term — no need to create these yourself. Use "Add extra assessment" only for something beyond that fixed plan (e.g. a pop quiz). Teachers enter scores from their Grades tab, and you can enter or correct scores here too.
        </p>

        <div className="sm-current-term-bar">
          <CalendarDays size={15} style={{ color: "var(--navy)", flexShrink: 0 }} />
          <span><strong>{activeAcademicYear}</strong></span>
          <span className="sm-subtle">·</span>
          {computedCurrentTerm ? (
            <span>Currently in <strong>{computedCurrentTerm}</strong> <span className="sm-subtle">({termRangeLabel(computedCurrentTerm)})</span></span>
          ) : (
            <span className="sm-subtle">Between terms — no term is currently open based on the dates below.</span>
          )}
          <button className="sm-btn-ghost" style={{ marginLeft: "auto" }} onClick={() => setShowTermDatesModal(true)}>
            <Pencil size={13} /> Edit term dates / new academic year
          </button>
        </div>
        {pendingYearRequest && (
          <div style={{ marginBottom: 14 }}>
            <PendingRequestNote data={data} req={pendingYearRequest} onCancel={() => cancelChangeRequest(pendingYearRequest.id)} />
          </div>
        )}
        <p className="sm-subtle" style={{ marginTop: -6, marginBottom: 14 }}>
          Teachers can only enter scores for a term once its start date arrives — they won't see or be able to touch a future term early. This is driven entirely by the dates above, not a manual switch.
        </p>

        <div className="sm-filter-row">
          <label className="sm-filter-field">
            <span>Academic year</span>
            <select value={assessYearFilterAcademic} onChange={(e) => setAssessYearFilterAcademic(e.target.value)}>
              {yearsInUse.map((y) => <option key={y} value={y}>{y}{y === activeAcademicYear ? " (current)" : ""}</option>)}
            </select>
          </label>
          <label className="sm-filter-field">
            <span>Subject</span>
            <select value={assessSubjectFilter} onChange={(e) => setAssessSubjectFilter(e.target.value)}>
              <option value="all">All subjects</option>
              {subjectsInUse.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label className="sm-filter-field">
            <span>Year</span>
            <select value={assessYearFilter} onChange={(e) => setAssessYearFilter(e.target.value)}>
              <option value="all">All years</option>
              {[7, 8, 9, 10, 11].map((y) => <option key={y} value={y}>Year {y}</option>)}
            </select>
          </label>
          <label className="sm-filter-field">
            <span>Term</span>
            <select value={assessTermFilter} onChange={(e) => setAssessTermFilter(e.target.value)}>
              <option value="all">All terms</option>
              {ASSESSMENT_TERMS.map((t) => <option key={t} value={t}>{t}{t === computedCurrentTerm ? " (current)" : ""}</option>)}
            </select>
          </label>
          {filtersActive && (
            <button className="sm-btn-ghost" type="button" onClick={() => { setAssessSubjectFilter("all"); setAssessYearFilter("all"); setAssessTermFilter("all"); }}>
              Clear filters
            </button>
          )}
          {isNarrowedDown && <span className="sm-subtle" style={{ marginLeft: "auto" }}>{assessments.length} of {allAssessments.length} assessments</span>}
        </div>

        {!isNarrowedDown ? (
          <div className="sm-narrow-prompt">
            <Search size={18} style={{ color: "var(--ink-soft)" }} />
            <div>
              <strong>{allAssessments.length} assessment{allAssessments.length === 1 ? "" : "s"} on file</strong>
              <p className="sm-subtle" style={{ margin: "2px 0 0" }}>All of them are kept — nothing here is hidden or deleted. Pick a subject or year level above to see the list, so this page doesn't turn into one giant scroll before you reach Results below.</p>
            </div>
          </div>
        ) : (
        <table className="sm-table">
          <thead><tr><th>Assessment</th><th>Subject</th><th>Years</th><th>Type</th><th>Term</th><th>Max</th><th>Scores</th><th></th></tr></thead>
          <tbody>
            {assessments.map((a) => {
              const count = grades.filter((g) => g.assessmentId === a.id).length;
              return (
                <tr key={a.id}>
                  <td style={{ fontWeight: 500 }}>
                    {a.title} {a.fixedSlot && <span className="sm-tag" style={{ marginLeft: 6 }}>Fixed</span>}
                  </td>
                  <td>{a.subject ? <span className="sm-tag">{a.subject}</span> : <span className="sm-subtle">—</span>}</td>
                  <td className="sm-mono" style={{ fontSize: 12 }}>{a.years && a.years.length ? yearsRangeLabel(a.years) : "—"}</td>
                  <td><span className={`sm-tag${a.type === "exam" ? " sm-tag-exam" : ""}`}>{ASSESSMENT_TYPES[a.type]?.short || a.type}</span></td>
                  <td className="sm-mono" style={{ fontSize: 12 }}>
                    {a.term}{a.term === computedCurrentTerm && <span className="sm-tag" style={{ marginLeft: 4 }}>Current</span>}
                  </td>
                  <td className="sm-mono">{a.max}</td>
                  <td className="sm-mono">{count}</td>
                  <td className="sm-row-actions">
                    <button className="sm-icon-btn" onClick={() => setScoringAssessmentId(a.id)} title="Enter / edit scores"><GraduationCap size={15} /></button>
                    <button className="sm-icon-btn" onClick={() => openEditAssessment(a)} title="Edit"><Pencil size={15} /></button>
                    {a.fixedSlot ? (
                      <span className="sm-icon-btn" style={{ opacity: 0.35, cursor: "default" }} title="Part of the fixed per-term plan — it'll just regenerate if removed">
                        <Trash2 size={15} />
                      </span>
                    ) : (
                      <button className="sm-icon-btn" onClick={() => requestDelete({ label: `assessment "${a.title}"`, detail: count > 0 ? `${count} score${count === 1 ? "" : "s"} recorded` : "", onConfirm: () => removeAssessment(a.id) })} title="Delete"><Trash2 size={15} /></button>
                    )}
                  </td>
                </tr>
              );
            })}
            {assessments.length === 0 && (
              <tr><td colSpan={8}><EmptyState text={allAssessments.length === 0 ? "No assessments yet — assign a teacher to a subject under Teachers, and their term assessments will appear here." : "No assessments match these filters."} /></td></tr>
            )}
          </tbody>
        </table>
        )}
      </Card>

      <ReportReleaseCard data={data} persist={persist} user={user} />

      <Card title="Results" eyebrow="Admin · Search by student">
        <AdminGradesView data={data} user={user} persist={persist} />
      </Card>

      {scoringAssessmentId && (
        <AdminScoreModal
          data={data}
          persist={persist}
          assessment={assessments.find((a) => a.id === scoringAssessmentId)}
          onClose={() => setScoringAssessmentId(null)}
        />
      )}

      {showTermDatesModal && (
        <TermDatesModal
          academicYear={data.academicYear || "2025/2026"}
          termDates={data.termDates || {}}
          hasPendingRequest={!!pendingYearRequest}
          onSaveDirect={saveTermDatesDirect}
          onRequestNewYear={submitAcademicYearRequest}
          onClose={() => setShowTermDatesModal(false)}
        />
      )}

      {showAssessModal && (
        <AssessmentModal
          form={assessForm}
          setForm={setAssessForm}
          isEdit={!!editingAssessId}
          isFixed={!!editingAssessId && !!(data.assessments || []).find((a) => a.id === editingAssessId)?.fixedSlot}
          error={assessError}
          onSave={saveAssessment}
          onClose={() => setShowAssessModal(false)}
        />
      )}
    </>
  );
}
