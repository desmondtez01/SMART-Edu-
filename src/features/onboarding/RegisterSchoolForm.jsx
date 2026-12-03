import { useMemo, useState } from "react";
import { AlertCircle, Eye, EyeOff, RefreshCw, UserPlus } from "lucide-react";
import { registerSchool } from "../../services/onboardingService";
import { BILLING_CYCLES, CENTER_TYPES, PLANS, PLAN_ORDER, TRIAL_DAYS } from "../../tenancy/plans";
import { REGION_CODES, generateSchoolId, normalizeSchoolId } from "../../tenancy/schoolId";
import { money } from "../../lib/format";

const Field = ({ label, error, hint, children }) => (
  <label className="sm-field">
    <span>{label}</span>
    {children}
    {hint && !error && <small className="sm-field-hint">{hint}</small>}
    {error && <small className="sm-field-error">{error}</small>}
  </label>
);

/* Registers a new school/center. `onRegistered(result)` receives
   { school, session, accounts } after the tenant dataset has been created. */
export function RegisterSchoolForm({ registry, onRegistered, onCancel, submitLabel = "Register & create workspace" }) {
  const existingIds = useMemo(() => registry.schools.map((s) => s.schoolId), [registry]);
  const [form, setForm] = useState(() => ({
    schoolName: "", centerType: CENTER_TYPES[0], region: "KL",
    schoolId: generateSchoolId(existingIds, "KL"),
    plan: "trial", billingCycle: "monthly", dataProfile: "sample",
    ownerName: "", ownerEmail: "", username: "", password: "",
  }));
  const [idEdited, setIdEdited] = useState(false);
  const [errors, setErrors] = useState({});
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const onRegion = (region) => set({ region, ...(idEdited ? {} : { schoolId: generateSchoolId(existingIds, region) }) });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setFormError("");
    try {
      const result = await registerSchool(registry, form);
      if (!result.ok) { setErrors(result.errors); return; }
      setErrors({});
      await onRegistered(result);
    } catch (err) {
      console.error(err);
      setFormError(err?.message === "INSECURE_CONTEXT"
        ? "Registration needs a secure connection — open the app over https:// or on localhost."
        : "Something went wrong creating the workspace. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="sm-register" onSubmit={submit} noValidate>
      <div className="sm-modal-section-label">School or center</div>
      <div className="sm-modal-grid">
        <Field label="Name" error={errors.schoolName}>
          <input value={form.schoolName} onChange={(e) => set({ schoolName: e.target.value })} placeholder="e.g. Sunrise Learning Centre" autoComplete="organization" />
        </Field>
        <Field label="Center type" error={errors.centerType}>
          <select value={form.centerType} onChange={(e) => set({ centerType: e.target.value })}>
            {CENTER_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Region">
          <select value={form.region} onChange={(e) => onRegion(e.target.value)}>
            {REGION_CODES.map((r) => <option key={r.code} value={r.code}>{r.label} ({r.code})</option>)}
          </select>
        </Field>
        <Field label="School ID" error={errors.schoolId} hint="Staff and parents sign in with this. Auto-generated — edit if you like.">
          <div className="sm-input-icon">
            <input
              className="sm-mono"
              value={form.schoolId}
              onChange={(e) => { setIdEdited(true); set({ schoolId: normalizeSchoolId(e.target.value) }); }}
              aria-label="School ID"
            />
            <button type="button" className="sm-eye-btn" title="Generate a new ID" onClick={() => { setIdEdited(false); set({ schoolId: generateSchoolId(existingIds, form.region) }); }}>
              <RefreshCw size={15} />
            </button>
          </div>
        </Field>
      </div>

      <div className="sm-modal-section-label">Plan</div>
      <div className="sm-reg-plans" role="radiogroup" aria-label="Plan">
        {PLAN_ORDER.map((p) => {
          const m = PLANS[p];
          const on = form.plan === p;
          return (
            <button key={p} type="button" role="radio" aria-checked={on} className={`sm-reg-plan ${on ? "is-on" : ""}`} onClick={() => set({ plan: p })}>
              <strong>{m.label}</strong>
              <span>{p === "trial" ? `${TRIAL_DAYS} days free` : `${money(m.price[form.billingCycle])}/${form.billingCycle === "monthly" ? "mo" : "yr"}`}</span>
              <small>{m.limits.students} students</small>
            </button>
          );
        })}
      </div>
      {form.plan !== "trial" && (
        <div className="sm-form-row" style={{ marginTop: 10 }}>
          <label className="sm-field" style={{ maxWidth: 220 }}>
            <span>Billing cycle</span>
            <select value={form.billingCycle} onChange={(e) => set({ billingCycle: e.target.value })}>
              {BILLING_CYCLES.map((c) => <option key={c} value={c}>{c === "monthly" ? "Monthly" : "Yearly (2 months free)"}</option>)}
            </select>
          </label>
          <span className="sm-subtle">Demo checkout — no payment is taken.</span>
        </div>
      )}
      {errors.plan && <small className="sm-field-error">{errors.plan}</small>}

      <div className="sm-modal-section-label">Administrator account</div>
      <div className="sm-modal-grid">
        <Field label="Full name" error={errors.ownerName}>
          <input value={form.ownerName} onChange={(e) => set({ ownerName: e.target.value })} autoComplete="name" />
        </Field>
        <Field label="Email (optional)" error={errors.ownerEmail}>
          <input type="email" value={form.ownerEmail} onChange={(e) => set({ ownerEmail: e.target.value })} autoComplete="email" />
        </Field>
        <Field label="Username" error={errors.username} hint="A linked manager account is created as username.manager">
          <input value={form.username} onChange={(e) => set({ username: e.target.value })} autoCapitalize="none" autoComplete="username" />
        </Field>
        <Field label="Password" error={errors.password} hint="8+ characters with letters and numbers">
          <div className="sm-input-icon">
            <input type={showPw ? "text" : "password"} value={form.password} onChange={(e) => set({ password: e.target.value })} autoComplete="new-password" />
            <button type="button" className="sm-eye-btn" tabIndex={-1} onClick={() => setShowPw((s) => !s)}>
              {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </Field>
      </div>

      <div className="sm-modal-section-label">Starting data</div>
      <div className="sm-reg-data" role="radiogroup" aria-label="Starting data">
        {[
          ["sample", "Sample data", "Classes, students, timetable, grades and bills to explore with. Sample staff accounts must set a new password on first sign-in."],
          ["empty", "Clean workspace", "Start empty — just your account. Create classes, teachers and students yourself."],
        ].map(([value, title, desc]) => (
          <button key={value} type="button" role="radio" aria-checked={form.dataProfile === value} className={`sm-reg-plan ${form.dataProfile === value ? "is-on" : ""}`} onClick={() => set({ dataProfile: value })}>
            <strong>{title}</strong>
            <small>{desc}</small>
          </button>
        ))}
      </div>

      {formError && <div className="sm-auth-error" style={{ marginTop: 12 }}><AlertCircle size={14} /> {formError}</div>}
      <div className="sm-modal-actions">
        {onCancel && <button className="sm-btn-ghost" type="button" onClick={onCancel} disabled={busy}>Cancel</button>}
        <button className="sm-btn" type="submit" disabled={busy}><UserPlus size={15} /> {busy ? "Creating workspace…" : submitLabel}</button>
      </div>
    </form>
  );
}
