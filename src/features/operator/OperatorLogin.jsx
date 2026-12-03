import { useState } from "react";
import { AlertCircle, KeyRound, Lock, ShieldCheck, UserCircle2 } from "lucide-react";
import { Wordmark } from "../../components/ui/Wordmark";
import { signInOperator } from "../../services/authService";

/* Dedicated operator sign-in, reached only at /#/operator. It has no School ID and is not linked
   from the school login. */
export function OperatorLogin({ registry, onSignedIn }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await signInOperator(registry, { username, password });
      if (!res.ok) setError(res.error);
      else await onSignedIn(res.session);
    } catch (err) {
      setError(err?.message === "INSECURE_CONTEXT" ? "Sign-in needs https:// or localhost." : "Couldn't sign you in — please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sm-login">
      <div className="sm-login-head">
        <Wordmark className="sm-wordmark-lg" />
        <h1><ShieldCheck size={22} style={{ verticalAlign: "-3px" }} /> Operator console</h1>
        <p>Restricted. Platform operators only.</p>
      </div>
      <form className="sm-auth-card" onSubmit={submit}>
        <label className="sm-field"><span>Operator username</span>
          <div className="sm-input-icon"><UserCircle2 size={16} /><input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" /></div>
        </label>
        <label className="sm-field"><span>Password</span>
          <div className="sm-input-icon"><Lock size={16} /><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></div>
        </label>
        {error && <div className="sm-auth-error" role="alert"><AlertCircle size={14} /> {error}</div>}
        <button className="sm-btn sm-btn-block" type="submit" disabled={busy}><KeyRound size={15} /> {busy ? "Signing in…" : "Enter console"}</button>
      </form>
      <div className="sm-login-footer"><a className="sm-register-link" href="#/">← Back to school sign-in</a></div>
    </div>
  );
}
