import { useEffect, useState } from "react";
import { AlertCircle, Building2, Eye, EyeOff, History, KeyRound, Lock, Plus, UserCircle2, X } from "lucide-react";
import { Wordmark } from "../../components/ui/Wordmark";
import { LEGAL } from "../../config/legal";
import { isNativeApp, WEB_URL } from "../../platform/native";
import { signIn } from "../../services/authService";
import { recentSchools } from "../../services/recentSchools";
import { normalizeSchoolId } from "../../tenancy/schoolId";

/* One sign-in for everyone: School ID + username + password.

   Privacy: there is no list of schools anywhere on this screen, and it never says whether a
   School ID or username exists — every failure shows the same message. The only shortcuts are
   School IDs this browser has already signed in to successfully (removable, clearable). */
export function LoginScreen({ initialSchoolId = "", onSignedIn, onRegister, registry }) {
  const [schoolId, setSchoolId] = useState(normalizeSchoolId(initialSchoolId));
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [recent, setRecent] = useState([]);

  useEffect(() => { recentSchools.list().then(setRecent); }, []);

  const pick = (id) => { setSchoolId(id); setError(""); };

  const submit = async (e) => {
    e?.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await signIn(registry, { schoolId, username, password });
      if (!res.ok) setError(res.error);
      else await onSignedIn(res.session);
    } catch (err) {
      setError(
        err?.message === "INSECURE_CONTEXT"
          ? "Sign-in needs a secure connection — open the app over https:// or on localhost."
          : "Couldn't sign you in — please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sm-login">
      <div className="sm-login-head">
        <Wordmark className="sm-wordmark-lg" />
        <h1>Sign in to your school</h1>
        <p>Enter the School ID your school gave you, then your own username and password.</p>
      </div>

      <form className="sm-auth-card" onSubmit={submit}>
        <label className="sm-field">
          <span>School ID</span>
          <div className="sm-input-icon">
            <Building2 size={16} strokeWidth={1.75} />
            <input
              className="sm-mono"
              value={schoolId}
              onChange={(e) => pick(normalizeSchoolId(e.target.value))}
              placeholder="e.g. SKY-AB-123"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              aria-label="School ID"
            />
          </div>
        </label>

        {recent.length > 0 && (
          <div className="sm-recent" aria-label="Recently used School IDs on this device">
            <div className="sm-recent-head">
              <span><History size={12} /> Used on this device</span>
              <button type="button" className="sm-link-btn" onClick={async () => setRecent(await recentSchools.clear())}>Clear all</button>
            </div>
            <div className="sm-recent-list">
              {recent.map((id) => (
                <span key={id} className={`sm-recent-chip ${schoolId === id ? "is-on" : ""}`} data-school={id}>
                  <button type="button" className="sm-recent-fill" onClick={() => pick(id)}>{id}</button>
                  <button type="button" className="sm-recent-x" title={`Forget ${id}`} aria-label={`Forget ${id}`} onClick={async () => setRecent(await recentSchools.forget(id))}><X size={12} /></button>
                </span>
              ))}
            </div>
          </div>
        )}

        <label className="sm-field">
          <span>Username</span>
          <div className="sm-input-icon">
            <UserCircle2 size={16} strokeWidth={1.75} />
            <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Your username" autoComplete="username" autoCapitalize="none" />
          </div>
        </label>

        <label className="sm-field">
          <span>Password</span>
          <div className="sm-input-icon">
            <Lock size={16} strokeWidth={1.75} />
            <input type={showPw ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
            <button type="button" className="sm-eye-btn" onClick={() => setShowPw((s) => !s)} tabIndex={-1}>
              {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </label>

        {error && <div className="sm-auth-error" role="alert"><AlertCircle size={14} /> {error}</div>}

        <button className="sm-btn sm-btn-block" type="submit" disabled={busy}>
          <KeyRound size={15} /> {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <div className="sm-login-footer">
        {isNativeApp() ? (
          <p className="sm-subtle" style={{ textAlign: "center", maxWidth: 320 }}>
            New school or center? Register on the SKYschool website ({WEB_URL.replace(/^https?:\/\//, "")}), then sign in here with your School ID.
          </p>
        ) : (
          <button className="sm-register-link" type="button" onClick={onRegister}><Plus size={14} /> Register a new school or center</button>
        )}
        <div className="sm-legal-links">
          <a href={LEGAL.privacyUrl} target="_blank" rel="noopener noreferrer">Privacy</a>
          <a href={LEGAL.termsUrl} target="_blank" rel="noopener noreferrer">Terms</a>
          <a href={`mailto:${LEGAL.supportEmail}`}>Support</a>
        </div>
      </div>
    </div>
  );
}
