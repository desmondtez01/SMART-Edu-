import { useEffect, useState } from "react";
import { AlertCircle, KeyRound, RefreshCw } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { CredentialsPanel } from "../admin/CredentialsPanel";
import { generateTempPassword } from "../../lib/passwords";
import { listAccounts, resetAccountPassword } from "../../services/operatorService";

/* Issue a temporary password for any account inside a chosen School ID. The user must replace
   it at next sign-in. The reset is audit-logged; the password itself never is. */
export function PasswordResetPanel({ registry, logAction }) {
  const [schoolId, setSchoolId] = useState("");
  const [accounts, setAccounts] = useState([]);
  const [filter, setFilter] = useState("all");
  const [target, setTarget] = useState(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [issued, setIssued] = useState(null);

  const school = registry.schools.find((s) => s.schoolId === schoolId);

  useEffect(() => {
    let alive = true;
    setAccounts([]); setTarget(null); setIssued(null); setError("");
    if (!school) return undefined;
    listAccounts(school).then((a) => { if (alive) setAccounts(a); }).catch(() => alive && setError("Couldn't load that school's accounts."));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schoolId]);

  const shown = accounts.filter((a) => filter === "all" || a.role === filter);

  const issue = async () => {
    setError("");
    if (password.length < 6) return setError("Use at least 6 characters.");
    setBusy(true);
    try {
      const res = await resetAccountPassword(school, target.id, password);
      await logAction("reset-password", school.schoolId, `Issued a temporary password for ${res.user.role} “${res.user.username}”`);
      setIssued(res);
      setAccounts(await listAccounts(school));
      setTarget(null);
    } catch (e) {
      setError(e.message || "Couldn't reset that password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="Password & credential reset" eyebrow="Operator · Accounts">
      <div className="sm-toolbar">
        <select value={schoolId} onChange={(e) => setSchoolId(e.target.value)} aria-label="Target school">
          <option value="">Choose a school…</option>
          {registry.schools.map((s) => <option key={s.schoolId} value={s.schoolId}>{s.schoolId} — {s.schoolName}</option>)}
        </select>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter by role" disabled={!school}>
          <option value="all">All roles</option>
          {["manager", "admin", "teacher", "parent"].map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>

      {issued && (
        <div className="sm-modal-success" style={{ textAlign: "left", marginBottom: 14 }}>
          <strong>Temporary password issued for {issued.user.name}</strong>
          <p className="sm-subtle" style={{ margin: "4px 0 8px" }}>Shown once. They must choose a new password when they next sign in to {schoolId}.</p>
          <CredentialsPanel portal={issued.user.role} username={issued.user.username} tempPassword={issued.tempPassword} />
        </div>
      )}

      {school && (
        <div className="sm-table-wrap">
          <table className="sm-table">
            <thead><tr><th>Name</th><th>Username</th><th>Role</th><th>Status</th><th /></tr></thead>
            <tbody>
              {shown.map((a) => (
                <tr key={a.id}>
                  <td>{a.name}</td><td className="sm-mono">{a.username}</td><td>{a.role}</td>
                  <td>{a.mustChangePassword ? <span className="sm-tag">Reset pending</span> : <span className="sm-subtle">—</span>}</td>
                  <td className="sm-row-actions"><button className="sm-btn-ghost" type="button" onClick={() => { setTarget(a); setPassword(generateTempPassword()); setError(""); setIssued(null); }}><KeyRound size={14} /> Reset</button></td>
                </tr>
              ))}
              {shown.length === 0 && <tr><td colSpan={5} className="sm-subtle" style={{ textAlign: "center", padding: 18 }}>No accounts.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {!school && <p className="sm-subtle">Choose a School ID to list its accounts.</p>}

      {target && (
        <div className="sm-modal-overlay" onClick={() => !busy && setTarget(null)}>
          <div className="sm-modal" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <div className="sm-modal-head"><h3>Reset password</h3></div>
            <p style={{ fontSize: 13.5, margin: "0 0 10px" }}>{target.name} <span className="sm-mono">({target.username})</span> · {target.role} · {schoolId}</p>
            <label className="sm-field"><span>Temporary password</span>
              <div className="sm-input-icon">
                <input className="sm-mono" value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" className="sm-eye-btn" title="Generate" onClick={() => setPassword(generateTempPassword())}><RefreshCw size={15} /></button>
              </div>
            </label>
            <p className="sm-subtle">Their current password stops working immediately.</p>
            {error && <div className="sm-auth-error"><AlertCircle size={14} /> {error}</div>}
            <div className="sm-modal-actions">
              <button className="sm-btn-ghost" type="button" disabled={busy} onClick={() => setTarget(null)}>Cancel</button>
              <button className="sm-btn" type="button" disabled={busy} onClick={issue}>{busy ? "Resetting…" : "Issue temporary password"}</button>
            </div>
          </div>
        </div>
      )}
      {error && !target && <div className="sm-auth-error"><AlertCircle size={14} /> {error}</div>}
    </Card>
  );
}
