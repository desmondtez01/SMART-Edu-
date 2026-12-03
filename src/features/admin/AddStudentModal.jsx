import { AlertCircle, Calendar, CheckCircle2, Mail, Plus, X } from "lucide-react";
import { SearchSelect } from "../../components/ui/SearchSelect";
import { ROLE_META } from "../../config/roles";
import { NATIONALITIES } from "../../domain/accounts";

export function AddStudentModal({ form, setForm, classes, parents, data, error, success, saving, onSave, onClose }) {
  const set = (patch) => setForm({ ...form, ...patch });
  const selectedGuardian = parents.find((p) => p.id === form.guardianId) || null;
  const existingKids = selectedGuardian ? data.students.filter((s) => s.parentIds.includes(selectedGuardian.id)) : [];

  return (
    <div className="sm-modal-overlay" onClick={onClose}>
      <div className="sm-modal" onClick={(e) => e.stopPropagation()}>
        {success ? (
          <div className="sm-modal-success">
            <CheckCircle2 size={32} strokeWidth={1.5} color="var(--sage)" />
            <h3>{success.studentName} was added</h3>
            <p>
              Linked to <strong>{success.guardianName}</strong>
              {success.className ? <> and placed in <strong>{success.className}</strong></> : <> — no class assigned yet</>}.
            </p>
            <p className="sm-subtle">
              {success.guardianName} can see this student straight away by signing in as <span className="sm-mono">{success.guardianUsername}</span>.
            </p>
            <button className="sm-btn sm-btn-block" onClick={onClose}>Done</button>
          </div>
        ) : (
          <>
            <div className="sm-modal-head">
              <h3>Add a student</h3>
              <button className="sm-icon-btn" onClick={onClose}><X size={16} /></button>
            </div>

            <div className="sm-modal-section-label">Student details</div>
            <div className="sm-modal-grid">
              <label className="sm-field">
                <span>First name</span>
                <input value={form.firstName} onChange={(e) => set({ firstName: e.target.value })} placeholder="Aisha" />
              </label>
              <label className="sm-field">
                <span>Last name</span>
                <input value={form.lastName} onChange={(e) => set({ lastName: e.target.value })} placeholder="Khan" />
              </label>
              <label className="sm-field">
                <span>Student email <span className="sm-subtle">(optional)</span></span>
                <div className="sm-input-icon"><Mail size={15} /><input value={form.email} onChange={(e) => set({ email: e.target.value })} placeholder="aisha@example.com" /></div>
              </label>
              <label className="sm-field">
                <span>Date of birth</span>
                <div className="sm-input-icon"><Calendar size={15} /><input type="date" value={form.dob} onChange={(e) => set({ dob: e.target.value })} /></div>
              </label>
              <label className="sm-field">
                <span>Gender</span>
                <select value={form.gender} onChange={(e) => set({ gender: e.target.value })}>
                  <option value="">Select…</option>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="other">Other</option>
                  <option value="prefer not to say">Prefer not to say</option>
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
                <span>Class</span>
                <select value={form.classId} onChange={(e) => set({ classId: e.target.value })}>
                  <option value="">Unassigned</option>
                  {classes.map((c) => {
                    const left = c.capacity - c.enrolled;
                    return (
                      <option key={c.id} value={c.id} disabled={left <= 0}>
                        Year {c.year} — {c.name} {left <= 0 ? "(Full)" : `(${left} left)`}
                      </option>
                    );
                  })}
                </select>
              </label>
              <label className="sm-field">
                <span>Enrollment date</span>
                <div className="sm-input-icon"><Calendar size={15} /><input type="date" value={form.enrollmentDate} onChange={(e) => set({ enrollmentDate: e.target.value })} /></div>
              </label>
            </div>

            <div className="sm-modal-section-label">Guardian</div>
            {parents.length === 0 ? (
              <div className="sm-auth-error" style={{ marginBottom: 4 }}>
                <AlertCircle size={14} /> No guardian accounts exist yet. Register one on the Parents tab first, then come back.
              </div>
            ) : (
              <>
                <div className="sm-field" style={{ maxWidth: 380 }}>
                  <span>Select guardian <span className="sm-subtle">({parents.length} registered)</span></span>
                  <SearchSelect
                    value={form.guardianId}
                    onChange={(v) => set({ guardianId: v })}
                    options={parents.map((p) => ({
                      value: p.id,
                      label: p.name + (p.relationship ? ` (${p.relationship})` : ""),
                      sub: [p.username, p.email, p.phone].filter(Boolean).join(" · "),
                    }))}
                    placeholder="Search by name, username, email or phone…"
                    emptyText="No guardian matches — register them on the Parents tab"
                  />
                </div>
                {selectedGuardian && (
                  <div className="sm-guardian-preview">
                    <span className="sm-avatar sm-avatar-sm" style={{ "--chip": ROLE_META.parent?.color }}>
                      {selectedGuardian.name.split(" ").map((x) => x[0]).slice(0, 2).join("").toUpperCase()}
                    </span>
                    <div>
                      <strong>{selectedGuardian.name}</strong>
                      {selectedGuardian.relationship && <span className="sm-subtle"> · {selectedGuardian.relationship}</span>}
                      <div className="sm-subtle" style={{ fontSize: 12 }}>
                        {selectedGuardian.email || selectedGuardian.username}
                        {selectedGuardian.phone ? ` · ${selectedGuardian.phone}` : ""}
                        {existingKids.length > 0 ? ` · already guardian to ${existingKids.map((k) => k.name).join(", ")}` : ""}
                      </div>
                    </div>
                  </div>
                )}
                <p className="sm-subtle" style={{ fontSize: 12, marginTop: 8 }}>
                  Guardians are registered on the Parents tab. More guardians can be linked later from the student's record.
                </p>
              </>
            )}

            {error && <div className="sm-auth-error"><AlertCircle size={14} /> {error}</div>}

            <div className="sm-modal-actions">
              <button className="sm-btn-ghost" type="button" onClick={onClose}>Cancel</button>
              <button className="sm-btn" type="button" onClick={onSave} disabled={saving}>
                <Plus size={15} /> {saving ? "Saving…" : "Add student"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
