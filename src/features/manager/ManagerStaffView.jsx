import { useState } from "react";
import { AlertCircle, Calendar, Mail, Phone, Plus, Search, Trash2, X } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { BLANK_STAFF_FORM } from "../../domain/forms";
import { fmtDate, todayISO } from "../../lib/dates";
import { uid } from "../../lib/ids";

/* Full staff directory — teachers (from Admin > Teachers, shown for
   visibility only) plus office/support staff, which the manager adds and
   manages directly here. Teachers stay Admin's to hire/edit/remove; this
   page only ever creates or deletes the non-teaching kind. */
export function ManagerStaffView({ data, persist, user, requestDelete }) {
  const [q, setQ] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState(BLANK_STAFF_FORM);
  const [error, setError] = useState("");

  const teachers = data.users.filter((u) => u.role === "teacher");
  const officeStaff = data.staff || [];

  const combined = [
    ...teachers.map((t) => ({ kind: "Teacher", name: t.name, position: t.specialization || t.title || "Teacher", department: "Teaching", email: t.username, phone: t.phone || "", employeeId: t.employeeId || "", hireDate: t.hireDate || "", id: t.id })),
    ...officeStaff.map((s) => ({ kind: "Office staff", ...s })),
  ]
    .filter((r) => !q.trim() || `${r.name} ${r.position} ${r.department}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  const openAdd = () => {
    const nextNum = officeStaff.length + 1;
    setForm({ ...BLANK_STAFF_FORM, employeeId: `STF-${String(nextNum).padStart(4, "0")}`, hireDate: todayISO() });
    setError("");
    setShowAdd(true);
  };

  const saveStaff = () => {
    setError("");
    if (!form.name.trim()) { setError("Enter the staff member's name."); return; }
    if (!form.position.trim()) { setError("Enter their position/role."); return; }
    const record = {
      id: uid("stf"),
      name: form.name.trim(),
      position: form.position.trim(),
      department: form.department.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      employeeId: form.employeeId.trim(),
      hireDate: form.hireDate || todayISO(),
      employmentType: form.employmentType,
    };
    persist({ ...data, staff: [record, ...officeStaff] });
    setShowAdd(false);
  };

  const removeStaff = (s) => {
    requestDelete({
      label: `staff member "${s.name}"`,
      detail: s.position,
      onConfirm: () => persist({ ...data, staff: officeStaff.filter((x) => x.id !== s.id) }),
    });
  };

  return (
    <Card
      title="Staff"
      eyebrow="Manager · Everyone on payroll"
      right={<button className="sm-btn" onClick={openAdd}><Plus size={15} /> Add staff</button>}
    >
      <p className="sm-subtle" style={{ marginTop: -4, marginBottom: 12 }}>
        Teachers are listed here for visibility, but they're hired and managed from Admin → Teachers. "Add staff" is for office/support staff only.
      </p>
      <div className="sm-input-icon" style={{ maxWidth: 340, marginBottom: 14 }}>
        <Search size={15} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, position or department…" />
      </div>
      <table className="sm-table">
        <thead><tr><th>Name</th><th>Type</th><th>Position</th><th>Department</th><th>Contact</th><th>Hired</th><th></th></tr></thead>
        <tbody>
          {combined.map((r) => (
            <tr key={`${r.kind}-${r.id}`}>
              <td>{r.name}</td>
              <td><span className={`sm-tag${r.kind === "Teacher" ? "" : " sm-tag-exam"}`}>{r.kind}</span></td>
              <td>{r.position}</td>
              <td>{r.department || <span className="sm-subtle">—</span>}</td>
              <td className="sm-mono" style={{ fontSize: 12 }}>{r.email}{r.phone ? ` · ${r.phone}` : ""}</td>
              <td className="sm-mono">{r.hireDate ? fmtDate(r.hireDate) : "—"}</td>
              <td className="sm-row-actions">
                {r.kind === "Office staff" ? (
                  <button className="sm-icon-btn" onClick={() => removeStaff(r)} title="Remove"><Trash2 size={15} /></button>
                ) : (
                  <span className="sm-subtle" style={{ fontSize: 11 }}>via Admin</span>
                )}
              </td>
            </tr>
          ))}
          {combined.length === 0 && <tr><td colSpan={7}><EmptyState text="No staff match." /></td></tr>}
        </tbody>
      </table>

      {showAdd && (
        <div className="sm-modal-overlay" onClick={() => setShowAdd(false)}>
          <div className="sm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="sm-modal-head">
              <h3>Add office staff</h3>
              <button className="sm-icon-btn" onClick={() => setShowAdd(false)}><X size={16} /></button>
            </div>
            <div className="sm-modal-grid">
              <label className="sm-field">
                <span>Full name</span>
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Grace Lim" />
              </label>
              <label className="sm-field">
                <span>Position</span>
                <input value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} placeholder="Front Office Administrator" />
              </label>
              <label className="sm-field">
                <span>Department</span>
                <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="Administration" />
              </label>
              <label className="sm-field">
                <span>Employment type</span>
                <select value={form.employmentType} onChange={(e) => setForm({ ...form, employmentType: e.target.value })}>
                  <option value="Full-time">Full-time</option>
                  <option value="Part-time">Part-time</option>
                  <option value="Contract">Contract</option>
                </select>
              </label>
              <label className="sm-field">
                <span>Email</span>
                <div className="sm-input-icon"><Mail size={15} /><input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="grace.lim@example.com" /></div>
              </label>
              <label className="sm-field">
                <span>Phone</span>
                <div className="sm-input-icon"><Phone size={15} /><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+65 9000 1111" /></div>
              </label>
              <label className="sm-field">
                <span>Employee ID</span>
                <input value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} />
              </label>
              <label className="sm-field">
                <span>Hire date</span>
                <div className="sm-input-icon"><Calendar size={15} /><input type="date" value={form.hireDate} onChange={(e) => setForm({ ...form, hireDate: e.target.value })} /></div>
              </label>
            </div>
            {error && <div className="sm-auth-error"><AlertCircle size={14} /> {error}</div>}
            <div className="sm-modal-actions">
              <button className="sm-btn-ghost" type="button" onClick={() => setShowAdd(false)}>Cancel</button>
              <button className="sm-btn" type="button" onClick={saveStaff}><Plus size={15} /> Add staff</button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
