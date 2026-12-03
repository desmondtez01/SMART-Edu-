import { AlertCircle, Plus, X } from "lucide-react";

export function ClassModal({ form, setForm, isEdit, teacherOptions, error, onSave, onClose }) {
  const set = (patch) => setForm({ ...form, ...patch });
  return (
    <div className="sm-modal-overlay" onClick={onClose}>
      <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
        <div className="sm-modal-head">
          <h3>{isEdit ? "Edit class" : "Add a class"}</h3>
          <button className="sm-icon-btn" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="sm-modal-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <label className="sm-field">
            <span>Year</span>
            <select value={form.year} onChange={(e) => set({ year: e.target.value })}>
              {[7, 8, 9, 10, 11].map((y) => <option key={y} value={y}>Year {y}</option>)}
            </select>
          </label>
          <label className="sm-field">
            <span>Class name</span>
            <input value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. 7D" />
          </label>
          <label className="sm-field">
            <span>Capacity</span>
            <input type="number" min="0" value={form.capacity} onChange={(e) => set({ capacity: e.target.value })} />
          </label>
          <label className="sm-field">
            <span>Homeroom teacher</span>
            <select value={form.homeroomTeacherId} onChange={(e) => set({ homeroomTeacherId: e.target.value })}>
              <option value="">Unassigned</option>
              {teacherOptions.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
        </div>
        {error && <div className="sm-auth-error"><AlertCircle size={14} /> {error}</div>}
        <div className="sm-modal-actions">
          <button className="sm-btn-ghost" type="button" onClick={onClose}>Cancel</button>
          <button className="sm-btn" type="button" onClick={onSave}><Plus size={15} /> {isEdit ? "Save changes" : "Add class"}</button>
        </div>
      </div>
    </div>
  );
}
