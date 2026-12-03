import { useState } from "react";
import { AlertCircle, Check, ShieldAlert, ShieldCheck, X } from "lucide-react";
import { ASSESSMENT_TERMS } from "../../config/academics";
import { CHANGE_TYPES } from "../../domain/changeRequests";

/* Lets admin set real start/end dates for Term 1/2/3, and change the academic
   year label to roll over to a new year. Changing the year doesn't touch any
   existing assessments or grades — they stay tagged to the year they were
   created under — it just means the fixed-assessment sync will build a fresh
   set of slots for the new year on save. */
export function TermDatesModal({ academicYear, termDates, hasPendingRequest, onSaveDirect, onRequestNewYear, onClose }) {
  const [yearLabel, setYearLabel] = useState(academicYear);
  const [dates, setDates] = useState(() => {
    const base = {};
    ASSESSMENT_TERMS.forEach((t) => { base[t] = { start: termDates[t]?.start || "", end: termDates[t]?.end || "" }; });
    return base;
  });
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const isNewYear = yearLabel.trim() !== academicYear;

  const setDate = (term, field, value) => setDates({ ...dates, [term]: { ...dates[term], [field]: value } });

  const save = () => {
    setError("");
    if (!yearLabel.trim()) { setError("Enter an academic year label, e.g. 2026/2027."); return; }
    for (const t of ASSESSMENT_TERMS) {
      const r = dates[t];
      if (!r.start || !r.end) { setError(`Set both a start and end date for ${t}.`); return; }
      if (r.start > r.end) { setError(`${t}'s start date must be before its end date.`); return; }
    }
    for (let i = 1; i < ASSESSMENT_TERMS.length; i++) {
      if (dates[ASSESSMENT_TERMS[i]].start <= dates[ASSESSMENT_TERMS[i - 1]].end) {
        setError(`${ASSESSMENT_TERMS[i]} should start after ${ASSESSMENT_TERMS[i - 1]} ends.`);
        return;
      }
    }
    if (isNewYear) {
      if (hasPendingRequest) { setError("There's already a new-academic-year request awaiting manager approval — withdraw it first if you want to change what's requested."); return; }
      if (reason.trim().length < 10) { setError("Give the manager a reason (at least 10 characters) — they need it to make a decision."); return; }
      onRequestNewYear(yearLabel.trim(), dates, reason.trim());
      setSubmitted(true);
      return;
    }
    onSaveDirect(yearLabel.trim(), dates);
    onClose();
  };

  if (submitted) {
    return (
      <div className="sm-modal-overlay" onClick={onClose}>
        <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 400 }}>
          <div className="sm-modal-head">
            <h3>Sent for approval</h3>
            <button className="sm-icon-btn" onClick={onClose}><X size={16} /></button>
          </div>
          <div className="sm-privacy-note">
            <ShieldCheck size={14} />
            <span>A manager needs to approve opening {yearLabel.trim()} before anything changes. {academicYear} stays active, and nothing here is deleted or overwritten in the meantime.</span>
          </div>
          <div className="sm-modal-actions">
            <button className="sm-btn" type="button" onClick={onClose}>Done</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="sm-modal-overlay" onClick={onClose}>
      <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440, maxHeight: "88vh", overflowY: "auto" }}>
        <div className="sm-modal-head">
          <h3>Term dates &amp; academic year</h3>
          <button className="sm-icon-btn" onClick={onClose}><X size={16} /></button>
        </div>
        <label className="sm-field" style={{ marginBottom: 14 }}>
          <span>Academic year</span>
          <input value={yearLabel} onChange={(e) => setYearLabel(e.target.value)} placeholder="2026/2027" />
        </label>
        {ASSESSMENT_TERMS.map((t) => (
          <div key={t} className="sm-modal-grid" style={{ marginBottom: 10 }}>
            <label className="sm-field">
              <span>{t} start</span>
              <input type="date" value={dates[t].start} onChange={(e) => setDate(t, "start", e.target.value)} />
            </label>
            <label className="sm-field">
              <span>{t} end</span>
              <input type="date" value={dates[t].end} onChange={(e) => setDate(t, "end", e.target.value)} />
            </label>
          </div>
        ))}
        {isNewYear && (
          <>
            <div className="sm-privacy-note">
              <ShieldAlert size={14} />
              <span>
                {CHANGE_TYPES.academicYear.why} {academicYear}'s assessments and grades stay exactly as they are —
                this only takes effect once a manager approves it.
              </span>
            </div>
            <label className="sm-field" style={{ marginTop: 10 }}>
              <span>Reason for the manager</span>
              <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Starting Term 1 of the 2026/2027 academic year." />
            </label>
          </>
        )}
        {error && <div className="sm-auth-error"><AlertCircle size={14} /> {error}</div>}
        <div className="sm-modal-actions">
          <button className="sm-btn-ghost" type="button" onClick={onClose}>Cancel</button>
          <button className="sm-btn" type="button" onClick={save}>
            {isNewYear ? <><ShieldCheck size={15} /> Submit for approval</> : <><Check size={15} /> Save</>}
          </button>
        </div>
      </div>
    </div>
  );
}
