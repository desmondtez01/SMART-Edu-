import { useState } from "react";
import { AlertCircle, DollarSign, Pencil, Plus, Trash2, Users, X } from "lucide-react";
import { useDeleteGuard } from "../../components/DeleteGuard";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { ACTIVITY_CATEGORIES, ALL_ACTIVITY_TERMS, ALL_ACTIVITY_YEARS, activityDates, activitySpots, applyActivityStatus, chooseSingleInCategory, datesLabel, feeLabel, teacherEcaAssignment, termsLabel, yearsLabel } from "../../domain/activities";
import { BLANK_ACTIVITY_FORM } from "../../domain/forms";
import { ActivityRosterModal } from "./ActivityRosterModal";
import { ActivityRosterPrint } from "./ActivityRosterPrint";
import { DatesPicker } from "./DatesPicker";
import { TeacherInChargePicker } from "./TeacherInChargePicker";
import { TermPicker } from "./TermPicker";
import { YearPicker } from "./YearPicker";
import { todayISO } from "../../lib/dates";
import { uid } from "../../lib/ids";

export function AdminActivities({ data, persist }) {
  const { requestDelete } = useDeleteGuard();
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(BLANK_ACTIVITY_FORM);
  const [error, setError] = useState("");
  const [managingTarget, setManagingTarget] = useState(null); // { activityId, category }
  const [printTarget, setPrintTarget] = useState(null); // { activity, category, roster }

  const activities = data.activities || [];
  const enrollments = data.activityEnrollments || [];

  const openAdd = (category) => {
    setEditingId(null);
    setForm({ ...BLANK_ACTIVITY_FORM, category, capacity: ACTIVITY_CATEGORIES[category].defaultCapacity ? String(ACTIVITY_CATEGORIES[category].defaultCapacity) : "" });
    setError("");
    setShowModal(true);
  };

  const openEdit = (a) => {
    setEditingId(a.id);
    setForm({
      category: a.category || "eca",
      title: a.title,
      description: a.description || "",
      dates: activityDates(a).length ? [...activityDates(a)] : [todayISO()],
      fee: a.fee ? String(a.fee) : "",
      capacity: a.capacity != null ? String(a.capacity) : "",
      years: a.years && a.years.length ? [...a.years] : [...ALL_ACTIVITY_YEARS],
      terms: a.terms && a.terms.length ? [a.terms[0]] : ["Term 1"],
      teacherIds: a.teacherIds ? [...a.teacherIds] : [],
    });
    setError("");
    setShowModal(true);
  };

  const onCategoryChange = (category) => {
    const patch = { category };
    if (!editingId && !form.capacity && ACTIVITY_CATEGORIES[category].defaultCapacity) {
      patch.capacity = String(ACTIVITY_CATEGORIES[category].defaultCapacity);
    }
    if (category === "eca") patch.fee = "";
    setForm({ ...form, ...patch });
  };

  const saveActivity = () => {
    setError("");
    if (!form.title.trim()) { setError("Give the activity a title."); return; }
    if (form.years.length === 0) { setError("Select at least one year level (or All years)."); return; }
    if (form.terms.length === 0) { setError("Select a term."); return; }
    if (form.dates.length === 0) { setError("Add at least one date."); return; }
    if (form.category === "eca") {
      if (form.teacherIds.length > 3) { setError("Choose up to 3 teachers in charge."); return; }
      for (const tid of form.teacherIds) {
        const conflict = teacherEcaAssignment(activities, tid, editingId);
        if (conflict) {
          const tname = data.users.find((u) => u.id === tid)?.name || "That teacher";
          setError(`${tname} is already in charge of "${conflict.title}" — a teacher can only run one club.`);
          return;
        }
      }
    }
    const fee = form.category === "eca" ? 0 : Number(form.fee) || 0;
    const capacity = form.capacity ? Number(form.capacity) : null;
    const common = {
      category: form.category,
      title: form.title.trim(),
      description: form.description.trim(),
      dates: [...form.dates].sort(),
      fee,
      capacity,
      years: [...form.years].sort((a, b) => a - b),
      terms: [form.terms[0]],
      teacherIds: form.category === "eca" ? [...form.teacherIds] : [],
    };
    if (editingId) {
      persist({ ...data, activities: activities.map((a) => (a.id === editingId ? { ...a, ...common } : a)) });
    } else {
      persist({ ...data, activities: [{ id: uid("act"), ...common, createdDate: todayISO() }, ...activities] });
    }

    setShowModal(false);
  };

  const removeActivity = (id) => {
    persist({
      ...data,
      activities: activities.filter((a) => a.id !== id),
      activityEnrollments: enrollments.filter((e) => e.activityId !== id),
    });
  };

  const setStatus = (category, activityId, studentId, status) => {
    if (status === "joining" && category === "eca") {
      persist(chooseSingleInCategory(data, category, studentId, activityId, false));
    } else {
      persist(applyActivityStatus(data, activityId, studentId, status, false));
    }
  };

  const unlock = (enrollmentId) => {
    persist({
      ...data,
      activityEnrollments: enrollments.map((e) => (e.id === enrollmentId ? { ...e, confirmed: false } : e)),
    });
  };

  const renderSection = (category, blurb) => {
    const meta = ACTIVITY_CATEGORIES[category];
    const items = activities.filter((a) => a.category === category).sort((a, b) => (b.createdDate || "").localeCompare(a.createdDate || ""));
    const showFee = category !== "eca";
    const showTeacher = category === "eca";
    const colCount = 5 + (showFee ? 1 : 0) + (showTeacher ? 1 : 0);
    return (
      <Card
        title={meta.label}
        eyebrow="Admin · Activities"
        right={<button className="sm-btn" onClick={() => openAdd(category)}><Plus size={15} /> New {category === "trip" ? "trip" : "club"}</button>}
      >
        {blurb && <p className="sm-subtle" style={{ marginTop: -4, marginBottom: 12 }}>{blurb}</p>}
        <table className="sm-table">
          <thead><tr><th>{category === "trip" ? "Trip" : "Club"}</th><th>Eligibility</th><th>Date(s)</th>{showFee && <th>Fee</th>}{showTeacher && <th>Teacher in charge</th>}<th>Joining</th><th></th></tr></thead>
          <tbody>
            {items.map((a) => {
              const { enrolledCount } = activitySpots(a, enrollments, null);
              const inChargeNames = (a.teacherIds || []).map((tid) => data.users.find((u) => u.id === tid)?.name).filter(Boolean);
              return (
                <tr key={a.id}>
                  <td className="sm-clickable-cell" onClick={() => setManagingTarget({ activityId: a.id, category })}>
                    <div style={{ fontWeight: 500 }}>{a.title}</div>
                    {a.description && <div className="sm-subtle" style={{ marginTop: 2 }}>{a.description}</div>}
                  </td>
                  <td className="sm-mono" style={{ fontSize: 12 }}>
                    {yearsLabel(a)}<br /><span className="sm-subtle">{termsLabel(a)}</span>
                  </td>
                  <td className="sm-mono" style={{ fontSize: 12 }}>{datesLabel(a)}</td>
                  {showFee && <td className="sm-mono">{feeLabel(a)}</td>}
                  {showTeacher && (
                    <td style={{ fontSize: 12.5 }}>
                      {inChargeNames.length > 0 ? inChargeNames.join(", ") : <span className="sm-subtle">Unassigned</span>}
                    </td>
                  )}
                  <td className="sm-mono">
                    {enrolledCount}{a.capacity ? ` / ${a.capacity}` : ""}
                    {a.capacity && enrolledCount >= a.capacity && <span className="sm-space-full"> · Full</span>}
                  </td>
                  <td className="sm-row-actions">
                    <button className="sm-icon-btn" onClick={() => setManagingTarget({ activityId: a.id, category })} title="View student list">
                      <Users size={15} />
                    </button>
                    <button className="sm-icon-btn" onClick={() => openEdit(a)} title="Edit"><Pencil size={15} /></button>
                    <button className="sm-icon-btn" onClick={() => requestDelete({ label: `activity "${a.title}"`, detail: enrolledCount > 0 ? `${enrolledCount} student${enrolledCount === 1 ? "" : "s"} already signed up` : "", onConfirm: () => removeActivity(a.id) })} title="Delete"><Trash2 size={15} /></button>
                  </td>
                </tr>
              );
            })}
            {items.length === 0 && <tr><td colSpan={colCount}><EmptyState text={`No ${category === "trip" ? "trips" : "clubs"} yet. Click "New ${category === "trip" ? "trip" : "club"}" to add one.`} /></td></tr>}
          </tbody>
        </table>
      </Card>
    );
  };

  return (
    <>
      {renderSection("eca", "Every student must be enrolled in exactly one compulsory club. Capacity is enforced — full clubs can't be selected from the parent portal.")}
      {renderSection("asa", "Optional after-school activities. Parents opt in and may pick more than one club, subject to capacity.")}
      {renderSection("trip", "One-off school trips, added as needed — typically once a year.")}

      {showModal && (
        <div className="sm-modal-overlay" onClick={() => setShowModal(false)}>
          <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <div className="sm-modal-head">
              <h3>{editingId ? "Edit activity" : "New activity"}</h3>
              <button className="sm-icon-btn" onClick={() => setShowModal(false)}><X size={16} /></button>
            </div>
            <div className="sm-modal-grid" style={{ gridTemplateColumns: "1fr" }}>
              <label className="sm-field">
                <span>Category</span>
                <select value={form.category} onChange={(e) => onCategoryChange(e.target.value)}>
                  <option value="eca">Compulsory Club (ECA)</option>
                  <option value="asa">After-School Activity (ASA)</option>
                  <option value="trip">School Trip</option>
                </select>
              </label>
              <label className="sm-field">
                <span>Title</span>
                <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={form.category === "trip" ? "e.g. School Trip — Science Museum" : "e.g. Badminton"} />
              </label>
              <label className="sm-field">
                <span>Description <span className="sm-subtle">(optional)</span></span>
                <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What is it, and what's included?" />
              </label>
            </div>
            <div className="sm-modal-grid" style={{ gridTemplateColumns: "1fr" }}>
              <DatesPicker dates={form.dates} onChange={(dates) => setForm({ ...form, dates })} />
            </div>
            <div className="sm-modal-grid">
              {form.category !== "eca" && (
                <label className="sm-field">
                  <span>Fee <span className="sm-subtle">(per term, 0 = free)</span></span>
                  <div className="sm-input-icon"><DollarSign size={15} /><input type="number" min="0" step="0.01" value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value })} placeholder="0.00" /></div>
                </label>
              )}
              <label className="sm-field">
                <span>Capacity <span className="sm-subtle">(optional)</span></span>
                <input type="number" min="0" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} placeholder="No limit" />
              </label>
            </div>
            {form.category === "eca" && <p className="sm-subtle" style={{ marginTop: -8, marginBottom: 10 }}>Compulsory clubs are free — no fee is charged.</p>}

            <YearPicker
              label="Eligible year levels"
              options={ALL_ACTIVITY_YEARS}
              selected={form.years}
              onChange={(years) => setForm({ ...form, years })}
              allLabel="All years"
            />
            <TermPicker
              label="Term"
              hint="(fee above is charged for this one term — only one term can be selected)"
              options={ALL_ACTIVITY_TERMS}
              value={form.terms[0]}
              onChange={(term) => setForm({ ...form, terms: [term] })}
            />

            {form.category === "eca" && (
              <TeacherInChargePicker
                teachers={data.users.filter((u) => u.role === "teacher")}
                activities={activities}
                excludeActivityId={editingId}
                selected={form.teacherIds}
                onChange={(teacherIds) => setForm({ ...form, teacherIds })}
              />
            )}

            {error && <div className="sm-auth-error"><AlertCircle size={14} /> {error}</div>}
            <div className="sm-modal-actions">
              <button className="sm-btn-ghost" type="button" onClick={() => setShowModal(false)}>Cancel</button>
              <button className="sm-btn" type="button" onClick={saveActivity}><Plus size={15} /> {editingId ? "Save changes" : "Create activity"}</button>
            </div>
          </div>
        </div>
      )}

      {managingTarget && (
        <ActivityRosterModal
          data={data}
          activity={activities.find((a) => a.id === managingTarget.activityId)}
          category={managingTarget.category}
          enrollments={enrollments}
          onSetStatus={setStatus}
          onUnlock={unlock}
          onPrint={(roster) => setPrintTarget({ activity: activities.find((a) => a.id === managingTarget.activityId), category: managingTarget.category, roster })}
          onClose={() => setManagingTarget(null)}
        />
      )}

      {printTarget && (
        <ActivityRosterPrint
          data={data}
          activity={printTarget.activity}
          category={printTarget.category}
          roster={printTarget.roster}
          onClose={() => setPrintTarget(null)}
        />
      )}
    </>
  );
}
