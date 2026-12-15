/* Billing rules: fee plans (recurring), add-on bills, adjustments/discounts, totals and search.
   Everything operates on one school's data document, so it is school-scoped by construction.

   A bill keeps `amount` = the net amount after discount and before tax. That keeps the e-invoice builder,
   stats and older bills working. Tax (if the school's e-Invoice profile has a tax type) is added on top when shown. */
import { nextInvoiceNo } from "./einvoice";
import { uid } from "../lib/ids";

export const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const ADDON_CATEGORIES = ["Books", "Uniform", "Exam fee", "Field trip", "Extra materials", "Late fee", "Other"];
export const FREQUENCIES = {
  monthly: { label: "Monthly", months: 1 },
  term: { label: "Per term (every 3 months)", months: 3 },
  halfyear: { label: "Every 6 months", months: 6 },
  yearly: { label: "Yearly", months: 12 },
};
export const RECURRING_LOOKS_LIKE = /tuition|school fee|term fee|monthly fee|yuran/i;

const pad = (n) => String(n).padStart(2, "0");
const iso = (y, m0, d) => `${y}-${pad(m0 + 1)}-${pad(d)}`;
const daysInMonth = (y, m0) => new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate();
export const addDays = (isoDate, n) => {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const monthLabel = (key) => new Date(`${key}-01T00:00:00Z`).toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" });

/* ---------- lines, discount, totals ---------- */
export const billLines = (bill) =>
  bill.lines?.length ? bill.lines : [{ id: "l0", kind: bill.kind === "addon" ? "addon" : "fee", label: bill.description, amount: Number(bill.amount) || 0 }];

export function taxRateFor(profile) {
  if (!profile) return 0;
  return profile.taxCode === "06" || profile.taxCode === "E" ? 0 : Number(profile.taxRate) || 0;
}

export function computeTotals(bill, profile) {
  const subtotal = r2(billLines(bill).reduce((s, l) => s + (Number(l.amount) || 0), 0));
  const d = bill.discount;
  let discount = 0;
  if (d && Number(d.value) > 0) discount = d.type === "percent" ? r2((subtotal * Math.min(100, Number(d.value))) / 100) : Math.min(subtotal, r2(d.value));
  const net = r2(Math.max(0, subtotal - discount));
  const rate = taxRateFor(profile);
  const tax = r2((net * rate) / 100);
  return { subtotal, discount, net, rate, tax, total: r2(net + tax) };
}
export const billTotal = (bill, profile) => computeTotals(bill, profile).total;

/** Returns the adjusted bill, or { error }. Only add-on lines and the discount can change; the base fee line is fixed. */
export function adjustBill(bill, { lines, discount, note }, actor) {
  if (bill.status === "paid") return { error: "This bill is already paid. Mark it unpaid first if it really needs a correction." };
  if (bill.einvoice && !["Cancelled", "Invalid"].includes(bill.einvoice.status)) return { error: "An e-Invoice was already submitted for this bill. Cancel it first, then adjust." };
  const clean = lines.map((l) => ({ ...l, label: String(l.label || "").trim(), amount: r2(l.amount) }));
  if (clean.some((l) => !l.label || !(l.amount > 0))) return { error: "Every line needs a label and an amount above zero." };
  const subtotal = r2(clean.reduce((s, l) => s + l.amount, 0));
  let disc = null;
  if (discount && Number(discount.value) > 0) {
    if (discount.type === "percent" && Number(discount.value) > 100) return { error: "A percentage discount can't be above 100%." };
    if (discount.type === "fixed" && Number(discount.value) > subtotal) return { error: "The discount is more than the bill subtotal." };
    if (!String(discount.reason || "").trim()) return { error: "Add a reason for the discount." };
    disc = { type: discount.type, value: Number(discount.value), reason: discount.reason.trim() };
  }
  const next = { ...bill, lines: clean, discount: disc };
  const t = computeTotals(next, null);
  next.amount = t.net;
  const entry = {
    id: uid("adj"), at: new Date().toISOString(), by: actor.id, byName: actor.name, role: actor.role,
    summary: `Subtotal ${t.subtotal.toFixed(2)}${disc ? ` · discount ${disc.type === "percent" ? `${disc.value}%` : disc.value.toFixed(2)} (${disc.reason})` : ""} · payable ${t.net.toFixed(2)}${note ? ` — ${note.trim()}` : ""}`,
  };
  next.adjustments = [...(bill.adjustments || []), entry];
  return { bill: next };
}

export const isOverdue = (bill, today) => bill.status !== "paid" && bill.dueDate < today;

/* ---------- fee plans (recurring) ---------- */
export function planStudents(data, plan) {
  const classIds = new Set(plan.classIds || []);
  const own = new Set(plan.studentIds || []);
  return (data.students || []).filter((s) => own.has(s.id) || (s.classIds || []).some((c) => classIds.has(c)));
}

/** The billing dates of a plan that fall on/before `today` (latest 12 at most). */
export function periodsDue(plan, today) {
  if (!plan.active || !plan.startDate) return [];
  const months = FREQUENCIES[plan.frequency]?.months || 1;
  const [sy, sm] = plan.startDate.split("-").map(Number);
  const out = [];
  for (let idx = sy * 12 + (sm - 1); ; idx += months) {
    const y = Math.floor(idx / 12), m0 = idx % 12;
    const billDate = iso(y, m0, Math.min(Number(plan.billingDay) || 1, daysInMonth(y, m0)));
    if (billDate > today) break;
    if (plan.endDate && billDate > plan.endDate) break;
    if (billDate >= plan.startDate) out.push({ key: `${y}-${pad(m0 + 1)}`, billDate });
    if (out.length > 400) break;
  }
  return out.slice(-12);
}

export function nextBillingDate(plan, today) {
  if (!plan.startDate) return null;
  const months = FREQUENCIES[plan.frequency]?.months || 1;
  const [sy, sm] = plan.startDate.split("-").map(Number);
  for (let idx = sy * 12 + (sm - 1), n = 0; n < 600; idx += months, n++) {
    const y = Math.floor(idx / 12), m0 = idx % 12;
    const d = iso(y, m0, Math.min(Number(plan.billingDay) || 1, daysInMonth(y, m0)));
    if (d > today && d >= plan.startDate && (!plan.endDate || d <= plan.endDate)) return d;
  }
  return null;
}

/** Creates every due, not-yet-billed invoice. Safe to call any number of times: a bill is keyed by
    plan + student + period, remembered on the plan even if the bill is later deleted, so no duplicates. */
export function runDueSchedules(data, today, { issueInvoices = false, actor = null } = {}) {
  const plans = data.feePlans || [];
  if (!plans.length) return { data, created: 0 };
  let bills = [...(data.bills || [])];
  const seen = new Set(bills.map((b) => b.scheduleKey).filter(Boolean));
  let created = 0;
  const nextPlans = plans.map((plan) => {
    const ledger = new Set(plan.billedKeys || []);
    let changed = false;
    const students = planStudents(data, plan);
    for (const p of periodsDue(plan, today)) {
      for (const s of students) {
        const key = `${plan.id}|${s.id}|${p.key}`;
        if (seen.has(key) || ledger.has(key)) continue;
        const bill = {
          id: uid("b"), studentId: s.id, description: `${plan.name} — ${monthLabel(p.key)}`, amount: r2(plan.amount),
          dueDate: addDays(p.billDate, Number(plan.dueOffsetDays) || 0), status: "unpaid", createdDate: today, paidDate: null,
          kind: "recurring", planId: plan.id, periodKey: p.key, scheduleKey: key,
          lines: [{ id: uid("l"), kind: "fee", label: plan.name, amount: r2(plan.amount) }],
          autoGenerated: true, paymentRequested: true, requestedAt: new Date().toISOString(),
        };
        if (issueInvoices) { bill.invoiceNo = nextInvoiceNo([...bills]); bill.issuedDate = today; }
        bills = [bill, ...bills];
        seen.add(key); ledger.add(key); created++; changed = true;
      }
    }
    return changed || (plan.billedKeys || []).length !== ledger.size ? { ...plan, billedKeys: [...ledger], lastRunAt: today } : plan;
  });
  if (!created) return { data, created: 0 };
  return { data: { ...data, bills, feePlans: nextPlans }, created, by: actor?.id };
}

/* ---------- search ---------- */
export const EMPTY_FILTERS = { q: "", month: "", status: "", kind: "" };
export const hasFilters = (f) => !!(f.q.trim() || f.month || f.status || f.kind);

export function searchBills(data, f, today) {
  const q = f.q.trim().toLowerCase();
  return (data.bills || [])
    .filter((b) => {
      const s = data.students.find((x) => x.id === b.studentId);
      const parents = (data.users || []).filter((u) => s?.parentIds?.includes(u.id));
      if (q) {
        const hay = [s?.name, s?.id, b.invoiceNo, b.description, ...parents.map((p) => p.name)].filter(Boolean).join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (f.month && (b.periodKey || (b.dueDate || "").slice(0, 7)) !== f.month && (b.createdDate || "").slice(0, 7) !== f.month) return false;
      if (f.status === "paid" && b.status !== "paid") return false;
      if (f.status === "unpaid" && b.status === "paid") return false;
      if (f.status === "overdue" && !isOverdue(b, today)) return false;
      if (f.kind === "recurring" && b.kind !== "recurring") return false;
      if (f.kind === "addon" && b.kind === "recurring") return false;
      return true;
    })
    .sort((a, b) => (b.createdDate || "").localeCompare(a.createdDate || "") || (b.dueDate || "").localeCompare(a.dueDate || ""));
}
