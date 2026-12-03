import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useDeleteGuard } from "../../../components/DeleteGuard";
import { Card } from "../../../components/ui/Card";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ClassModal } from "../ClassModal";
import { uid } from "../../../lib/ids";

export function AdminClassesTab({ data, persist }) {
  const { requestDelete } = useDeleteGuard();

  const [newClass, setNewClass] = useState({ year: 7, name: "", capacity: 25, homeroomTeacherId: "" });

  const [showClassModal, setShowClassModal] = useState(false);

  const [editingClassId, setEditingClassId] = useState(null);

  // A teacher can be homeroom teacher of at most one class.
  const homeroomTeacherIds = new Set(data.classes.filter((c) => c.homeroomTeacherId).map((c) => c.homeroomTeacherId));

  const availableHomeroomTeachers = (currentClassId) =>
    data.users.filter((u) => u.role === "teacher" && (!homeroomTeacherIds.has(u.id) || data.classes.find((c) => c.id === currentClassId)?.homeroomTeacherId === u.id));

  const [classFormError, setClassFormError] = useState("");

  const openCreateClass = () => {
    setEditingClassId(null);
    setNewClass({ year: 7, name: "", capacity: 25, homeroomTeacherId: "" });
    setClassFormError("");
    setShowClassModal(true);
  };

  const openEditClass = (c) => {
    setEditingClassId(c.id);
    setNewClass({ year: c.year, name: c.name, capacity: c.capacity, homeroomTeacherId: c.homeroomTeacherId || "" });
    setClassFormError("");
    setShowClassModal(true);
  };

  const saveClass = () => {
    setClassFormError("");
    if (!newClass.name.trim()) {
      setClassFormError("Give the class a name.");
      return;
    }
    if (
      newClass.homeroomTeacherId &&
      homeroomTeacherIds.has(newClass.homeroomTeacherId) &&
      data.classes.find((c) => c.id === editingClassId)?.homeroomTeacherId !== newClass.homeroomTeacherId
    ) {
      setClassFormError("That teacher is already a homeroom teacher for another class.");
      return;
    }
    const capacity = Math.max(0, Number(newClass.capacity) || 0);
    if (editingClassId) {
      const enrolled = data.students.filter((s) => s.classIds.includes(editingClassId)).length;
      if (capacity < enrolled) {
        setClassFormError(`Capacity can't be less than the ${enrolled} student${enrolled === 1 ? "" : "s"} already enrolled.`);
        return;
      }
      persist({
        ...data,
        classes: data.classes.map((c) =>
          c.id === editingClassId
            ? { ...c, year: Number(newClass.year) || 7, name: newClass.name.trim(), capacity, homeroomTeacherId: newClass.homeroomTeacherId || "" }
            : c
        ),
      });
    } else {
      const c = {
        id: uid("c"),
        year: Number(newClass.year) || 7,
        name: newClass.name.trim(),
        homeroomTeacherId: newClass.homeroomTeacherId || "",
        capacity,
      };
      persist({ ...data, classes: [...data.classes, c] });
    }
    setShowClassModal(false);
  };

  const removeClass = (id) => {
    persist({
      ...data,
      classes: data.classes.filter((c) => c.id !== id),
      students: data.students.map((s) => ({ ...s, classIds: s.classIds.filter((cid) => cid !== id) })),
      attendance: data.attendance.filter((a) => a.classId !== id),
      grades: data.grades.filter((g) => g.classId !== id),
      announcements: data.announcements.filter((n) => n.audience !== id),
    });
  };

  const sortedClasses = [...data.classes].sort((a, b) => a.year - b.year || a.name.localeCompare(b.name));
  return (
    <Card
      title="Classes"
      eyebrow="Admin · Homeroom classes"
      right={<button className="sm-btn" onClick={openCreateClass}><Plus size={15} /> Add class</button>}
    >
      <table className="sm-table">
        <thead><tr><th>Year</th><th>Class</th><th>Homeroom teacher</th><th>Capacity</th><th></th></tr></thead>
        <tbody>
          {sortedClasses.map((c) => {
            const enrolled = data.students.filter((s) => s.classIds.includes(c.id)).length;
            const spaceLeft = c.capacity - enrolled;
            const teacherName = data.users.find((u) => u.id === c.homeroomTeacherId)?.name || "Unassigned";
            return (
              <tr key={c.id}>
                <td className="sm-mono">Year {c.year}</td>
                <td>{c.name}</td>
                <td>{teacherName}</td>
                <td>
                  <span className="sm-mono">{enrolled}/{c.capacity}</span>{" "}
                  <span className={`sm-subtle ${spaceLeft <= 0 ? "sm-space-full" : ""}`}>
                    ({spaceLeft > 0 ? `${spaceLeft} left` : "Full"})
                  </span>
                </td>
                <td className="sm-row-actions">
                  <button className="sm-icon-btn" onClick={() => openEditClass(c)} title="Edit"><Pencil size={15} /></button>
                  <button className="sm-icon-btn" onClick={() => requestDelete({ label: `class "${c.name}"`, detail: `Year ${c.year}`, onConfirm: () => removeClass(c.id) })} title="Remove"><Trash2 size={15} /></button>
                </td>
              </tr>
            );
          })}
          {sortedClasses.length === 0 && <tr><td colSpan={5}><EmptyState text="No classes yet." /></td></tr>}
        </tbody>
      </table>

      {showClassModal && (
        <ClassModal
          form={newClass}
          setForm={setNewClass}
          isEdit={!!editingClassId}
          teacherOptions={availableHomeroomTeachers(editingClassId)}
          error={classFormError}
          onSave={saveClass}
          onClose={() => setShowClassModal(false)}
        />
      )}
    </Card>
  );
}
