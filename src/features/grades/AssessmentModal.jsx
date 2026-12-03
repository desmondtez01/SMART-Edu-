import { AlertCircle, Check, Plus, X } from "lucide-react";
import { ASSESSMENT_TERMS, ASSESSMENT_TYPES, SCHOOL_SUBJECTS } from "../../config/academics";

export function AssessmentModal({ form, setForm, isEdit, isFixed, error, onSave, onClose }) {
  const set = (patch) => setForm({ ...form, ...patch });
  const allYears = [7, 8, 9, 10, 11];
  const toggleYear = (y) =>
    set({ years: form.years.includes(y) ? form.years.filter((x) => x !== y) : [...form.years, y].sort((a, b) => a - b) });
  return (
    <div className="sm-modal-overlay" onClick={onClose}>
      <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440, maxHeight: "88vh", overflowY: "auto" }}>
        <div className="sm-modal-head">
          <h3>{isEdit ? "Edit assessment" : "New assessment"}</h3>
          <button className="sm-icon-btn" onClick={onClose}><X size={16} /></button>
        </div>
        {isFixed && (
          <p className="sm-subtle" style={{ marginTop: -6, marginBottom: 12 }}>
            This is one of the fixed per-term slots, so its subject, years, type and term stay locked to the plan — you can still rename it or change the max score.
          </p>
        )}
        <div className="sm-modal-grid">
          <label className="sm-field">
            <span>Title</span>
            <input value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Mid-Year Examination" />
          </label>
          <label className="sm-field">
            <span>Subject</span>
            <select value={form.subject} disabled={isFixed} onChange={(e) => set({ subject: e.target.value })}>
              <option value="">Select subject…</option>
              {SCHOOL_SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
        </div>

        <div className="sm-modal-section-label" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span>Year levels{form.years.length > 0 && <span className="sm-subtle" style={{ textTransform: "none", letterSpacing: 0 }}> · {form.years.length} selected</span>}</span>
          {!isFixed && (
            <button type="button" className="sm-link-btn" onClick={() => set({ years: form.years.length === allYears.length ? [] : [...allYears] })}>
              {form.years.length === allYears.length ? "Clear all" : "Select all (7–11)"}
            </button>
          )}
        </div>
        <div className="sm-chips">
          {allYears.map((y) => (
            <button type="button" key={y} disabled={isFixed} className={`sm-chip-toggle${form.years.includes(y) ? " is-on" : ""}`} onClick={() => toggleYear(y)}>
              {form.years.includes(y) && <Check size={13} />} Year {y}
            </button>
          ))}
        </div>

        <div className="sm-modal-section-label">Type</div>
        <div className="sm-chips">
          {Object.entries(ASSESSMENT_TYPES).map(([key, meta]) => (
            <button
              type="button"
              key={key}
              disabled={isFixed}
              className={`sm-chip-toggle${form.type === key ? " is-on" : ""}`}
              onClick={() => set({ type: key })}
            >
              {form.type === key && <Check size={13} />} {meta.label}
            </button>
          ))}
        </div>
        <div className="sm-modal-section-label">Term</div>
        <div className="sm-chips">
          {ASSESSMENT_TERMS.map((t) => (
            <button
              type="button"
              key={t}
              disabled={isFixed}
              className={`sm-chip-toggle${form.term === t ? " is-on" : ""}`}
              onClick={() => set({ term: t })}
            >
              {form.term === t && <Check size={13} />} {t}
            </button>
          ))}
        </div>
        <div className="sm-modal-grid" style={{ marginTop: 14 }}>
          <label className="sm-field">
            <span>Maximum score</span>
            <input type="number" min="1" value={form.max} onChange={(e) => set({ max: e.target.value })} placeholder="100" />
          </label>
        </div>
        {error && <div className="sm-auth-error" style={{ marginTop: 12 }}><AlertCircle size={14} /> {error}</div>}
        <div className="sm-modal-actions">
          <button className="sm-btn-ghost" type="button" onClick={onClose}>Cancel</button>
          <button className="sm-btn" type="button" onClick={onSave}><Plus size={15} /> {isEdit ? "Save changes" : "Create assessment"}</button>
        </div>
      </div>
    </div>
  );
}
