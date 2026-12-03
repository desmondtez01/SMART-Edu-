import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Building2, Eye, EyeOff, KeyRound, Lock, Plus, ShieldCheck, UserCircle2 } from "lucide-react";
import { PlanBadge, StatusBadge } from "../../components/ui/PlanBadge";
import { Wordmark } from "../../components/ui/Wordmark";
import { PORTALS, ROLE_META } from "../../config/roles";
import { DEMO_PLATFORM_LOGIN } from "../../data/demoSchools";
import { lookupAccount, resolveSchool, signIn } from "../../services/authService";
import { PLATFORM_ID, normalizeSchoolId } from "../../tenancy/schoolId";
import { evaluateSubscription } from "../../tenancy/subscription";

/* One sign-in for everyone: School ID + username + password. The School ID picks the tenant;
   the account's role then decides which dashboard opens. Demo schools are one click away. */
export function LoginScreen({ registry, initialSchoolId = "", onSignedIn, onRegister }) {
  const [schoolId, setSchoolId] = useState(normalizeSchoolId(initialSchoolId));
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showHints, setShowHints] = useState(false);
  const [detected, setDetected] = useState(null);

  const target = useMemo(() => resolveSchool(registry, schoolId), [registry, schoolId]);
  const demoSchools = registry.schools.filter((s) => s.demo);

  // Live "who is this?" hint — looked up in the chosen school only.
  useEffect(() => {
    let alive = true;
    setDetected(null);
    if (!target || !username.trim()) return undefined;
    const timer = setTimeout(async () => {
      try {
        const found = await lookupAccount(registry, schoolId, username);
        if (alive) setDetected(found);
      } catch { /* hint only */ }
    }, 200);
    return () => { alive = false; clearTimeout(timer); };
  }, [registry, schoolId, target, username]);

  const detectedMeta = detected ? ROLE_META[detected.role] : null;
  const detectedPortal = detected ? PORTALS[detected.role] : null;
  const sub = target && target !== "platform" ? evaluateSubscription(target) : null;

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
        <p>Use your School ID, then your own username and password.</p>
      </div>

      <form className="sm-auth-card" onSubmit={submit} style={detectedMeta ? { "--chip": detectedMeta.color } : undefined}>
        <label className="sm-field">
          <span>School ID</span>
          <div className="sm-input-icon">
            <Building2 size={16} strokeWidth={1.75} />
            <input
              className="sm-mono"
              value={schoolId}
              onChange={(e) => pick(normalizeSchoolId(e.target.value))}
              placeholder="e.g. SKY-KL-001"
              autoComplete="organization"
              autoCapitalize="characters"
              spellCheck={false}
              aria-label="School ID"
            />
          </div>
        </label>

        {schoolId && (
          target === "platform" ? (
            <div className="sm-school-found"><ShieldCheck size={14} /> <strong>SKYschool Platform</strong> · operator console</div>
          ) : target ? (
            <div className="sm-school-found">
              <strong>{target.schoolName}</strong> · {target.centerType}
              <PlanBadge plan={target.plan} /> <StatusBadge status={sub.status} />
            </div>
          ) : schoolId.length >= 4 ? (
            <div className="sm-school-missing">No school registered with this ID yet.</div>
          ) : null
        )}

        <div className="sm-school-chips" aria-label="Demo schools">
          {demoSchools.map((s) => {
            const st = evaluateSubscription(s);
            return (
              <button key={s.schoolId} type="button" className={`sm-school-chip ${schoolId === s.schoolId ? "is-on" : ""}`} onClick={() => pick(s.schoolId)} data-school={s.schoolId}>
                <span className="sm-school-chip-name">{s.schoolName}</span>
                <span className="sm-school-chip-meta"><span className="sm-mono">{s.schoolId}</span><StatusBadge status={st.status} /></span>
              </button>
            );
          })}
          <button type="button" className={`sm-school-chip sm-school-chip-hq ${schoolId === PLATFORM_ID ? "is-on" : ""}`} onClick={() => pick(PLATFORM_ID)} data-school={PLATFORM_ID}>
            <span className="sm-school-chip-name">Platform console</span>
            <span className="sm-school-chip-meta"><span className="sm-mono">{PLATFORM_ID}</span></span>
          </button>
        </div>

        <label className="sm-field">
          <span>Username</span>
          <div className="sm-input-icon">
            <UserCircle2 size={16} strokeWidth={1.75} />
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. priya.nair"
              autoComplete="username"
              autoCapitalize="none"
            />
          </div>
        </label>

        {detected && detectedMeta && detectedPortal && (
          <div className="sm-detected-role" style={{ "--chip": detectedMeta.color }}>
            <span className="sm-detected-icon"><detectedPortal.icon size={14} strokeWidth={1.8} /></span>
            Signing in as <strong>{detected.name}</strong> · {detectedMeta.label}
          </div>
        )}
        {detected && !detectedMeta && (
          <div className="sm-detected-role"><ShieldCheck size={14} /> Platform operator <strong>{detected.name}</strong></div>
        )}

        <label className="sm-field">
          <span>Password</span>
          <div className="sm-input-icon">
            <Lock size={16} strokeWidth={1.75} />
            <input
              type={showPw ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
            />
            <button type="button" className="sm-eye-btn" onClick={() => setShowPw((s) => !s)} tabIndex={-1}>
              {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </label>

        {error && <div className="sm-auth-error" role="alert"><AlertCircle size={14} /> {error}</div>}

        <button className="sm-btn sm-btn-block" style={detectedMeta ? { background: detectedMeta.color } : undefined} type="submit" disabled={busy}>
          <KeyRound size={15} /> {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <div className="sm-login-footer">
        <button className="sm-hint-toggle" onClick={() => setShowHints((s) => !s)} type="button">
          {showHints ? "Hide" : "Need"} demo credentials?
        </button>
        <button className="sm-register-link" type="button" onClick={onRegister}><Plus size={14} /> Register a new school or center</button>
      </div>
      {showHints && (
        <div className="sm-hint-panel">
          <p>Every demo school shares these logins — pick a School ID above, then try:</p>
          <ul>
            {Object.entries(PORTALS).map(([role, p]) => (
              <li key={role}><span className="sm-mono">{p.hint.user}</span> / <span className="sm-mono">{p.hint.pass}</span> — {p.label}</li>
            ))}
            <li><span className="sm-mono">{DEMO_PLATFORM_LOGIN.user}</span> / <span className="sm-mono">{DEMO_PLATFORM_LOGIN.pass}</span> — Platform console (<span className="sm-mono">{PLATFORM_ID}</span>)</li>
          </ul>
        </div>
      )}
    </div>
  );
}
