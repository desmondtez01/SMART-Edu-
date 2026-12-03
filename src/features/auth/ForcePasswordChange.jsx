import { useState } from "react";
import { AlertCircle, Eye, EyeOff, LockKeyhole, ShieldAlert, ShieldCheck } from "lucide-react";
import { hashPassword } from "../../lib/crypto";

/* Blocks the app on first sign-in until the admin-set temporary password is
   replaced. Deliberately offers no way past it other than setting a password
   or signing out — the whole point is that a password an administrator knows
   never stays in use. */
export function ForcePasswordChange({ user, data, persist, onDone, onLogout }) {
  const [pw, setPw] = useState({ next: "", confirm: "" });
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setErr("");
    if (pw.next.length < 8) { setErr("Your new password must be at least 8 characters."); return; }
    if (!(/[a-zA-Z]/.test(pw.next) && /[0-9]/.test(pw.next))) { setErr("Use a mix of letters and numbers."); return; }
    if (pw.next !== pw.confirm) { setErr("The passwords don't match."); return; }
    // Can't simply keep the temporary one.
    const nextHash = await hashPassword(pw.next);
    if (nextHash === user.passwordHash) { setErr("Choose a different password from the temporary one."); return; }
    setSaving(true);
    await persist({
      ...data,
      users: data.users.map((u) =>
        u.id === user.id ? { ...u, passwordHash: nextHash, mustChangePassword: false } : u
      ),
    });
    setSaving(false);
    onDone();
  };

  const strength = (() => {
    const p = pw.next;
    if (!p) return 0;
    let s = 0;
    if (p.length >= 8) s++;
    if (p.length >= 12) s++;
    if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
    if (/[0-9]/.test(p)) s++;
    if (/[^a-zA-Z0-9]/.test(p)) s++;
    return Math.min(s, 4);
  })();
  const strengthLabel = ["", "Weak", "Fair", "Good", "Strong"][strength];
  const strengthColor = ["var(--line)", "var(--rust)", "var(--gold)", "var(--sage)", "var(--sage)"][strength];

  return (
    <div className="sm-force-wrap">
      <div className="sm-force-card">
        <div className="sm-force-head">
          <span className="sm-force-icon"><ShieldAlert size={22} /></span>
          <div>
            <h2>Choose your password</h2>
            <p className="sm-subtle">
              Welcome, {user.name.split(" ")[0]}. You're signed in with a temporary password set by the school office — please replace it before continuing.
            </p>
          </div>
        </div>

        <label className="sm-field">
          <span>New password</span>
          <div className="sm-input-icon">
            <LockKeyhole size={15} />
            <input
              type={show ? "text" : "password"}
              value={pw.next}
              onChange={(e) => setPw({ ...pw, next: e.target.value })}
              placeholder="At least 8 characters, letters and numbers"
              autoFocus
              autoComplete="new-password"
            />
            <button type="button" className="sm-pw-toggle" tabIndex={-1} onClick={() => setShow((v) => !v)}>
              {show ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          {pw.next && (
            <div className="sm-pw-strength">
              <div className="sm-pw-bar">
                {[1, 2, 3, 4].map((i) => <span key={i} style={{ background: i <= strength ? strengthColor : "var(--line)" }} />)}
              </div>
              <span style={{ color: strengthColor, fontSize: 11.5 }}>{strengthLabel}</span>
            </div>
          )}
        </label>

        <label className="sm-field" style={{ marginTop: 14 }}>
          <span>Confirm new password</span>
          <div className="sm-input-icon">
            <LockKeyhole size={15} />
            <input
              type={show ? "text" : "password"}
              value={pw.confirm}
              onChange={(e) => setPw({ ...pw, confirm: e.target.value })}
              onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
              autoComplete="new-password"
            />
          </div>
        </label>

        {err && <div className="sm-auth-error" style={{ marginTop: 12 }}><AlertCircle size={14} /> {err}</div>}

        <button className="sm-btn sm-btn-block" style={{ marginTop: 16 }} onClick={submit} disabled={saving || !pw.next || !pw.confirm}>
          <ShieldCheck size={15} /> {saving ? "Saving…" : "Set password and continue"}
        </button>
        <button className="sm-link-btn" style={{ marginTop: 12, alignSelf: "center" }} onClick={onLogout}>
          Sign out instead
        </button>
      </div>
    </div>
  );
}
