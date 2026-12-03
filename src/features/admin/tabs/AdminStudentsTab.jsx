import { useState } from "react";
import { Plus } from "lucide-react";
import { Card } from "../../../components/ui/Card";
import { EmptyState } from "../../../components/ui/EmptyState";
import { BLANK_STUDENT_FORM } from "../../../domain/forms";
import { AddStudentModal } from "../AddStudentModal";
import { AdminStudentDetail } from "../AdminStudentDetail";
import { ChangeRequestModal } from "../ChangeRequestModal";
import { todayISO } from "../../../lib/dates";
import { uid } from "../../../lib/ids";
import { useTenant } from "../../../tenancy/TenantContext";

export function AdminStudentsTab({ data, persist, user }) {
  const { checkSeat } = useTenant();
  const [showAddStudent, setShowAddStudent] = useState(false);

  const [studentForm, setStudentForm] = useState(BLANK_STUDENT_FORM);

  const [studentFormError, setStudentFormError] = useState("");

  const [studentSuccess, setStudentSuccess] = useState(null);

  // { studentName, guardianName, guardianUsername, className }
  const [savingStudent, setSavingStudent] = useState(false);

  const openAddStudent = () => {
    setStudentForm(BLANK_STUDENT_FORM);
    setStudentFormError("");
    setStudentSuccess(null);
    setShowAddStudent(true);
  };

  const createStudent = async () => {
    setStudentFormError("");
    const seat = checkSeat("student");
    if (!seat.ok) { setStudentFormError(seat.message); return; }
    const f = studentForm;
    if (!f.firstName.trim() || !f.lastName.trim()) {
      setStudentFormError("First and last name are required.");
      return;
    }
    if (!f.guardianId) {
      setStudentFormError("Choose a guardian. If they don't have an account yet, create one first from the Parents tab.");
      return;
    }
    if (f.classId) {
      const targetClass = data.classes.find((c) => c.id === f.classId);
      const enrolled = data.students.filter((s) => s.classIds.includes(f.classId)).length;
      if (targetClass && enrolled >= targetClass.capacity) {
        setStudentFormError(`${targetClass.name} is already at capacity (${targetClass.capacity}/${targetClass.capacity}). Choose another class or increase its capacity.`);
        return;
      }
    }
    // Guardians are registered on the Accounts tab, so here we only link.
    const guardian = data.users.find((u) => u.id === f.guardianId && u.role === "parent");
    if (!guardian) {
      setStudentFormError("That guardian account no longer exists. Pick another.");
      return;
    }

    const joinClass = data.classes.find((c) => c.id === f.classId);
    const student = {
      id: uid("s"),
      firstName: f.firstName.trim(),
      lastName: f.lastName.trim(),
      name: `${f.firstName.trim()} ${f.lastName.trim()}`,
      email: f.email.trim(),
      dob: f.dob,
      gender: f.gender,
      nationality: f.nationality.trim(),
      grade: joinClass ? joinClass.name : "",
      classIds: f.classId ? [f.classId] : [],
      enrollmentDate: f.enrollmentDate || todayISO(),
      // The year level they joined at — results are only ever shown from this
      // year onward, since they have no history before it.
      enrollmentYear: joinClass ? joinClass.year : null,
      parentIds: [guardian.id],
    };

    setSavingStudent(true);
    await persist({ ...data, students: [...data.students, student] });
    setSavingStudent(false);
    setStudentSuccess({
      studentName: student.name,
      guardianName: guardian.name,
      guardianUsername: guardian.username,
      className: joinClass ? joinClass.name : null,
    });
  };

  const [studentFilters, setStudentFilters] = useState({ classId: "", gender: "" });

  const removeStudent = (id) => {
    persist({ ...data, students: data.students.filter((s) => s.id !== id) });
  };

  /* Guardian and class changes go through the manager rather than being applied
     here — see CHANGE_TYPES for why. */
  const submitChangeRequest = ({ type, fromValue, toValue, reason }) => {
    const req = {
      id: uid("cr"),
      type,
      studentId: requestStudentId,
      fromValue,
      toValue,
      reason,
      requestedBy: user?.id || "u-admin1",
      requestedAt: new Date().toISOString(),
      status: "pending",
      decidedBy: null,
      decidedAt: null,
      decisionNote: "",
    };
    persist({ ...data, changeRequests: [req, ...(data.changeRequests || [])] });
    setRequestType(null);
  };

  const cancelChangeRequest = (id) => {
    persist({ ...data, changeRequests: (data.changeRequests || []).filter((r) => r.id !== id) });
  };

  // Clicking a student name opens their full record; the roster stays slim.
  const [viewStudentId, setViewStudentId] = useState(null);

  const [requestType, setRequestType] = useState(null);

  // "guardian" | "class"
  const [requestStudentId, setRequestStudentId] = useState(null);

  const parents = data.users.filter((u) => u.role === "parent");

  // Clicking a name opens the full record; the list itself stays scannable.
  if (viewStudentId) {
    const s = data.students.find((x) => x.id === viewStudentId);
    if (s) {
      return (
        <>
          <AdminStudentDetail
            data={data}
            student={s}
            parents={parents}
            onBack={() => setViewStudentId(null)}
            onRequestChange={(type) => { setRequestStudentId(s.id); setRequestType(type); }}
            onCancelRequest={cancelChangeRequest}
            onRemove={() => { removeStudent(s.id); setViewStudentId(null); }}
          />
          {requestType && requestStudentId === s.id && (
            <ChangeRequestModal
              data={data}
              student={s}
              type={requestType}
              onSubmit={submitChangeRequest}
              onClose={() => setRequestType(null)}
            />
          )}
        </>
      );
    }
  }

  const genderOptions = Array.from(new Set(data.students.map((s) => s.gender).filter(Boolean)));
  const filteredStudents = data.students.filter((s) => {
    if (studentFilters.classId && !s.classIds.includes(studentFilters.classId)) return false;
    if (studentFilters.gender && s.gender !== studentFilters.gender) return false;
    return true;
  });
  const filtersActive = studentFilters.classId || studentFilters.gender;
  return (
    <Card
      title="Students"
      eyebrow="Admin · Roster"
      right={<button className="sm-btn" onClick={openAddStudent}><Plus size={15} /> Add student</button>}
    >
      <div className="sm-filter-row">
        <label className="sm-filter-field">
          <span>Class</span>
          <select value={studentFilters.classId} onChange={(e) => setStudentFilters({ ...studentFilters, classId: e.target.value })}>
            <option value="">All classes</option>
            {[...data.classes].sort((a, b) => a.year - b.year || a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>Year {c.year} — {c.name}</option>)}
          </select>
        </label>
        <label className="sm-filter-field">
          <span>Gender</span>
          <select value={studentFilters.gender} onChange={(e) => setStudentFilters({ ...studentFilters, gender: e.target.value })}>
            <option value="">All genders</option>
            {genderOptions.map((g) => <option key={g} value={g} style={{ textTransform: "capitalize" }}>{g}</option>)}
          </select>
        </label>
        {filtersActive && (
          <button className="sm-btn-ghost" type="button" onClick={() => setStudentFilters({ classId: "", gender: "" })}>
            Clear filters
          </button>
        )}
        <span className="sm-subtle" style={{ marginLeft: "auto" }}>{filteredStudents.length} of {data.students.length} students</span>
      </div>
      <table className="sm-table">
        <thead><tr><th>Name</th><th>Gender</th><th>Class</th><th>Nationality</th></tr></thead>
        <tbody>
          {filteredStudents.map((s) => (
            <tr key={s.id} className="sm-clickable-row" onClick={() => setViewStudentId(s.id)}>
              <td>
                <button className="sm-name-link">{s.name}</button>
              </td>
              <td style={{ textTransform: "capitalize" }}>{s.gender || "—"}</td>
              <td>{s.classIds.map((cid) => data.classes.find((c) => c.id === cid)?.name).filter(Boolean).join(", ") || <span className="sm-subtle">Unassigned</span>}</td>
              <td>{s.nationality || <span className="sm-subtle">—</span>}</td>
            </tr>
          ))}
          {filteredStudents.length === 0 && (
            <tr><td colSpan={4}><EmptyState text={data.students.length === 0 ? "No students yet. Click \u201cAdd student\u201d above." : "No students match these filters."} /></td></tr>
          )}
        </tbody>
      </table>

      {showAddStudent && (
        <AddStudentModal
          form={studentForm}
          setForm={setStudentForm}
          classes={[...data.classes]
            .sort((a, b) => a.year - b.year || a.name.localeCompare(b.name))
            .map((c) => ({ ...c, enrolled: data.students.filter((s) => s.classIds.includes(c.id)).length }))}
          parents={parents}
          data={data}
          error={studentFormError}
          success={studentSuccess}
          saving={savingStudent}
          onSave={createStudent}
          onClose={() => setShowAddStudent(false)}
        />
      )}
    </Card>
  );
}
