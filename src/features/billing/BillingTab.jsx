import { useMemo, useState } from "react";
import { BellRing, Check, Clock3, FileText, Lock, Plus, Search, SlidersHorizontal, Trash2, X, ShieldCheck } from "lucide-react";
import { useDeleteGuard } from "../../components/DeleteGuard";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { StatusPill } from "../../components/ui/StatusPill";
import { useT } from "../../i18n/LangContext";
import { fmtDate, todayISO } from "../../lib/dates";
import { moneyIn } from "../../lib/format";
import { useTenant } from "../../tenancy/TenantContext";
import { EMPTY_FILTERS, billTotal, hasFilters, isOverdue, searchBills } from "../../domain/billing";
import { einvoiceLock, getProfile, nextInvoiceNo } from "../../domain/einvoice";
import { BillAdjustModal } from "./BillAdjustModal";
import { EinvoiceCell, EinvoiceSettingsModal } from "./EinvoicePanel";
import { FeePlansPanel } from "./FeePlansPanel";
import { InvoiceModal } from "./InvoiceModal";
import { NewBillModal } from "./NewBillModal";

const PAGE = 25;

export function BillingTab({ data, persist, user }) {
  const { t } = useT();
  const { hasFeature } = useTenant();
  const invoicing = hasFeature("billingInvoice"); // Pro and above
  const einvoicing = hasFeature("einvoice");      // Advanced
  const profile = getProfile(data);
  const cur = profile.currency || "MYR";
  const [invoiceBillId, setInvoiceBillId] = useState(null);
  const bills = data.bills || [];
  const invoiceBill = bills.find((b) => b.id === invoiceBillId);
  const studentOf = (b) => data.students.find((s) => s.id === b.studentId);
  const guardianOf = (b) => data.users.find((u) => studentOf(b)?.parentIds?.includes(u.id));

  if (user.role === "admin" || user.role === "manager") {
    return <StaffBilling {...{ data, persist, user, invoicing, einvoicing, profile, cur, bills, invoiceBill, setInvoiceBillId, studentOf, guardianOf }} />;
  }

  // ---- Parent view ----
  const myKids = data.students.filter((s) => s.parentIds.includes(user.id));
  const myBills = bills.filter((b) => myKids.some((k) => k.id === b.studentId));
  const outstanding = myBills.filter((b) => b.status === "unpaid").reduce((sum, b) => sum + billTotal(b, profile), 0);
  const sorted = [...myBills].sort((a, b) => b.createdDate.localeCompare(a.createdDate));
  const requested = myBills.filter((b) => b.status === "unpaid" && b.paymentRequested);
  return (
    <>
      <div className="sm-grid">
        <Card eyebrow={t("billing.eyebrow")} title={t("billing.totalOutstanding")}>
          <div className="sm-big-stat" style={{ color: outstanding > 0 ? "var(--rust)" : "var(--sage)" }}>{moneyIn(outstanding, cur)}</div>
        </Card>
      </div>
      {requested.length > 0 && (
        <div className="tt-banner" role="status"><BellRing size={14} /> Payment requested for {requested.length} new invoice{requested.length === 1 ? "" : "s"}: {requested.slice(0, 3).map((b) => b.description).join("; ")}{requested.length > 3 ? "…" : ""}</div>
      )}
      <Card title={t("billing.titlePlain")} eyebrow={t("billing.eyebrow")}>
        <div className="bl-scroll">
          <table className="sm-table">
            <thead><tr><th>{t("att.class")}</th><th>{t("billing.description")}</th><th>{t("billing.amount")}</th><th>{t("billing.due")}</th><th>{t("billing.status")}</th>{invoicing && <th></th>}</tr></thead>
            <tbody>
              {sorted.map((b) => (
                <tr key={b.id}>
                  <td>{studentOf(b)?.name || "—"}</td>
                  <td>{b.description}{b.discount && <span className="sm-tag" style={{ marginLeft: 6 }}>Discount applied</span>}{b.status === "unpaid" && b.paymentRequested && <span className="sm-tag" style={{ marginLeft: 6 }}>Payment requested</span>}</td>
                  <td className="sm-mono">{moneyIn(billTotal(b, profile), cur)}</td>
                  <td className="sm-mono">{fmtDate(b.dueDate)}</td>
                  <td><StatusPill status={b.status === "paid" ? "present" : "absent"} label={b.status === "paid" ? t("billing.paid") : t("billing.unpaid")} /></td>
                  {invoicing && <td>{b.invoiceNo && <button className="sm-btn-ghost" type="button" onClick={() => setInvoiceBillId(b.id)}><FileText size={13} /> {b.invoiceNo}</button>}</td>}
                </tr>
              ))}
              {sorted.length === 0 && <tr><td colSpan={invoicing ? 6 : 5}><EmptyState text={t("billing.none")} /></td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
      {invoiceBill && myBills.includes(invoiceBill) && <InvoiceModal data={data} bill={invoiceBill} student={studentOf(invoiceBill)} guardian={guardianOf(invoiceBill)} profile={profile} onClose={() => setInvoiceBillId(null)} />}
    </>
  );
}

function StaffBilling({ data, persist, user, invoicing, einvoicing, profile, cur, bills, invoiceBill, setInvoiceBillId, studentOf, guardianOf }) {
  const { requestDelete } = useDeleteGuard();
  const today = todayISO();
  const [section, setSection] = useState("bills");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [shown, setShown] = useState(PAGE);
  const [showNew, setShowNew] = useState(false);
  const [adjustId, setAdjustId] = useState(null);
  const [showEinv, setShowEinv] = useState(false);

  const totals = useMemo(() => {
    const billed = bills.reduce((s, b) => s + billTotal(b, profile), 0);
    const paid = bills.filter((b) => b.status === "paid").reduce((s, b) => s + billTotal(b, profile), 0);
    const overdue = bills.filter((b) => isOverdue(b, today));
    return { billed, paid, outstanding: billed - paid, overdueCount: overdue.length, overdueAmt: overdue.reduce((s, b) => s + billTotal(b, profile), 0) };
  }, [bills, profile, today]);

  const active = hasFilters(filters);
  const results = useMemo(() => (active ? searchBills(data, filters, today) : []), [data, filters, active, today]);
  const setF = (patch) => { setFilters((f) => ({ ...f, ...patch })); setShown(PAGE); };
  const patchBill = (id, patch) => persist({ ...data, bills: bills.map((b) => (b.id === id ? { ...b, ...patch } : b)) });
  const toggleStatus = (b) => patchBill(b.id, { status: b.status === "paid" ? "unpaid" : "paid", paidDate: b.status === "paid" ? null : today });
  const issueInvoice = (id) => patchBill(id, { invoiceNo: nextInvoiceNo(bills), issuedDate: today });
  const adjustBillRec = bills.find((b) => b.id === adjustId);
  const lock = einvoiceLock(data);
  const thisMonth = today.slice(0, 7);
  const cols = 6 + (invoicing ? 1 : 0) + (einvoicing ? 1 : 0);

  return (
    <>
      <div className="sm-grid">
        <Card eyebrow="All time" title="Total billed"><div className="sm-big-stat">{moneyIn(totals.billed, cur)}</div></Card>
        <Card eyebrow="Collected" title="Paid"><div className="sm-big-stat" style={{ color: "var(--sage)" }}>{moneyIn(totals.paid, cur)}</div></Card>
        <Card eyebrow="Pending" title="Outstanding"><div className="sm-big-stat" style={{ color: totals.outstanding > 0 ? "var(--rust)" : "var(--sage)" }}>{moneyIn(totals.outstanding, cur)}</div></Card>
        <Card eyebrow="Past due date" title="Overdue"><div className="sm-big-stat" style={{ color: totals.overdueCount ? "var(--rust)" : "var(--sage)" }}>{totals.overdueCount}</div><div className="sm-subtle">{moneyIn(totals.overdueAmt, cur)} to collect</div></Card>
      </div>

      <Card
        title="Billing"
        eyebrow={`${user.role === "manager" ? "Manager" : "Admin"} · Billing`}
        right={
          <div className="bl-actions">
            {einvoicing && <button className="sm-btn-ghost" type="button" onClick={() => setShowEinv(true)}>{lock.configured ? <Lock size={13} /> : <ShieldCheck size={13} />} e-Invoice settings{lock.pending ? " (change pending)" : ""}</button>}
            <button className="sm-btn" type="button" onClick={() => setShowNew(true)}><Plus size={15} /> New bill</button>
          </div>
        }
      >
        <div className="tt-tabs" role="tablist">
          {[["bills", "Bills"], ["plans", "Fee plans"]].map(([id, label]) => (
            <button key={id} role="tab" type="button" aria-selected={section === id} className={`tt-tab ${section === id ? "is-on" : ""}`} onClick={() => setSection(id)}>{label}{id === "plans" && (data.feePlans || []).length > 0 && <span className="tt-badge is-warn">{data.feePlans.length}</span>}</button>
          ))}
        </div>

        {section === "bills" && (
          <>
            <div className="bl-filters" role="search">
              <div className="sm-input-icon bl-search"><Search size={15} /><input type="search" value={filters.q} onChange={(e) => setF({ q: e.target.value })} placeholder="Search student, student ID, invoice no. or parent" aria-label="Search bills" /></div>
              <input type="month" value={filters.month} onChange={(e) => setF({ month: e.target.value })} aria-label="Billing month" />
              <select value={filters.status} onChange={(e) => setF({ status: e.target.value })} aria-label="Status"><option value="">Any status</option><option value="unpaid">Unpaid</option><option value="overdue">Overdue</option><option value="paid">Paid</option></select>
              <select value={filters.kind} onChange={(e) => setF({ kind: e.target.value })} aria-label="Bill type"><option value="">All types</option><option value="recurring">Recurring fee</option><option value="addon">Add-on</option></select>
              {active && <button className="sm-btn-ghost" type="button" onClick={() => { setFilters(EMPTY_FILTERS); setShown(PAGE); }}><X size={13} /> Clear</button>}
            </div>

            {!active ? (
              <div className="bl-prompt">
                <Search size={22} />
                <strong>Search to view bills</strong>
                <span className="sm-subtle">{bills.length} bill{bills.length === 1 ? "" : "s"} on record. Search above, or jump to:</span>
                <div className="sm-chips" style={{ justifyContent: "center" }}>
                  <button type="button" className="sm-chip-toggle" onClick={() => setF({ status: "unpaid" })}>Unpaid</button>
                  <button type="button" className="sm-chip-toggle" onClick={() => setF({ status: "overdue" })}>Overdue ({totals.overdueCount})</button>
                  <button type="button" className="sm-chip-toggle" onClick={() => setF({ month: thisMonth })}>This month</button>
                  <button type="button" className="sm-chip-toggle" onClick={() => setF({ kind: "recurring" })}>Recurring fees</button>
                </div>
              </div>
            ) : (
              <>
                <p className="sm-subtle" role="status" style={{ margin: "0 0 8px" }}>{results.length} matching bill{results.length === 1 ? "" : "s"}</p>
                <div className="bl-scroll">
                  <table className="sm-table">
                    <thead><tr><th>Student</th><th>Description</th><th>Amount</th><th>Due</th><th>Status</th>{invoicing && <th>Invoice</th>}{einvoicing && <th>e-Invoice</th>}<th></th></tr></thead>
                    <tbody>
                      {results.slice(0, shown).map((b) => {
                        const student = studentOf(b);
                        const tot = billTotal(b, profile);
                        const late = isOverdue(b, today);
                        return (
                          <tr key={b.id}>
                            <td>{student?.name || "—"}<div className="sm-subtle bl-id">ID {student?.id || "—"}</div></td>
                            <td>{b.description}
                              <div className="bl-tags">
                                {b.kind === "recurring" ? <span className="sm-tag">Recurring</span> : <span className="sm-tag">Add-on</span>}
                                {b.discount && <span className="sm-tag" title={b.discount.reason}>Discount</span>}
                                {(b.adjustments || []).length > 0 && <span className="sm-tag" title={b.adjustments.at(-1).summary}>Adjusted by {b.adjustments.at(-1).byName}</span>}
                              </div>
                            </td>
                            <td className="sm-mono">{moneyIn(tot, cur)}</td>
                            <td className="sm-mono">{fmtDate(b.dueDate)}{late && <div className="bl-late">Overdue</div>}</td>
                            <td>
                              <button className={`sm-pill sm-pill-clickable ${b.status === "paid" ? "sm-pill-present" : "sm-pill-absent"}`} type="button" onClick={() => toggleStatus(b)}>
                                {b.status === "paid" ? <Check size={11} /> : <Clock3 size={11} />} {b.status}
                              </button>
                            </td>
                            {invoicing && (
                              <td>{b.invoiceNo
                                ? <button className="sm-link-btn" type="button" onClick={() => setInvoiceBillId(b.id)}>{b.invoiceNo}</button>
                                : <button className="sm-btn-ghost" type="button" onClick={() => issueInvoice(b.id)}><FileText size={13} /> Issue</button>}</td>
                            )}
                            {einvoicing && <td><EinvoiceCell data={data} bill={b} onChange={(patch) => patchBill(b.id, patch)} /></td>}
                            <td className="bl-row-actions">
                              <button className="sm-icon-btn" type="button" aria-label="Adjust bill" title="Adjust / discount" onClick={() => setAdjustId(b.id)}><SlidersHorizontal size={15} /></button>
                              <button className="sm-icon-btn" type="button" aria-label="Delete bill" onClick={() => requestDelete({ label: `bill "${b.description}"`, detail: `${student?.name || "Unknown student"} · ${moneyIn(tot, cur)}`, onConfirm: () => persist({ ...data, bills: bills.filter((x) => x.id !== b.id) }) })}><Trash2 size={15} /></button>
                            </td>
                          </tr>
                        );
                      })}
                      {results.length === 0 && <tr><td colSpan={cols}><EmptyState text="No bills match your search." /></td></tr>}
                    </tbody>
                  </table>
                </div>
                {results.length > shown && <div style={{ textAlign: "center", marginTop: 10 }}><button className="sm-btn-ghost" type="button" onClick={() => setShown(shown + PAGE)}>Show more ({results.length - shown} left)</button></div>}
              </>
            )}
          </>
        )}
        {section === "plans" && <FeePlansPanel data={data} persist={persist} user={user} currency={cur} issueInvoices={invoicing} />}
      </Card>

      {showEinv && <EinvoiceSettingsModal data={data} persist={persist} user={user} onClose={() => setShowEinv(false)} />}
      {showNew && <NewBillModal data={data} persist={persist} onClose={() => setShowNew(false)} />}
      {adjustBillRec && (
        <BillAdjustModal bill={adjustBillRec} student={studentOf(adjustBillRec)} profile={profile} user={user} onClose={() => setAdjustId(null)}
          onSave={(next) => { persist({ ...data, bills: bills.map((b) => (b.id === next.id ? next : b)) }); setAdjustId(null); }} />
      )}
      {invoiceBill && <InvoiceModal data={data} persist={persist} user={user} bill={invoiceBill} student={studentOf(invoiceBill)} guardian={guardianOf(invoiceBill)} profile={profile} onClose={() => setInvoiceBillId(null)} />}
    </>
  );
}

