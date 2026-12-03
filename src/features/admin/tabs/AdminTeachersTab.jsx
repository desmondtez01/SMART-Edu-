import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useDeleteGuard } from "../../../components/DeleteGuard";
import { Card } from "../../../components/ui/Card";
import { EmptyState } from "../../../components/ui/EmptyState";
import { validateTempPassword, validateUsername } from "../../../domain/accounts";
import { BLANK_TEACHER_FORM } from "../../../domain/forms";
import { yearsRangeLabel } from "../../../domain/students";
import { TeacherModal } from "../TeacherModal";
import { hashPassword } from "../../../lib/crypto";
import { uid } from "../../../lib/ids";
import { useTenant } from "../../../tenancy/TenantContext";

export function AdminTeachersTab({ data, persist }) {
  const { requestDelete } = useDeleteGuard();
  const { checkSeat } = useTenant();

  const [showTeacherModal, setShowTeacherModal] = useState(false);

  const [teacherForm, setTeacherForm] = useState(BLANK_TEACHER_FORM);

  const [teacherError, setTeacherError] = useState("");

  const [teacherSuccess, setTeacherSuccess] = useState(null);

  // { name, username, tempPassword }
  const [savingTeacher, setSavingTeacher] = useState(false);

  const [editingTeacherId, setEditingTeacherId] = useState(null);

  const openAddTeacher = () => {
    setEditingTeacherId(null);
    setTeacherForm(BLANK_TEACHER_FORM);
    setTeacherError("");
    setTeacherSuccess(null);
    setShowTeacherModal(true);
  };

  const openEditTeacher = (u) => {
    setEditingTeacherId(u.id);
    setTeacherForm({
      firstName: u.firstName || (u.name || "").split(" ")[0] || "",
      lastName: u.lastName || (u.name || "").split(" ").slice(1).join(" ") || "",
      email: u.email || "",
      phone: u.phone || "",
      subjects: u.subjects ? [...u.subjects] : [],
      years: u.years ? [...u.years] : [],
      username: u.username || "",
      tempPassword: "",
    });
    setTeacherError("");
    setTeacherSuccess(null);
    setShowTeacherModal(true);
  };

  const saveTeacher = async () => {
    setTeacherError("");
    if (!editingTeacherId) {
      const seat = checkSeat("teacher");
      if (!seat.ok) { setTeacherError(seat.message); return; }
    }
    const f = teacherForm;
    if (!f.firstName.trim() || !f.lastName.trim()) {
      setTeacherError("First and last name are required.");
      return;
    }
    if (!f.email.trim()) {
      setTeacherError("An email is required so the school can contact them.");
      return;
    }
    if (f.subjects.length === 0) {
      setTeacherError("Select at least one subject this teacher teaches.");
      return;
    }
    if (f.years.length === 0) {
      setTeacherError("Select at least one year level this teacher teaches.");
      return;
    }
    const userErr = validateUsername(f.username, data.users, editingTeacherId || undefined);
    if (userErr) { setTeacherError(userErr); return; }
    if (!editingTeacherId) {
      const pwErr = validateTempPassword(f.tempPassword);
      if (pwErr) { setTeacherError(pwErr); return; }
    }
    const email = f.email.trim().toLowerCase();
    const username = f.username.trim().toLowerCase();
    const name = `${f.firstName.trim()} ${f.lastName.trim()}`;
    const subjects = [...f.subjects];
    const years = [...f.years].sort((a, b) => a - b);
    const title = subjects.join(", ");

    if (editingTeacherId) {
      setSavingTeacher(true);
      await persist({
        ...data,
        users: data.users.map((u) =>
          u.id === editingTeacherId
            ? { ...u, name, firstName: f.firstName.trim(), lastName: f.lastName.trim(), email, phone: f.phone.trim(), subjects, years, title, username }
            : u
        ),
      });
      setSavingTeacher(false);
      setShowTeacherModal(false);
      return;
    }

    const tempPassword = f.tempPassword;
    const passwordHash = await hashPassword(tempPassword);
    const teacher = {
      id: uid("u"),
      name,
      firstName: f.firstName.trim(),
      lastName: f.lastName.trim(),
      role: "teacher",
      title,
      email,
      phone: f.phone.trim(),
      subjects,
      years,
      username,
      passwordHash,
      // Forces the password change screen on their very first sign-in.
      mustChangePassword: true,
    };
    setSavingTeacher(true);
    await persist({ ...data, users: [...data.users, teacher] });
    setSavingTeacher(false);
    setTeacherSuccess({ name, username, tempPassword });
  };

  const removeTeacher = (id) => {
    persist({
      ...data,
      users: data.users.filter((u) => u.id !== id),
      classes: data.classes.map((c) => (c.homeroomTeacherId === id ? { ...c, homeroomTeacherId: "" } : c)),
      timetable: (data.timetable || []).map((t) => (t.teacherId === id ? { ...t, teacherId: "" } : t)),
      subjectPlan: (data.subjectPlan || []).map((s) => ({ ...s, teacherIds: s.teacherIds.filter((tid) => tid !== id) })),
    });
  };

  const teachers = data.users
    .filter((u) => u.role === "teacher")
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Card
      title="Teachers"
      eyebrow="Admin · Staff directory"
      right={<button className="sm-btn" onClick={openAddTeacher}><Plus size={15} /> Add teacher</button>}
    >
      <table className="sm-table">
        <thead><tr><th>Name</th><th>Subjects</th><th>Years</th><th>Contact</th><th></th></tr></thead>
        <tbody>
          {teachers.map((u) => (
            <tr key={u.id}>
              <td style={{ fontWeight: 500 }}>{u.name}</td>
              <td>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                  {(u.subjects && u.subjects.length ? u.subjects : [u.title].filter(Boolean)).map((s) => (
                    <span key={s} className="sm-tag">{s}</span>
                  ))}
                  {(!u.subjects || u.subjects.length === 0) && !u.title && <span className="sm-subtle">—</span>}
                </div>
              </td>
              <td className="sm-mono" style={{ fontSize: 12 }}>
                {u.years && u.years.length ? yearsRangeLabel(u.years) : <span className="sm-subtle">—</span>}
              </td>
              <td style={{ fontSize: 12.5 }}>
                {u.email && <div>{u.email}</div>}
                {u.phone && <div className="sm-subtle">{u.phone}</div>}
                {!u.email && !u.phone && <span className="sm-subtle">—</span>}
              </td>
              <td className="sm-row-actions">
                <button className="sm-icon-btn" onClick={() => openEditTeacher(u)} title="Edit"><Pencil size={15} /></button>
                <button className="sm-icon-btn" onClick={() => requestDelete({ label: `teacher "${u.name}"`, onConfirm: () => removeTeacher(u.id) })} title="Remove"><Trash2 size={15} /></button>
              </td>
            </tr>
          ))}
          {teachers.length === 0 && <tr><td colSpan={5}><EmptyState text='No teachers yet. Click "Add teacher" to create one.' /></td></tr>}
        </tbody>
      </table>

      {showTeacherModal && (
        <TeacherModal
          form={teacherForm}
          setForm={setTeacherForm}
          isEdit={!!editingTeacherId}
          error={teacherError}
          success={teacherSuccess}
          saving={savingTeacher}
          users={data.users}
          onSave={saveTeacher}
          onClose={() => setShowTeacherModal(false)}
        />
      )}
    </Card>
  );
}
