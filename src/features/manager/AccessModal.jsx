import { useState } from "react";
import { Save, X } from "lucide-react";
import { DEFAULT_TAB_LABELS } from "../../config/roles";
import { DENIABLE_TABS, DEPARTMENTS, applyDepartment } from "../../domain/access";

/* Manager sets which pages one Administrator can open (e.g. Front desk: no Billing / Payroll). */
export function AccessModal({ admin, onSave, onClose }) {
  const [access, setAccess] = useState(() => ({ department: "full", denied: [], grants: [], ...(admin.access || {}) }));
  const denied = new Set(access.denied);
  const toggle = (id) => {
    const next = new Set(denied);
    if (next.has(id)) next.delete(id); else next.add(id);
    setAccess({ ...access, department: "custom", denied: [...next] });
  };
  const grant = access.grants.includes("subscription");
  return (
    <div className="sm-modal-overlay" onClick={onClose}>
      <div className="sm-modal" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
        <div className="sm-modal-head"><h3>Page access · {admin.name}</h3><button className="sm-icon-btn" type="button" aria-label="Close" onClick={onClose}><X size={16} /></button></div>
        <label className="sm-field"><span>Department</span>
          <select value={access.department} onChange={(e) => setAccess(applyDepartment(access, e.target.value))}>
            {Object.entries(DEPARTMENTS).map(([id, d]) => <option key={id} value={id}>{d.label}</option>)}
          </select>
        </label>
        <p className="sm-subtle" style={{ margin: "10px 0 6px" }}>Tick the pages this person may open.</p>
        <div className="sm-modal-grid">
          {DENIABLE_TABS.map((id) => (
            <label key={id} className="sm-check"><input type="checkbox" checked={!denied.has(id)} onChange={() => toggle(id)} /> {DEFAULT_TAB_LABELS[id] || id}</label>
          ))}
        </div>
        <label className="sm-check" style={{ marginTop: 12 }}>
          <input type="checkbox" checked={grant} onChange={(e) => setAccess({ ...access, grants: e.target.checked ? ["subscription"] : [] })} />
          Can view the Subscription page (view only)
        </label>
        <div className="sm-modal-actions">
          <button className="sm-btn-ghost" type="button" onClick={onClose}>Cancel</button>
          <button className="sm-btn" type="button" onClick={() => onSave(access)}><Save size={15} /> Save access</button>
        </div>
      </div>
    </div>
  );
}
