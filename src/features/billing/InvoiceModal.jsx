import { useEffect } from "react";
import { FileText, School, X } from "lucide-react";
import { useTenant } from "../../tenancy/TenantContext";
import { fmtDate } from "../../lib/dates";
import { moneyIn } from "../../lib/format";

/* Printable invoice (Pro and above). Prints through the shared report print layout. */
export function InvoiceModal({ bill, student, guardian, profile, onClose }) {
  const { schoolName } = useTenant();
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  const cur = profile?.currency || "MYR";
  const ei = bill.einvoice;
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
            <tbody><tr><td>{bill.description}</td><td className="c mono">{moneyIn(bill.amount, cur)}</td></tr></tbody>
          </table>
          <div className="sm-report-overall"><span>Total due</span><strong>{moneyIn(bill.amount, cur)}</strong></div>
          {ei && ei.status === "Valid" && (
            <p className="sm-report-note">e-Invoice validated · UUID {ei.uuid}{ei.longId ? ` · ${ei.longId}` : ""}{ei.uuid?.startsWith("MOCK") ? " · SANDBOX (not a real LHDN submission)" : ""}</p>
          )}
          <p className="sm-report-note sm-report-brand">Issued via SKYschool · {schoolName}</p>
        </div>
      </div>
    </div>
  );
}
