import { AlertCircle, Check, CheckCircle2, LockKeyhole, Mail, Phone, Plus, UserCircle2, X } from "lucide-react";
import { SCHOOL_SUBJECTS } from "../../config/academics";
import { suggestUsername } from "../../domain/accounts";
import { CredentialsPanel } from "./CredentialsPanel";

export function TeacherModal({ form, setForm, users, isEdit, error, success, saving, onSave, onClose }) {
  const set = (patch) => setForm({ ...form, ...patch });

  // Offered as a shortcut — the username stays whatever the admin decides.
  const suggestion = isEdit ? "" : suggestUsername(form.firstName, form.lastName, users || []);

  const toggleSubject = (s) =>
    set({ subjects: form.subjects.includes(s) ? form.subjects.filter((x) => x !== s) : [...form.subjects, s] });
  const toggleYear = (y) =>
    set({ years: form.years.includes(y) ? form.years.filter((x) => x !== y) : [...form.years, y].sort((a, b) => a - b) });

  const allYears = [7, 8, 9, 10, 11];

  return (
    <div className="sm-modal-overlay" onClick={onClose}>
      <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 480, maxHeight: "88vh", overflowY: "auto" }}>
        {success ? (
          <div className="sm-modal-success">
            <CheckCircle2 size={32} strokeWidth={1.5} color="var(--sage)" />
            <h3>{success.name} was added</h3>
            <p>Share these sign-in details with them:</p>
            <CredentialsPanel portal="Teacher Portal" username={success.username} tempPassword={success.tempPassword} />
            <button className="sm-btn sm-btn-block" onClick={onClose}>Done</button>
          </div>
        ) : (
          <>
            <div className="sm-modal-head">
              <h3>{isEdit ? "Edit teacher" : "Add a teacher"}</h3>
              <button className="sm-icon-btn" onClick={onClose}><X size={16} /></button>
            </div>

            <div className="sm-modal-section-label">Personal details</div>
            <div className="sm-modal-grid">
              <label className="sm-field">
                <span>First name</span>
                <input value={form.firstName} onChange={(e) => set({ firstName: e.target.value })} placeholder="James" />
              </label>
              <label className="sm-field">
                <span>Last name</span>
                <input value={form.lastName} onChange={(e) => set({ lastName: e.target.value })} placeholder="Carter" />
              </label>
              <label className="sm-field">
                <span>Email <span className="sm-subtle">(used as login)</span></span>
                <div className="sm-input-icon"><Mail size={15} /><input type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} placeholder="james.carter@school.edu" /></div>
              </label>
              <label className="sm-field">
                <span>Phone <span className="sm-subtle">(optional)</span></span>
                <div className="sm-input-icon"><Phone size={15} /><input value={form.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="+65 8123 4567" /></div>
              </label>
            </div>

            <div className="sm-modal-section-label">
              Subjects taught
              {form.subjects.length > 0 && <span className="sm-subtle" style={{ textTransform: "none", letterSpacing: 0 }}> · {form.subjects.length} selected</span>}
            </div>
            <div className="sm-chips">
              {SCHOOL_SUBJECTS.map((s) => (
                <button
                  type="button"
                  key={s}
                  className={`sm-chip-toggle${form.subjects.includes(s) ? " is-on" : ""}`}
                  onClick={() => toggleSubject(s)}
                >
                  {form.subjects.includes(s) && <Check size={13} />} {s}
                </button>
              ))}
            </div>

            <div className="sm-modal-section-label" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span>Year levels taught</span>
              <button
                type="button"
                className="sm-link-btn"
                onClick={() => set({ years: form.years.length === allYears.length ? [] : [...allYears] })}
              >
                {form.years.length === allYears.length ? "Clear all" : "Select all (7–11)"}
              </button>
            </div>
            <div className="sm-chips">
              {allYears.map((y) => (
                <button
                  type="button"
                  key={y}
                  className={`sm-chip-toggle${form.years.includes(y) ? " is-on" : ""}`}
                  onClick={() => toggleYear(y)}
                >
                  {form.years.includes(y) && <Check size={13} />} Year {y}
                </button>
              ))}
            </div>

            <div className="sm-modal-section-label">Teacher portal access</div>
            <div className="sm-modal-grid">
              <label className="sm-field">
                <span>Login username</span>
                <div className="sm-input-icon">
                  <UserCircle2 size={15} />
                  <input value={form.username} onChange={(e) => set({ username: e.target.value })} placeholder="james.carter" />
                  {suggestion && suggestion !== form.username && (
                    <button type="button" className="sm-link-btn" style={{ flex: "none" }} onClick={() => set({ username: suggestion })}>
                      Use “{suggestion}”
                    </button>
                  )}
                </div>
              </label>
              {!isEdit && (
                <label className="sm-field">
                  <span>Temporary password</span>
                  <div className="sm-input-icon">
                    <LockKeyhole size={15} />
                    <input value={form.tempPassword} onChange={(e) => set({ tempPassword: e.target.value })} placeholder="At least 6 characters" />
                  </div>
                </label>
              )}
            </div>
            <p className="sm-subtle" style={{ fontSize: 12, marginTop: 8 }}>
              {isEdit
                ? "The username is how they sign in — separate from their email address."
                : "They'll be prompted to choose their own password the first time they sign in."}
            </p>

            {error && <div className="sm-auth-error" style={{ marginTop: 12 }}><AlertCircle size={14} /> {error}</div>}
            <div className="sm-modal-actions">
              <button className="sm-btn-ghost" type="button" onClick={onClose}>Cancel</button>
              <button className="sm-btn" type="button" onClick={onSave} disabled={saving}>
                <Plus size={15} /> {saving ? "Saving…" : isEdit ? "Save changes" : "Add teacher"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
