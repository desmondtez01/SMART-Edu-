import { useState } from "react";
import { AlertCircle, Check, Clock, Plus, Trash2, Wand2, X } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { DAYS, PERIODS } from "../../config/academics";
import { TimetableGenerator } from "./TimetableGenerator";
import { uid } from "../../lib/ids";
import { LockedButton } from "../subscription/LockedButton";
import { useTenant } from "../../tenancy/TenantContext";

export function AdminTimetable({ data, persist }) {
  const { hasFeature } = useTenant();
  const sortedClasses = [...data.classes].sort((a, b) => a.year - b.year || a.name.localeCompare(b.name));
  const [classId, setClassId] = useState(sortedClasses[0]?.id || "");
  const [editingSlot, setEditingSlot] = useState(null); // { day, periodId }
  const [slotForm, setSlotForm] = useState({ subject: "", teacherId: "" });
  const [showGenerator, setShowGenerator] = useState(false);

  const timetable = data.timetable || [];
  const slotFor = (day, periodId) => timetable.find((t) => t.classId === classId && t.day === day && t.periodId === periodId);

  /* Manual editing gets the same clash protection as the generator: warn if
     the chosen teacher already teaches a different class at this time. */
  const manualClash = editingSlot && slotForm.teacherId
    ? timetable.find((t) =>
        t.teacherId === slotForm.teacherId &&
        t.day === editingSlot.day &&
        t.periodId === editingSlot.periodId &&
        t.classId !== classId
      )
    : null;
  const clashClass = manualClash ? data.classes.find((c) => c.id === manualClash.classId) : null;

  const openSlot = (day, periodId) => {
    const existing = slotFor(day, periodId);
    setSlotForm({ subject: existing?.subject || "", teacherId: existing?.teacherId || "" });
    setEditingSlot({ day, periodId });
  };

  const saveSlot = () => {
    const existing = slotFor(editingSlot.day, editingSlot.periodId);
    let next;
    if (!slotForm.subject.trim()) {
      next = timetable.filter((t) => t.id !== existing?.id);
    } else if (existing) {
      next = timetable.map((t) => (t.id === existing.id ? { ...t, subject: slotForm.subject.trim(), teacherId: slotForm.teacherId } : t));
    } else {
      next = [...timetable, { id: uid("tt"), classId, day: editingSlot.day, periodId: editingSlot.periodId, subject: slotForm.subject.trim(), teacherId: slotForm.teacherId }];
    }
    persist({ ...data, timetable: next });
    setEditingSlot(null);
  };

  const clearSlot = () => {
    const existing = slotFor(editingSlot.day, editingSlot.periodId);
    if (existing) persist({ ...data, timetable: timetable.filter((t) => t.id !== existing.id) });
    setEditingSlot(null);
  };

  return (
    <Card
      title="Timetable"
      eyebrow="Admin · Weekly schedule"
      right={
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {hasFeature("timetableGenerator")
            ? <button className="sm-btn" onClick={() => setShowGenerator(true)}><Wand2 size={14} /> Auto-generate</button>
            : <LockedButton feature="timetableGenerator" className="sm-btn-ghost">Auto-generate</LockedButton>}
          <select value={classId} onChange={(e) => setClassId(e.target.value)}>
            {sortedClasses.map((c) => <option key={c.id} value={c.id}>Year {c.year} — {c.name}</option>)}
          </select>
        </div>
      }
    >
      {sortedClasses.length === 0 ? (
        <EmptyState text="No classes exist yet — add one under Classes first." />
      ) : (
        <div className="sm-tt-scroll">
          <table className="sm-tt-table">
            <thead>
              <tr>
                <th className="sm-tt-corner">Period</th>
                {DAYS.map((d) => <th key={d}>{d}</th>)}
              </tr>
            </thead>
            <tbody>
              {PERIODS.map((p) => (
                p.isBreak ? (
                  <tr key={p.id} className="sm-tt-break-row">
                    <td colSpan={DAYS.length + 1}><Clock size={12} /> {p.label} · {p.time}</td>
                  </tr>
                ) : (
                  <tr key={p.id}>
                    <td className="sm-tt-period-cell">
                      <div>{p.label}</div>
                      <div className="sm-subtle">{p.time}</div>
                    </td>
                    {DAYS.map((d) => {
                      const slot = slotFor(d, p.id);
                      const teacher = data.users.find((u) => u.id === slot?.teacherId);
                      return (
                        <td key={d} className="sm-tt-cell" onClick={() => openSlot(d, p.id)}>
                          {slot ? (
                            <div className="sm-tt-slot">
                              <strong>{slot.subject}</strong>
                              {teacher && <span className="sm-subtle">{teacher.name}</span>}
                            </div>
                          ) : (
                            <span className="sm-tt-add"><Plus size={12} /></span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                )
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editingSlot && (
        <div className="sm-modal-overlay" onClick={() => setEditingSlot(null)}>
          <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 380 }}>
            <div className="sm-modal-head">
              <h3>{editingSlot.day} · {PERIODS.find((p) => p.id === editingSlot.periodId)?.label}</h3>
              <button className="sm-icon-btn" onClick={() => setEditingSlot(null)}><X size={16} /></button>
            </div>
            <div className="sm-form-col">
              <label className="sm-field">
                <span>Subject</span>
                <input value={slotForm.subject} onChange={(e) => setSlotForm({ ...slotForm, subject: e.target.value })} placeholder="e.g. Mathematics" />
              </label>
              <label className="sm-field">
                <span>Teacher</span>
                <select value={slotForm.teacherId} onChange={(e) => setSlotForm({ ...slotForm, teacherId: e.target.value })}>
                  <option value="">Unassigned</option>
                  {data.users.filter((u) => u.role === "teacher").map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </label>
            </div>
            {manualClash && (
              <div className="sm-auth-error" style={{ marginTop: 10 }}>
                <AlertCircle size={14} /> Clash: this teacher already teaches {manualClash.subject} in {clashClass ? `Year ${clashClass.year} — ${clashClass.name}` : "another class"} at this time.
              </div>
            )}
            <div className="sm-modal-actions">
              <button className="sm-btn-ghost" type="button" onClick={clearSlot}><Trash2 size={14} /> Clear</button>
              <button className="sm-btn" type="button" onClick={saveSlot} disabled={!!manualClash} title={manualClash ? "Resolve the clash first" : undefined}><Check size={15} /> Save</button>
            </div>
          </div>
        </div>
      )}

      {showGenerator && hasFeature("timetableGenerator") && <TimetableGenerator data={data} persist={persist} onClose={() => setShowGenerator(false)} />}
    </Card>
  );
}
