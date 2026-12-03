import { useState } from "react";
import { AlertCircle, Eye, EyeOff, KeyRound, Lock, Stamp, UserCircle2 } from "lucide-react";
import { PORTALS, ROLE_META } from "../../config/roles";
import { hashPassword } from "../../lib/crypto";

/* One login form for everyone. The account's role decides which dashboard
   they land on — nobody has to pick a portal, and the username itself is
   enough to tell Admin/Manager/Teacher/Parent apart (shown live as a badge
   once it matches a real account, so people get a sanity check before they
   even submit). */
export function LoginScreen({ users, onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showHints, setShowHints] = useState(false);

  const detected = username.trim()
    ? users.find((u) => u.username.toLowerCase() === username.trim().toLowerCase())
    : null;
  const detectedMeta = detected ? ROLE_META[detected.role] : null;
  const detectedPortal = detected ? PORTALS[detected.role] : null;

  const submit = async () => {
    setError("");
    if (!username.trim() || !password) {
      setError("Enter your username and password.");
      return;
    }
    setBusy(true);
    try {
      const hash = await hashPassword(password);
      const match = users.find(
        (u) => u.username.toLowerCase() === username.trim().toLowerCase() && u.passwordHash === hash
      );
      if (!match) {
        setError("That username and password don't match.");
      } else {
        onLogin(match.id);
      }
    } catch (e) {
      setError(
        e?.message === "INSECURE_CONTEXT"
          ? "Sign-in needs a secure connection — open the app over https:// or on localhost."
          : "Couldn't sign you in — please try again."
      );
    } finally {
      setBusy(false);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter") submit();
  };

  return (
    <div className="sm-login">
      <div className="sm-login-head">
        <Stamp size={30} strokeWidth={1.5} />
        <h1>Greenford School</h1>
        <p>Sign in to your account</p>
      </div>

      <div className="sm-auth-card" style={detectedMeta ? { "--chip": detectedMeta.color } : undefined}>
        <label className="sm-field">
          <span>Username</span>
          <div className="sm-input-icon">
            <UserCircle2 size={16} strokeWidth={1.75} />
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onKeyDown={onKeyDown}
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

        <label className="sm-field">
          <span>Password</span>
          <div className="sm-input-icon">
            <Lock size={16} strokeWidth={1.75} />
            <input
              type={showPw ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="••••••••"
              autoComplete="current-password"
            />
            <button type="button" className="sm-eye-btn" onClick={() => setShowPw((s) => !s)} tabIndex={-1}>
              {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </label>

        {error && (
          <div className="sm-auth-error">
            <AlertCircle size={14} /> {error}
          </div>
        )}

        <button
          className="sm-btn sm-btn-block"
          style={detectedMeta ? { background: detectedMeta.color } : undefined}
          type="button"
          onClick={submit}
          disabled={busy}
        >
          <KeyRound size={15} /> {busy ? "Signing in…" : "Sign in"}
        </button>
      </div>

      <div className="sm-login-footer">
        <button className="sm-hint-toggle" onClick={() => setShowHints((s) => !s)} type="button">
          {showHints ? "Hide" : "Need"} demo credentials?
        </button>
      </div>
      {showHints && (
        <div className="sm-hint-panel">
          <p>One login for everyone — try any of these:</p>
          <ul>
            {Object.entries(PORTALS).map(([role, p]) => (
              <li key={role}>
                <span className="sm-mono">{p.hint.user}</span> / <span className="sm-mono">{p.hint.pass}</span> — {p.label}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
