import { useState } from "react";
import { AlertCircle, Calendar, Check, Clock3, DollarSign, FileText, Plus, Trash2, X } from "lucide-react";
import { useDeleteGuard } from "../../components/DeleteGuard";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { StatusPill } from "../../components/ui/StatusPill";
import { useT } from "../../i18n/LangContext";
import { fmtDate, todayISO } from "../../lib/dates";
import { money } from "../../lib/format";
import { uid } from "../../lib/ids";
import { useTenant } from "../../tenancy/TenantContext";
import { getProfile, nextInvoiceNo } from "../../domain/einvoice";
import { EinvoiceCell, EinvoiceSettings } from "./EinvoicePanel";
import { InvoiceModal } from "./InvoiceModal";

export function BillingTab({ data, persist, user }) {
  const { t } = useT();
  const { requestDelete } = useDeleteGuard();
  const { hasFeature } = useTenant();
  const invoicing = hasFeature("billingInvoice"); // Pro and above
  const einvoicing = hasFeature("einvoice");      // Advanced
  const [invoiceBillId, setInvoiceBillId] = useState(null);
  const [showNewBill, setShowNewBill] = useState(false);
  const [billForm, setBillForm] = useState({ studentId: "", description: "", amount: "", dueDate: todayISO() });
  const [billError, setBillError] = useState("");

  const bills = data.bills || [];

  const createBill = () => {
    setBillError("");
    if (!billForm.studentId) { setBillError("Select a student."); return; }
    if (!billForm.description.trim()) { setBillError("Add a short description."); return; }
    const amt = Number(billForm.amount);
    if (!amt || amt <= 0) { setBillError("Enter a valid amount."); return; }
    const bill = {
      id: uid("b"),
      studentId: billForm.studentId,
      description: billForm.description.trim(),
      amount: amt,
      dueDate: billForm.dueDate || todayISO(),
      status: "unpaid",
      createdDate: todayISO(),
      paidDate: null,
    };
    persist({ ...data, bills: [bill, ...bills] });
    setBillForm({ studentId: "", description: "", amount: "", dueDate: todayISO() });
    setShowNewBill(false);
  };

  const toggleBillStatus = (id) => {
    persist({
      ...data,
      bills: bills.map((b) => (b.id === id ? { ...b, status: b.status === "paid" ? "unpaid" : "paid", paidDate: b.status === "paid" ? null : todayISO() } : b)),
    });
  };

  const patchBill = (id, patch) => persist({ ...data, bills: bills.map((b) => (b.id === id ? { ...b, ...patch } : b)) });
  const issueInvoice = (id) => patchBill(id, { invoiceNo: nextInvoiceNo(bills), issuedDate: todayISO() });
  const invoiceBill = bills.find((b) => b.id === invoiceBillId);
  const invoiceParts = invoiceBill && {
    student: data.students.find((s) => s.id === invoiceBill.studentId),
    guardian: data.users.find((u) => data.students.find((s) => s.id === invoiceBill.studentId)?.parentIds?.includes(u.id)),
  };

  const removeBill = (id) => {
    persist({ ...data, bills: bills.filter((b) => b.id !== id) });
  };

  if (user.role === "admin") {
    const totalBilled = bills.reduce((sum, b) => sum + b.amount, 0);
    const totalPaid = bills.filter((b) => b.status === "paid").reduce((sum, b) => sum + b.amount, 0);
    const totalOutstanding = totalBilled - totalPaid;
    const sorted = [...bills].sort((a, b) => b.createdDate.localeCompare(a.createdDate));
    return (
      <>
        <div className="sm-grid">
          <Card eyebrow="All time" title="Total billed"><div className="sm-big-stat">{money(totalBilled)}</div></Card>
          <Card eyebrow="Collected" title="Paid"><div className="sm-big-stat" style={{ color: "var(--sage)" }}>{money(totalPaid)}</div></Card>
          <Card eyebrow="Pending" title="Outstanding"><div className="sm-big-stat" style={{ color: totalOutstanding > 0 ? "var(--rust)" : "var(--sage)" }}>{money(totalOutstanding)}</div></Card>
        </div>
        <Card
          title="Bills"
          eyebrow="Admin · Billing"
          right={<button className="sm-btn" onClick={() => setShowNewBill(true)}><Plus size={15} /> New bill</button>}
        >
          <table className="sm-table">
            <thead><tr><th>Student</th><th>Description</th><th>Amount</th><th>Due</th><th>Status</th>{invoicing && <th>Invoice</th>}{einvoicing && <th>e-Invoice</th>}<th></th></tr></thead>
            <tbody>
              {sorted.map((b) => {
                const student = data.students.find((s) => s.id === b.studentId);
                return (
                  <tr key={b.id}>
                    <td>{student?.name || "—"}</td>
                    <td>{b.description}</td>
                    <td className="sm-mono">{money(b.amount)}</td>
                    <td className="sm-mono">{fmtDate(b.dueDate)}</td>
                    <td>
                      <button className={`sm-pill sm-pill-clickable ${b.status === "paid" ? "sm-pill-present" : "sm-pill-absent"}`} onClick={() => toggleBillStatus(b.id)}>
                        {b.status === "paid" ? <Check size={11} /> : <Clock3 size={11} />} {b.status}
                      </button>
                    </td>
                    {invoicing && (
                      <td>
                        {b.invoiceNo
                          ? <button className="sm-link-btn" onClick={() => setInvoiceBillId(b.id)}>{b.invoiceNo}</button>
                          : <button className="sm-btn-ghost" onClick={() => issueInvoice(b.id)}><FileText size={13} /> Issue</button>}
                      </td>
                    )}
                    {einvoicing && <td><EinvoiceCell data={data} bill={b} onChange={(patch) => patchBill(b.id, patch)} /></td>}
                    <td><button className="sm-icon-btn" onClick={() => requestDelete({ label: `bill "${b.description}"`, detail: `${student?.name || "Unknown student"} · ${money(b.amount)}`, onConfirm: () => removeBill(b.id) })}><Trash2 size={15} /></button></td>
                  </tr>
                );
              })}
              {sorted.length === 0 && <tr><td colSpan={6 + (invoicing ? 1 : 0) + (einvoicing ? 1 : 0)}><EmptyState text="No bills yet. Click \u201cNew bill\u201d to create one." /></td></tr>}
            </tbody>
          </table>
        </Card>

        {einvoicing && <EinvoiceSettings data={data} persist={persist} />}
        {invoiceBill && <InvoiceModal data={data} persist={persist} user={user} bill={invoiceBill} {...invoiceParts} profile={getProfile(data)} onClose={() => setInvoiceBillId(null)} />}

        {showNewBill && (
          <div className="sm-modal-overlay" onClick={() => setShowNewBill(false)}>
            <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
              <div className="sm-modal-head">
                <h3>New bill</h3>
                <button className="sm-icon-btn" onClick={() => setShowNewBill(false)}><X size={16} /></button>
              </div>
              <div className="sm-modal-grid" style={{ gridTemplateColumns: "1fr" }}>
                <label className="sm-field">
                  <span>Student</span>
                  <select value={billForm.studentId} onChange={(e) => setBillForm({ ...billForm, studentId: e.target.value })}>
                    <option value="">Select a student…</option>
                    {data.students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </label>
                <label className="sm-field">
                  <span>Description</span>
                  <input value={billForm.description} onChange={(e) => setBillForm({ ...billForm, description: e.target.value })} placeholder="e.g. Term 3 Tuition Fee" />
                </label>
                <label className="sm-field">
                  <span>Amount</span>
                  <div className="sm-input-icon"><DollarSign size={15} /><input type="number" min="0" step="0.01" value={billForm.amount} onChange={(e) => setBillForm({ ...billForm, amount: e.target.value })} placeholder="0.00" /></div>
                </label>
                <label className="sm-field">
                  <span>Due date</span>
                  <div className="sm-input-icon"><Calendar size={15} /><input type="date" value={billForm.dueDate} onChange={(e) => setBillForm({ ...billForm, dueDate: e.target.value })} /></div>
                </label>
              </div>
              {billError && <div className="sm-auth-error"><AlertCircle size={14} /> {billError}</div>}
              <div className="sm-modal-actions">
                <button className="sm-btn-ghost" type="button" onClick={() => setShowNewBill(false)}>Cancel</button>
                <button className="sm-btn" type="button" onClick={createBill}><Plus size={15} /> Create bill</button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  // Parent view
  const myKids = data.students.filter((s) => s.parentIds.includes(user.id));
  const myBills = bills.filter((b) => myKids.some((k) => k.id === b.studentId));
  const outstanding = myBills.filter((b) => b.status === "unpaid").reduce((sum, b) => sum + b.amount, 0);
  const sorted = [...myBills].sort((a, b) => b.createdDate.localeCompare(a.createdDate));

  return (
    <>
      <div className="sm-grid">
        <Card eyebrow={t("billing.eyebrow")} title={t("billing.totalOutstanding")}>
          <div className="sm-big-stat" style={{ color: outstanding > 0 ? "var(--rust)" : "var(--sage)" }}>{money(outstanding)}</div>
        </Card>
      </div>
      <Card title={t("billing.titlePlain")} eyebrow={t("billing.eyebrow")}>
        <table className="sm-table">
          <thead><tr><th>{t("att.class")}</th><th>{t("billing.description")}</th><th>{t("billing.amount")}</th><th>{t("billing.due")}</th><th>{t("billing.status")}</th>{invoicing && <th></th>}</tr></thead>
          <tbody>
            {sorted.map((b) => {
              const student = data.students.find((s) => s.id === b.studentId);
              return (
                <tr key={b.id}>
                  <td>{student?.name || "—"}</td>
                  <td>{b.description}</td>
                  <td className="sm-mono">{money(b.amount)}</td>
                  <td className="sm-mono">{fmtDate(b.dueDate)}</td>
                  <td><StatusPill status={b.status === "paid" ? "present" : "absent"} label={b.status === "paid" ? t("billing.paid") : t("billing.unpaid")} /></td>
                  {invoicing && <td>{b.invoiceNo && <button className="sm-btn-ghost" onClick={() => setInvoiceBillId(b.id)}><FileText size={13} /> {b.invoiceNo}</button>}</td>}
                </tr>
              );
            })}
            {sorted.length === 0 && <tr><td colSpan={invoicing ? 6 : 5}><EmptyState text={t("billing.none")} /></td></tr>}
          </tbody>
        </table>
      </Card>
      {invoiceBill && myBills.includes(invoiceBill) && <InvoiceModal data={data} bill={invoiceBill} {...invoiceParts} profile={getProfile(data)} onClose={() => setInvoiceBillId(null)} />}
    </>
  );
}
