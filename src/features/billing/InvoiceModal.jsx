import { useEffect } from "react";
import { FileText, School, X } from "lucide-react";
import { useTenant } from "../../tenancy/TenantContext";
import { fmtDate } from "../../lib/dates";
import { moneyIn } from "../../lib/format";
import { billLines, computeTotals } from "../../domain/billing";
import { signatureFor } from "../../domain/signatures";
import { SignatureLine, SignaturePanel, SignatureSummary, useFingerprint, useReadGate } from "../signing/SignaturePanel";

/* Printable invoice (Pro and above). Prints through the shared report print layout. */
export function InvoiceModal({ bill, student, guardian, profile, onClose, data, persist, user }) {
  const { schoolName } = useTenant();
  const docKey = `invoice:${bill.id}`;
  const fingerprint = useFingerprint({ no: bill.invoiceNo, amount: bill.amount, discount: bill.discount || null, lines: bill.lines || null, description: bill.description, student: bill.studentId, due: bill.dueDate });
  const gate = useReadGate();
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  const cur = profile?.currency || "MYR";
  const ei = bill.einvoice;
  const tot = computeTotals(bill, profile);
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
            <h1>{profile?.supplierName || schoolName}</h1>
            <div className="sm-report-sub">Invoice {bill.invoiceNo}</div>
          </header>
          <div className="sm-report-meta">
            <div><span>Bill to</span><strong>{guardian?.name || "—"}</strong></div>
            <div><span>Student</span><strong>{student?.name || "—"}</strong></div>
            <div><span>Issue date</span><strong>{fmtDate(bill.issuedDate || bill.createdDate)}</strong></div>
            <div><span>Due date</span><strong>{fmtDate(bill.dueDate)}</strong></div>
            <div><span>Status</span><strong>{bill.status === "paid" ? `Paid ${bill.paidDate ? fmtDate(bill.paidDate) : ""}` : "Unpaid"}</strong></div>
            {profile?.tin && <div><span>Supplier TIN</span><strong>{profile.tin}</strong></div>}
          </div>
          <table className="sm-report-table">
            <thead><tr><th>Description</th><th className="c">Amount</th></tr></thead>
            <tbody>
              {billLines(bill).map((l) => <tr key={l.id}><td>{l.label}</td><td className="c mono">{moneyIn(l.amount, cur)}</td></tr>)}
              {tot.discount > 0 && <tr><td>Discount{bill.discount?.reason ? ` — ${bill.discount.reason}` : ""}{bill.discount?.type === "percent" ? ` (${bill.discount.value}%)` : ""}</td><td className="c mono">− {moneyIn(tot.discount, cur)}</td></tr>}
              {tot.tax > 0 && <tr><td>Tax ({tot.rate}%)</td><td className="c mono">{moneyIn(tot.tax, cur)}</td></tr>}
            </tbody>
          </table>
          <div className="sm-report-overall"><span>Total due</span><strong>{moneyIn(tot.total, cur)}</strong></div>
          <div className="sm-report-signs" style={{ gridTemplateColumns: "1fr", maxWidth: 260, marginTop: 30 }}>
            <SignatureLine sig={signatureFor(data || {}, docKey, "issuer")} fingerprint={fingerprint} label="Issued by" />
          </div>
          {ei && ei.status === "Valid" && (
            <p className="sm-report-note">e-Invoice validated · UUID {ei.uuid}{ei.longId ? ` · ${ei.longId}` : ""}{ei.uuid?.startsWith("MOCK") ? " · SANDBOX (not a real LHDN submission)" : ""}</p>
          )}
          <p className="sm-report-note sm-report-brand">Issued via SKYschool · {schoolName}</p>
        </div>
        <div ref={gate.endRef} aria-hidden="true" style={{ height: 1 }} />
        {data && <SignatureSummary data={data} docKey={docKey} fingerprint={fingerprint} slots={[["issuer", "Issued by"]]} />}
        {data && persist && user && (
          <SignaturePanel data={data} persist={persist} user={user} docType="invoice" docKey={docKey} slot="issuer" slotLabel="Issued by" fingerprint={fingerprint} read={gate.read} />
        )}
      </div>
    </div>
  );
}
