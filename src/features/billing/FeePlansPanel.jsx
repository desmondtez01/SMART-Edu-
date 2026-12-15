import { useState } from "react";
import { AlertCircle, CalendarClock, Check, Pause, Pencil, Play, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { useDeleteGuard } from "../../components/DeleteGuard";
import { EmptyState } from "../../components/ui/EmptyState";
import { FREQUENCIES, nextBillingDate, planStudents, runDueSchedules } from "../../domain/billing";
import { fmtDate, todayISO } from "../../lib/dates";
import { moneyIn } from "../../lib/format";
import { uid } from "../../lib/ids";

const blank = () => ({ name: "", amount: "", frequency: "monthly", billingDay: 1, dueOffsetDays: 14, startDate: todayISO(), endDate: "", active: true, classIds: [], studentIds: [] });

/* Recurring fixed fees (tuition etc.). Invoices are issued automatically on the billing date — see useDueBilling. */
export function FeePlansPanel({ data, persist, user, currency, issueInvoices }) {
  const { requestDelete } = useDeleteGuard();
  const [editing, setEditing] = useState(null);
  const [note, setNote] = useState("");
  const plans = data.feePlans || [];
  const today = todayISO();
  const classes = [...data.classes].sort((a, b) => a.year - b.year || a.name.localeCompare(b.name));

  const save = (plan) => {
    const rec = { ...plan, amount: Number(plan.amount), billingDay: Number(plan.billingDay), dueOffsetDays: Number(plan.dueOffsetDays) || 0 };
    const exists = plans.some((p) => p.id === rec.id);
    persist({ ...data, feePlans: exists ? plans.map((p) => (p.id === rec.id ? { ...p, ...rec } : p)) : [{ ...rec, billedKeys: [], createdDate: today, createdBy: user.id }, ...plans] });
    setEditing(null);
  };
  const toggle = (p) => persist({ ...data, feePlans: plans.map((x) => (x.id === p.id ? { ...x, active: !x.active } : x)) });
  const remove = (p) => persist({ ...data, feePlans: plans.filter((x) => x.id !== p.id) });
  const runNow = () => {
    const res = runDueSchedules(data, today, { issueInvoices, actor: user });
    if (res.created) persist(res.data);
    setNote(res.created ? `Issued ${res.created} invoice${res.created === 1 ? "" : "s"}.` : "Nothing due — every scheduled invoice has already been issued.");
  };

  return (
    <div>
      <div className="bl-plans-head">
        <h4>Recurring fixed fees</h4>
        <div className="bl-actions">
          <button className="sm-btn-ghost" type="button" onClick={runNow}><RefreshCw size={14} /> Check due now</button>
          <button className="sm-btn" type="button" onClick={() => setEditing(blank())}><Plus size={15} /> New fee plan</button>
        </div>
      </div>
      <p className="sm-subtle" style={{ marginTop: 0 }}>A fee plan bills its students automatically on the billing date — no manual bill needed. Each student is billed once per period, even if the app is opened many times. Invoices are issued when a Manager or Administrator next opens SKYschool on or after the date.</p>
      {note && <div className="tt-banner" role="status" style={{ marginBottom: 10 }}>{note}</div>}
      {plans.length === 0 ? <EmptyState text="No fee plans yet. Add your monthly or term tuition fee to bill automatically." /> : (
        <ul className="bl-plans">
          {plans.map((p) => {
            const n = planStudents(data, p).length;
            const next = nextBillingDate(p, today);
            return (
              <li key={p.id} className={p.active ? "" : "is-paused"}>
                <div className="bl-plan-main">
                  <strong>{p.name}</strong>
                  <span className="sm-tag">{FREQUENCIES[p.frequency]?.label}</span>
                  {!p.active && <span className="sm-tag">Paused</span>}
                  <div className="sm-subtle">{moneyIn(p.amount, currency)} · billed on day {p.billingDay} · due {p.dueOffsetDays} day{p.dueOffsetDays === 1 ? "" : "s"} later · {n} student{n === 1 ? "" : "s"}</div>
                  <div className="sm-subtle"><CalendarClock size={12} style={{ verticalAlign: "-2px" }} /> {p.active ? (next ? `Next invoice ${fmtDate(next)}` : "No further billing dates") : "Not billing"} · {(p.billedKeys || []).length} issued so far</div>
                </div>
                <div className="bl-actions">
                  <button className="sm-icon-btn" type="button" aria-label={p.active ? "Pause plan" : "Resume plan"} title={p.active ? "Pause" : "Resume"} onClick={() => toggle(p)}>{p.active ? <Pause size={15} /> : <Play size={15} />}</button>
                  <button className="sm-icon-btn" type="button" aria-label="Edit plan" onClick={() => setEditing({ ...p, endDate: p.endDate || "" })}><Pencil size={15} /></button>
                  <button className="sm-icon-btn" type="button" aria-label="Delete plan" onClick={() => requestDelete({ label: `fee plan "${p.name}"`, detail: "Invoices already issued stay; no new ones will be created.", onConfirm: () => remove(p) })}><Trash2 size={15} /></button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {editing && <FeePlanModal plan={editing} data={data} classes={classes} currency={currency} onSave={save} onClose={() => setEditing(null)} />}
    </div>
  );
}

function FeePlanModal({ plan, data, classes, currency, onSave, onClose }) {
  const [f, setF] = useState(() => ({ ...plan, id: plan.id || uid("fp") }));
  const [error, setError] = useState("");
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const toggleIn = (k, id) => set(k, f[k].includes(id) ? f[k].filter((x) => x !== id) : [...f[k], id]);
  const count = planStudents(data, f).length;
  const extra = data.students.filter((s) => !(s.classIds || []).some((c) => f.classIds.includes(c)));

  const submit = () => {
    setError("");
    if (!f.name.trim()) return setError("Give the plan a name, e.g. Monthly tuition fee.");
    if (!(Number(f.amount) > 0)) return setError("Enter the fee amount.");
    const day = Number(f.billingDay);
    if (!(day >= 1 && day <= 31)) return setError("Billing day must be between 1 and 31 (short months use their last day).");
    if (!f.startDate) return setError("Choose a start date.");
    if (f.endDate && f.endDate < f.startDate) return setError("The end date is before the start date.");
    if (count === 0) return setError("Assign at least one class or student.");
    onSave({ ...f, name: f.name.trim() });
  };

  return (
    <div className="sm-modal-overlay" onClick={onClose}>
      <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 560 }}>
        <div className="sm-modal-head"><h3>{plan.id ? "Edit fee plan" : "New fee plan"}</h3><button className="sm-icon-btn" type="button" aria-label="Close" onClick={onClose}><X size={16} /></button></div>
        <div className="sm-modal-grid">
          <label className="sm-field" style={{ gridColumn: "1 / -1" }}><span>Plan name</span><input value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Monthly tuition fee" /></label>
          <label className="sm-field"><span>Amount per student ({currency})</span><input type="number" min="0" step="0.01" value={f.amount} onChange={(e) => set("amount", e.target.value)} /></label>
          <label className="sm-field"><span>Frequency</span><select value={f.frequency} onChange={(e) => set("frequency", e.target.value)}>{Object.entries(FREQUENCIES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
          <label className="sm-field"><span>Billing day of month</span><input type="number" min="1" max="31" value={f.billingDay} onChange={(e) => set("billingDay", e.target.value)} /></label>
          <label className="sm-field"><span>Due date: days after billing</span><input type="number" min="0" max="120" value={f.dueOffsetDays} onChange={(e) => set("dueOffsetDays", e.target.value)} /></label>
          <label className="sm-field"><span>Start date</span><input type="date" value={f.startDate} onChange={(e) => set("startDate", e.target.value)} /></label>
          <label className="sm-field"><span>End date (optional)</span><input type="date" value={f.endDate} onChange={(e) => set("endDate", e.target.value)} /></label>
        </div>
        <p className="sm-subtle" style={{ margin: "6px 0 0" }}>The first invoice is the first billing day on or after the start date. Set a past start date only if you want the missed periods billed now.</p>

        <div className="sm-modal-section-label">Classes billed <span className="sm-subtle" style={{ textTransform: "none", letterSpacing: 0 }}>· {count} student{count === 1 ? "" : "s"} in total</span></div>
        <div className="sm-chips">
          {classes.map((c) => <button key={c.id} type="button" aria-pressed={f.classIds.includes(c.id)} className={`sm-chip-toggle${f.classIds.includes(c.id) ? " is-on" : ""}`} onClick={() => toggleIn("classIds", c.id)}>{f.classIds.includes(c.id) && <Check size={13} />} {c.name}</button>)}
          {classes.length === 0 && <span className="sm-subtle">No classes yet.</span>}
        </div>
        <div className="sm-modal-section-label">Extra individual students</div>
        <select value="" onChange={(e) => e.target.value && toggleIn("studentIds", e.target.value)} aria-label="Add a student">
          <option value="">+ Add a student…</option>
          {extra.filter((s) => !f.studentIds.includes(s.id)).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <div className="sm-chips" style={{ marginTop: 8 }}>
          {f.studentIds.map((id) => <button key={id} type="button" className="sm-chip-toggle is-on" onClick={() => toggleIn("studentIds", id)}>{data.students.find((s) => s.id === id)?.name || id} <X size={12} /></button>)}
        </div>
        <label className="sm-check-item" style={{ marginTop: 14 }}><input type="checkbox" checked={f.active} onChange={(e) => set("active", e.target.checked)} /> Active (bill automatically)</label>
        {error && <div className="sm-auth-error" role="alert"><AlertCircle size={14} /> {error}</div>}
        <div className="sm-modal-actions"><button className="sm-btn-ghost" type="button" onClick={onClose}>Cancel</button><button className="sm-btn" type="button" onClick={submit}><Check size={15} /> Save plan</button></div>
      </div>
    </div>
  );
}
