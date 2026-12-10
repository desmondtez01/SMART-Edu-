import { useEffect } from "react";
import { FileText, School, X } from "lucide-react";
import { useTenant } from "../../tenancy/TenantContext";
import { moneyIn } from "../../lib/format";
import { signatureFor } from "../../domain/signatures";
import { SignatureLine, SignaturePanel, useFingerprint, useReadGate } from "../signing/SignaturePanel";

const monthLabel = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString(undefined, { year: "numeric", month: "long" });

/* Printable payslip. Reuses the report-card print layout, so "Print / Save as PDF" prints only this. */
export function PayslipModal({ slip, month, employee, onClose, data, persist, user }) {
  const { schoolName } = useTenant();
  const docKey = `payslip:${month}:${slip.employeeId}`;
  const fingerprint = useFingerprint({ month, slip });
  const gate = useReadGate();
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  const earn = [["Basic salary", slip.basic], ...slip.allowances.map((a) => [a.label || "Allowance", a.amount]), ...(slip.bonus ? [["Bonus", slip.bonus]] : []), ...(slip.overtime ? [["Overtime", slip.overtime]] : [])];
  const ded = [["EPF (employee)", slip.epfEmployee], ["SOCSO (employee)", slip.socsoEmployee], ["EIS (employee)", slip.eisEmployee], ["PCB (income tax)", slip.pcb], ...slip.otherDeductions.map((d) => [d.label || "Deduction", d.amount]), ...(slip.unpaid ? [["Unpaid leave", slip.unpaid]] : [])].filter(([, v]) => v > 0);
  return (
    <div className="sm-report-overlay" onClick={onClose}>
      <div className="sm-report-shell" onClick={(e) => e.stopPropagation()}>
        <div className="sm-report-actions">
          <button className="sm-btn-ghost" onClick={onClose}><X size={15} /> Close</button>
          <button className="sm-btn" onClick={() => window.print()}><FileText size={15} /> Print / Save as PDF</button>
        </div>
        <div className="sm-report">
          <header className="sm-report-head">
            <div className="sm-report-crest"><School size={26} strokeWidth={1.5} /></div>
            <h1>{schoolName}</h1>
            <div className="sm-report-sub">Payslip · {monthLabel(month)}</div>
          </header>
          <div className="sm-report-meta">
            <div><span>Employee</span><strong>{slip.name}</strong></div>
            <div><span>Position</span><strong>{slip.position || "—"}</strong></div>
            <div><span>IC / Passport</span><strong>{employee?.icNo || "—"}</strong></div>
            <div><span>EPF no.</span><strong>{employee?.epfNo || "—"}</strong></div>
            <div><span>SOCSO no.</span><strong>{employee?.socsoNo || "—"}</strong></div>
            <div><span>Tax no.</span><strong>{employee?.taxNo || "—"}</strong></div>
          </div>
          <table className="sm-report-table">
            <thead><tr><th>Earnings</th><th className="c">Amount</th><th>Deductions</th><th className="c">Amount</th></tr></thead>
            <tbody>
              {Array.from({ length: Math.max(earn.length, ded.length) }).map((_, i) => (
                <tr key={i}>
                  <td>{earn[i]?.[0] || ""}</td><td className="c mono">{earn[i] ? moneyIn(earn[i][1]) : ""}</td>
                  <td>{ded[i]?.[0] || ""}</td><td className="c mono">{ded[i] ? moneyIn(ded[i][1]) : ""}</td>
                </tr>
              ))}
              <tr><td><strong>Gross pay</strong></td><td className="c mono"><strong>{moneyIn(slip.gross)}</strong></td><td><strong>Total deductions</strong></td><td className="c mono"><strong>{moneyIn(slip.totalDeductions)}</strong></td></tr>
            </tbody>
          </table>
          <div className="sm-report-overall"><span>Net pay</span><strong>{moneyIn(slip.net)}</strong></div>
          <table className="sm-report-table" style={{ marginTop: 18 }}>
            <thead><tr><th colSpan={2}>Employer contributions (not deducted from pay)</th></tr></thead>
            <tbody>
              <tr><td>EPF (employer)</td><td className="c mono">{moneyIn(slip.epfEmployer)}</td></tr>
              <tr><td>SOCSO (employer)</td><td className="c mono">{moneyIn(slip.socsoEmployer)}</td></tr>
              <tr><td>EIS (employer)</td><td className="c mono">{moneyIn(slip.eisEmployer)}</td></tr>
            </tbody>
          </table>
          <div className="sm-report-signs" style={{ gridTemplateColumns: "1fr", maxWidth: 260, marginTop: 30 }}>
            <SignatureLine sig={signatureFor(data || {}, docKey, "authoriser")} fingerprint={fingerprint} label="Authorised by" />
          </div>
          <p className="sm-report-note">Computer-generated payslip. Statutory amounts are estimates from the school's configured rates — verify against current KWSP, PERKESO and LHDN schedules.</p>
          <p className="sm-report-note sm-report-brand">Issued via SKYschool · {schoolName}</p>
        </div>
        <div ref={gate.endRef} aria-hidden="true" style={{ height: 1 }} />
        {data && persist && user && (
          <SignaturePanel data={data} persist={persist} user={user} docType="payslip" docKey={docKey} slot="authoriser" slotLabel="Authorised by" fingerprint={fingerprint} read={gate.read} />
        )}
      </div>
    </div>
  );
}
