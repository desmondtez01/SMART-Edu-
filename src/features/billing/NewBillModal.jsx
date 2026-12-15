import { useState } from "react";
import { AlertCircle, Calendar, DollarSign, Plus, X } from "lucide-react";
import { ADDON_CATEGORIES, RECURRING_LOOKS_LIKE } from "../../domain/billing";
import { todayISO } from "../../lib/dates";
import { uid } from "../../lib/ids";

/* One-off / add-on charges only (books, uniform, exams, trips, materials, late fees).
   Regular tuition and term fees are billed automatically from a Fee plan. */
export function NewBillModal({ data, persist, onClose }) {
  const [f, setF] = useState({ studentId: "", category: ADDON_CATEGORIES[0], description: "", amount: "", dueDate: todayISO() });
  const [error, setError] = useState("");
  const students = [...data.students].sort((a, b) => a.name.localeCompare(b.name));
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));

  const create = () => {
    setError("");
    if (!f.studentId) return setError("Select a student.");
    const amt = Number(f.amount);
    if (!(amt > 0)) return setError("Enter a valid amount.");
    const label = f.description.trim() || f.category;
    if (RECURRING_LOOKS_LIKE.test(label) || RECURRING_LOOKS_LIKE.test(f.description)) {
      return setError("Regular tuition / school fees are billed automatically. Set them up under Fee plans instead — New bill is for add-on charges only.");
    }
    const description = f.description.trim() ? `${f.category}: ${f.description.trim()}` : f.category;
    const bill = {
      id: uid("b"), studentId: f.studentId, description, amount: amt, dueDate: f.dueDate || todayISO(),
      status: "unpaid", createdDate: todayISO(), paidDate: null, kind: "addon", category: f.category,
      lines: [{ id: uid("l"), kind: "addon", label: description, amount: amt }],
    };
    persist({ ...data, bills: [bill, ...(data.bills || [])] });
    onClose();
  };

  return (
    <div className="sm-modal-overlay" onClick={onClose}>
      <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 440 }}>
        <div className="sm-modal-head"><h3>New add-on bill</h3><button className="sm-icon-btn" type="button" aria-label="Close" onClick={onClose}><X size={16} /></button></div>
        <p className="sm-subtle" style={{ marginTop: 0 }}>For one-off charges only — books, uniforms, exams, trips, materials or late fees. Monthly / term tuition is issued automatically from <strong>Fee plans</strong>.</p>
        <div className="sm-modal-grid" style={{ gridTemplateColumns: "1fr" }}>
          <label className="sm-field"><span>Student</span>
            <select value={f.studentId} onChange={(e) => set("studentId", e.target.value)}>
              <option value="">Select a student…</option>
              {students.map((s) => <option key={s.id} value={s.id}>{s.name}{s.grade ? ` · ${s.grade}` : ""}</option>)}
            </select>
          </label>
          <label className="sm-field"><span>Charge type</span>
            <select value={f.category} onChange={(e) => set("category", e.target.value)}>{ADDON_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          </label>
          <label className="sm-field"><span>Details (optional)</span><input value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="e.g. Year 7 Science workbook" /></label>
          <label className="sm-field"><span>Amount</span><div className="sm-input-icon"><DollarSign size={15} /><input type="number" min="0" step="0.01" value={f.amount} onChange={(e) => set("amount", e.target.value)} placeholder="0.00" /></div></label>
          <label className="sm-field"><span>Due date</span><div className="sm-input-icon"><Calendar size={15} /><input type="date" value={f.dueDate} onChange={(e) => set("dueDate", e.target.value)} /></div></label>
        </div>
        {error && <div className="sm-auth-error" role="alert"><AlertCircle size={14} /> {error}</div>}
        <div className="sm-modal-actions">
          <button className="sm-btn-ghost" type="button" onClick={onClose}>Cancel</button>
          <button className="sm-btn" type="button" onClick={create}><Plus size={15} /> Create bill</button>
        </div>
      </div>
    </div>
  );
}
