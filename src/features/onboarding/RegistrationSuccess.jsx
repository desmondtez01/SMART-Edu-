import { ArrowRight, CheckCircle2, Copy } from "lucide-react";
import { useState } from "react";
import { PlanBadge, StatusBadge } from "../../components/ui/PlanBadge";
import { fmtDate } from "../../lib/dates";
import { evaluateSubscription } from "../../tenancy/subscription";

/* Confirmation after registering: the School ID to share, accounts created, and next steps. */
export function RegistrationSuccess({ result, onContinue, continueLabel }) {
  const { school, accounts } = result;
  const sub = evaluateSubscription(school);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(school.schoolId); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard unavailable */ }
  };
  return (
    <div className="sm-modal-success">
      <CheckCircle2 size={34} strokeWidth={1.5} style={{ color: "var(--sage)" }} />
      <h3>{school.schoolName} is registered</h3>
      <div className="sm-cred-box">
        <div><div className="sm-subtle">School ID</div><div className="sm-mono" style={{ fontSize: 20, fontWeight: 600 }}>{school.schoolId}</div></div>
        <button className="sm-btn-ghost" type="button" onClick={copy}><Copy size={14} /> {copied ? "Copied" : "Copy"}</button>
      </div>
      <div className="sm-gate-meta"><PlanBadge plan={school.plan} /><StatusBadge status={sub.status} /><span className="sm-subtle">until {fmtDate(school.validUntil)}</span></div>
      <p>
        Staff and parents sign in with this School ID plus their own username and password.
        Your accounts: <span className="sm-mono">{accounts.admin}</span> (Administrator) and{" "}
        <span className="sm-mono">{accounts.manager}</span> (Manager) — same password.
      </p>
      {school.dataProfile === "sample" && (
        <p className="sm-subtle">Sample data includes demo staff and parent accounts. Remove or reset them before going live.</p>
      )}
      <button className="sm-btn" type="button" onClick={onContinue}>{continueLabel} <ArrowRight size={15} /></button>
    </div>
  );
}
