import { useMemo, useState } from "react";
import { AlertCircle, Check, Plus, Trash2, X } from "lucide-react";
import { adjustBill, billLines, computeTotals } from "../../domain/billing";
import { fmtDate } from "../../lib/dates";
import { moneyIn } from "../../lib/format";
import { uid } from "../../lib/ids";

/* Admin / Manager adjustment: edit add-on lines and apply a discount. Totals recalculate live; the change is logged on the bill and in the audit log. */
export function BillAdjustModal({ bill, student, profile, user, onSave, onClose }) {
  const cur = profile?.currency || "MYR";
  const [lines, setLines] = useState(() => billLines(bill).map((l) => ({ ...l })));
  const [dType, setDType] = useState(bill.discount?.type || "fixed");
  const [dValue, setDValue] = useState(bill.discount?.value ?? "");
  const [reason, setReason] = useState(bill.discount?.reason || "");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const draft = useMemo(() => ({
    ...bill,
    lines: lines.map((l) => ({ ...l, amount: Number(l.amount) || 0 })),
    discount: Number(dValue) > 0 ? { type: dType, value: Number(dValue), reason } : null,
  }), [bill, lines, dType, dValue, reason]);
  const t = computeTotals(draft, profile);
  const setLine = (id, patch) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  const save = () => {
    setError("");
    const res = adjustBill(bill, { lines, discount: Number(dValue) > 0 ? { type: dType, value: dValue, reason } : null, note }, user);
    if (res.error) return setError(res.error);
    onSave(res.bill);
  };

  return (
    <div className="sm-modal-overlay" onClick={onClose}>
      <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
        <div className="sm-modal-head"><h3>Adjust bill</h3><button className="sm-icon-btn" type="button" aria-label="Close" onClick={onClose}><X size={16} /></button></div>
        <p className="sm-subtle" style={{ marginTop: 0 }}>{student?.name || "Student"} · {bill.invoiceNo || "no invoice yet"} · due {fmtDate(bill.dueDate)}</p>

        <div className="sm-modal-section-label">Line items</div>
        <ul className="bl-lines">
          {lines.map((l) => (
            <li key={l.id}>
              {l.kind === "fee"
                ? <><span className="bl-line-label">{l.label} <small className="sm-subtle">(plan fee — fixed)</small></span><span className="sm-mono">{moneyIn(l.amount, cur)}</span></>
                : <>
                    <input value={l.label} onChange={(e) => setLine(l.id, { label: e.target.value })} aria-label="Line label" />
                    <input type="number" min="0" step="0.01" value={l.amount} onChange={(e) => setLine(l.id, { amount: e.target.value })} aria-label="Line amount" className="bl-amt" />
                    <button className="sm-icon-btn" type="button" aria-label="Remove line" onClick={() => setLines((ls) => ls.filter((x) => x.id !== l.id))} disabled={lines.length === 1}><Trash2 size={14} /></button>
                  </>}
            </li>
          ))}
        </ul>
        <button className="sm-link-btn" type="button" onClick={() => setLines((ls) => [...ls, { id: uid("l"), kind: "addon", label: "", amount: "" }])}><Plus size={12} style={{ verticalAlign: "-2px" }} /> Add add-on line</button>

        <div className="sm-modal-section-label">Discount</div>
        <div className="bl-discount">
          <select value={dType} onChange={(e) => setDType(e.target.value)} aria-label="Discount type"><option value="fixed">Fixed amount ({cur})</option><option value="percent">Percentage (%)</option></select>
          <input type="number" min="0" step="0.01" value={dValue} onChange={(e) => setDValue(e.target.value)} placeholder="0" aria-label="Discount value" />
        </div>
        <label className="sm-field" style={{ marginTop: 8 }}><span>Discount reason {Number(dValue) > 0 && <em className="sm-subtle">(required)</em>}</span><input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Sibling discount, scholarship, goodwill" /></label>
        <label className="sm-field" style={{ marginTop: 8 }}><span>Note for the log (optional)</span><input value={note} onChange={(e) => setNote(e.target.value)} /></label>

        <dl className="bl-totals" aria-live="polite">
          <div><dt>Subtotal</dt><dd>{moneyIn(t.subtotal, cur)}</dd></div>
          <div><dt>Discount</dt><dd>{t.discount ? `− ${moneyIn(t.discount, cur)}` : "—"}</dd></div>
          {t.rate > 0 && <div><dt>Tax ({t.rate}%)</dt><dd>{moneyIn(t.tax, cur)}</dd></div>}
          <div className="is-total"><dt>Payable</dt><dd>{moneyIn(t.total, cur)}</dd></div>
        </dl>

        {(bill.adjustments || []).length > 0 && (
          <details className="bl-history"><summary>Adjustment history ({bill.adjustments.length})</summary>
            <ul>{[...bill.adjustments].reverse().map((a) => <li key={a.id}><strong>{a.byName}</strong> · {new Date(a.at).toLocaleString()}<br /><span className="sm-subtle">{a.summary}</span></li>)}</ul>
          </details>
        )}
        {error && <div className="sm-auth-error" role="alert"><AlertCircle size={14} /> {error}</div>}
        <div className="sm-modal-actions">
          <button className="sm-btn-ghost" type="button" onClick={onClose}>Cancel</button>
          <button className="sm-btn" type="button" onClick={save}><Check size={15} /> Apply adjustment</button>
        </div>
      </div>
    </div>
  );
}
