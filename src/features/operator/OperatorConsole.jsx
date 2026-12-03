import { useState } from "react";
import { Database, LogOut, ScrollText, School, ShieldCheck, KeyRound } from "lucide-react";
import { Wordmark } from "../../components/ui/Wordmark";
import { appendAudit, auditEntry } from "../../services/operatorService";
import { AuditPanel } from "./AuditPanel";
import { MigrationPanel } from "./MigrationPanel";
import { PasswordResetPanel } from "./PasswordResetPanel";
import { SchoolsPanel } from "./SchoolsPanel";

const SECTIONS = [
  { id: "schools", label: "Schools & controls", icon: School },
  { id: "migration", label: "Data migration", icon: Database },
  { id: "passwords", label: "Password resets", icon: KeyRound },
  { id: "audit", label: "Audit trail", icon: ScrollText },
];

/* The SaaS operator's back-office. Reached only through /#/operator with an operator login;
   it is never mounted inside a school portal and never shares a session with one. */
export function OperatorConsole({ registry, operator, mutate, onSignOut }) {
  const [section, setSection] = useState("schools");

  /* Operator actions that change the registry always write their audit entry in the same commit. */
  const act = (schoolId, patch, action, detail) =>
    mutate((r) => appendAudit({
      ...r,
      schools: r.schools.map((s) => (s.schoolId === schoolId ? { ...s, ...(typeof patch === "function" ? patch(s) : patch) } : s)),
    }, auditEntry(operator, action, schoolId, detail)));

  const logAction = (action, schoolId, detail) => mutate((r) => appendAudit(r, auditEntry(operator, action, schoolId, detail)));

  const onRegistered = (school) =>
    mutate((r) => appendAudit({ ...r, schools: [...r.schools, school] }, auditEntry(operator, "register-school", school.schoolId, `Registered ${school.schoolName}`)));

  return (
    <div className="sm-platform">
      <header className="sm-topbar">
        <div className="sm-brand"><Wordmark /><span className="sm-workspace-chip"><ShieldCheck size={12} /> Operator console</span></div>
        <div className="sm-user">
          <span className="sm-user-name">{operator.name}</span>
          <button className="sm-icon-btn" type="button" onClick={onSignOut} title="Sign out"><LogOut size={17} strokeWidth={1.75} /></button>
        </div>
      </header>
      <nav className="sm-tabs sm-op-tabs" aria-label="Operator sections">
        {SECTIONS.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" className={`sm-tab ${section === id ? "is-active" : ""}`} aria-current={section === id ? "page" : undefined} onClick={() => setSection(id)}>
            <Icon size={15} strokeWidth={1.75} /> {label}
          </button>
        ))}
      </nav>
      <main className="sm-main">
        {section === "schools" && <SchoolsPanel registry={registry} act={act} onRegistered={onRegistered} />}
        {section === "migration" && <MigrationPanel registry={registry} logAction={logAction} />}
        {section === "passwords" && <PasswordResetPanel registry={registry} logAction={logAction} />}
        {section === "audit" && <AuditPanel registry={registry} />}
      </main>
    </div>
  );
}
