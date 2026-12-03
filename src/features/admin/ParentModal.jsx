import { AlertCircle, CheckCircle2, LockKeyhole, Mail, Phone, Plus, UserCircle2, X } from "lucide-react";
import { SearchSelect } from "../../components/ui/SearchSelect";
import { GUARDIAN_RELATIONSHIPS, NATIONALITIES, suggestUsername } from "../../domain/accounts";
import { CredentialsPanel } from "./CredentialsPanel";

/* Register a guardian. Only parents are created here — teacher logins are made
   on the Teachers tab as part of adding the teacher, so there's no general
   "accounts" screen to keep in sync. The login is generated rather than typed,
   the same way teachers are onboarded. */
export function ParentModal({ form, setForm, users, error, success, saving, onSave, onClose }) {
  const set = (patch) => setForm({ ...form, ...patch });
  // Offered as a shortcut — the username stays whatever the admin decides.
  const suggestion = suggestUsername(form.firstName, form.lastName, users || []);

  return (
    <div className="sm-modal-overlay" onClick={onClose}>
      <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460, maxHeight: "88vh", overflowY: "auto" }}>
        {success ? (
          <div className="sm-modal-success">
            <CheckCircle2 size={32} strokeWidth={1.5} color="var(--sage)" />
            <h3>{success.name} was registered</h3>
            <p>Share these sign-in details with them:</p>
            <CredentialsPanel portal="Parent Portal" username={success.username} tempPassword={success.tempPassword} />
            <p className="sm-subtle" style={{ fontSize: 12 }}>Link them to a student from “Add student”.</p>
            <button className="sm-btn sm-btn-block" onClick={onClose}>Done</button>
          </div>
        ) : (
          <>
            <div className="sm-modal-head">
              <h3>Add a parent</h3>
              <button className="sm-icon-btn" onClick={onClose}><X size={16} /></button>
            </div>

            <div className="sm-modal-section-label" style={{ marginTop: 0, paddingTop: 0, borderTop: "none" }}>Guardian details</div>
            <div className="sm-modal-grid">
              <label className="sm-field">
                <span>First name</span>
                <input value={form.firstName} onChange={(e) => set({ firstName: e.target.value })} placeholder="Fatima" />
              </label>
              <label className="sm-field">
                <span>Last name</span>
                <input value={form.lastName} onChange={(e) => set({ lastName: e.target.value })} placeholder="Khan" />
              </label>
              <label className="sm-field">
                <span>Relationship</span>
                <select value={form.relationship} onChange={(e) => set({ relationship: e.target.value })}>
                  <option value="">Select…</option>
                  {GUARDIAN_RELATIONSHIPS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </label>
              <div className="sm-field">
                <span>Nationality</span>
                <SearchSelect
                  value={form.nationality}
                  onChange={(v) => set({ nationality: v })}
                  options={NATIONALITIES.map((n) => ({ value: n, label: n }))}
                  placeholder="Type to search…"
                  emptyText="No nationality matches"
                />
              </div>
              <label className="sm-field">
                <span>Email <span className="sm-subtle">(used as login)</span></span>
                <div className="sm-input-icon"><Mail size={15} /><input type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} placeholder="fatima@example.com" /></div>
              </label>
              <label className="sm-field">
                <span>Phone</span>
                <div className="sm-input-icon"><Phone size={15} /><input value={form.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="+65 9123 4567" /></div>
              </label>
            </div>

            <div className="sm-modal-section-label">Parent portal access</div>
            <div className="sm-modal-grid">
              <label className="sm-field">
                <span>Login username</span>
                <div className="sm-input-icon">
                  <UserCircle2 size={15} />
                  <input value={form.username} onChange={(e) => set({ username: e.target.value })} placeholder="fatima.khan" />
                  {suggestion && suggestion !== form.username && (
                    <button type="button" className="sm-link-btn" style={{ flex: "none" }} onClick={() => set({ username: suggestion })}>
                      Use “{suggestion}”
                    </button>
                  )}
                </div>
              </label>
              <label className="sm-field">
                <span>Temporary password</span>
                <div className="sm-input-icon">
                  <LockKeyhole size={15} />
                  <input value={form.tempPassword} onChange={(e) => set({ tempPassword: e.target.value })} placeholder="At least 6 characters" />
                </div>
              </label>
            </div>
            <p className="sm-subtle" style={{ fontSize: 12, marginTop: 8 }}>
              They'll be prompted to choose their own password the first time they sign in. Link this guardian to a student afterwards from “Add student”.
            </p>

            {error && <div className="sm-auth-error"><AlertCircle size={14} /> {error}</div>}

            <div className="sm-modal-actions">
              <button className="sm-btn-ghost" type="button" onClick={onClose}>Cancel</button>
              <button className="sm-btn" type="button" onClick={onSave} disabled={saving}>
                <Plus size={15} /> {saving ? "Saving…" : "Add parent"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
