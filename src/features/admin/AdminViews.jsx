import { useEffect, useMemo, useState } from "react";
import { AlertCircle, BookOpen, CalendarDays, Check, ChevronRight, GraduationCap, KeyRound, Megaphone, Pencil, Plus, Search, Trash2, UserCircle2, Users } from "lucide-react";
import { useDeleteGuard } from "../../components/DeleteGuard";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { ASSESSMENT_TERMS, ASSESSMENT_TYPES } from "../../config/academics";
import { validateTempPassword, validateUsername } from "../../domain/accounts";
import { ANNOUNCEMENT_AUDIENCES, announcementVisibleTo, audienceLabel } from "../../domain/announcements";
import { computeCurrentTerm, syncFixedAssessments } from "../../domain/assessments";
import { BLANK_ASSESS_FORM, BLANK_PARENT_FORM, BLANK_STUDENT_FORM, BLANK_TEACHER_FORM } from "../../domain/forms";
import { yearsRangeLabel } from "../../domain/students";
import { AddStudentModal } from "./AddStudentModal";
import { AdminStudentDetail } from "./AdminStudentDetail";
import { AttendanceChart } from "./AttendanceChart";
import { ChangeRequestModal } from "./ChangeRequestModal";
import { ClassModal } from "./ClassModal";
import { ParentModal } from "./ParentModal";
import { PendingRequestNote } from "./PendingRequestNote";
import { TeacherModal } from "./TeacherModal";
import { AdminGradesView } from "../grades/AdminGradesView";
import { AdminScoreModal } from "../grades/AdminScoreModal";
import { AssessmentModal } from "../grades/AssessmentModal";
import { TermDatesModal } from "../grades/TermDatesModal";
import { hashPassword } from "../../lib/crypto";
import { fmtDate, todayISO } from "../../lib/dates";
import { uid } from "../../lib/ids";

export function AdminViews({ tab, data, persist, setTab, user }) {
  const { requestDelete } = useDeleteGuard();

  // Every subject each teacher is assigned to gets its 3 fixed assessment
  // slots (2 CA + 1 exam) per term automatically — no manual creation needed.
  // Re-runs only when teacher subject/year assignments actually change.
  const teacherAssignmentSignature = useMemo(
    () => JSON.stringify(
      (data.users || [])
        .filter((u) => u.role === "teacher")
        .map((u) => ({ id: u.id, subjects: u.subjects || [], years: u.years || [] }))
    ),
    [data.users]
  );
  useEffect(() => {
    const next = syncFixedAssessments(data);
    if (next !== (data.assessments || [])) {
      persist({ ...data, assessments: next });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teacherAssignmentSignature, data.academicYear]);

  const [newClass, setNewClass] = useState({ year: 7, name: "", capacity: 25, homeroomTeacherId: "" });
  const [newAnn, setNewAnn] = useState({ title: "", body: "", audience: "all" });
  const [annError, setAnnError] = useState("");
  // Announcements are attributed to whoever posted them.
  const adminId = user?.id || "u-admin1";
  const [newAccount, setNewAccount] = useState(BLANK_PARENT_FORM);
  const [parentSuccess, setParentSuccess] = useState(null); // { name, username, tempPassword }
  const [savingParent, setSavingParent] = useState(false);
  const [accountMsg, setAccountMsg] = useState("");
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [studentForm, setStudentForm] = useState(BLANK_STUDENT_FORM);
  const [studentFormError, setStudentFormError] = useState("");
  const [studentSuccess, setStudentSuccess] = useState(null); // { studentName, guardianName, guardianUsername, className }
  const [savingStudent, setSavingStudent] = useState(false);
  const [showClassModal, setShowClassModal] = useState(false);
  const [editingClassId, setEditingClassId] = useState(null);
  const [showTeacherModal, setShowTeacherModal] = useState(false);
  const [teacherForm, setTeacherForm] = useState(BLANK_TEACHER_FORM);
  const [teacherError, setTeacherError] = useState("");
  const [teacherSuccess, setTeacherSuccess] = useState(null); // { name, username, tempPassword }
  const [savingTeacher, setSavingTeacher] = useState(false);
  const [editingTeacherId, setEditingTeacherId] = useState(null);
  const [showAssessModal, setShowAssessModal] = useState(false);
  const [assessForm, setAssessForm] = useState(BLANK_ASSESS_FORM);
  const [assessError, setAssessError] = useState("");
  const [editingAssessId, setEditingAssessId] = useState(null);
  const [scoringAssessmentId, setScoringAssessmentId] = useState(null);
  const [assessSubjectFilter, setAssessSubjectFilter] = useState("all");
  const [assessYearFilter, setAssessYearFilter] = useState("all");
  const [assessYearFilterAcademic, setAssessYearFilterAcademic] = useState(data.academicYear || "2025/2026");
  const computedCurrentTerm = computeCurrentTerm(data.termDates, todayISO());
  const [assessTermFilter, setAssessTermFilter] = useState(computedCurrentTerm || "all");
  const [showTermDatesModal, setShowTermDatesModal] = useState(false);
  const saveTermDatesDirect = (academicYear, termDates) => persist({ ...data, academicYear, termDates });
  const pendingYearRequest = (data.changeRequests || []).find((r) => r.type === "academicYear" && r.status === "pending");

  const openAddAssessment = () => {
    setEditingAssessId(null);
    setAssessForm(BLANK_ASSESS_FORM);
    setAssessError("");
    setShowAssessModal(true);
  };

  const openEditAssessment = (a) => {
    setEditingAssessId(a.id);
    setAssessForm({ title: a.title, type: a.type, term: a.term, max: String(a.max), subject: a.subject || "", years: a.years ? [...a.years] : [] });
    setAssessError("");
    setShowAssessModal(true);
  };

  const saveAssessment = () => {
    setAssessError("");
    if (!assessForm.title.trim()) { setAssessError("Give the assessment a title."); return; }
    if (!assessForm.subject) { setAssessError("Select the subject this assessment is for."); return; }
    if (assessForm.years.length === 0) { setAssessError("Select at least one year level."); return; }
    const max = Number(assessForm.max);
    if (!max || max <= 0) { setAssessError("Enter a valid maximum score (e.g. 100)."); return; }
    const common = {
      title: assessForm.title.trim(),
      type: assessForm.type,
      term: assessForm.term,
      max,
      subject: assessForm.subject,
      years: [...assessForm.years].sort((a, b) => a - b),
    };
    const assessments = data.assessments || [];
    if (editingAssessId) {
      persist({
        ...data,
        assessments: assessments.map((a) => {
          if (a.id !== editingAssessId) return a;
          if (a.fixedSlot) return { ...a, title: common.title, max: common.max };
          return { ...a, ...common };
        }),
      });
    } else {
      persist({ ...data, assessments: [{ id: uid("as"), ...common, createdDate: todayISO() }, ...assessments] });
    }
    setShowAssessModal(false);
  };

  const removeAssessment = (id) => {
    persist({
      ...data,
      assessments: (data.assessments || []).filter((a) => a.id !== id),
      grades: data.grades.filter((g) => g.assessmentId !== id),
    });
  };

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

  const openCreateAccount = () => {
    setNewAccount(BLANK_PARENT_FORM);
    setAccountMsg("");
    setParentSuccess(null);
    setShowAccountModal(true);
  };

  /* Parents are the only accounts created here — teacher logins are made on
     the Teachers tab, and the login itself is generated rather than invented
     by the admin, matching how teachers are onboarded. */
  const addAccount = async () => {
    setAccountMsg("");
    const f = newAccount;
    if (!f.firstName.trim() || !f.lastName.trim()) {
      setAccountMsg("First and last name are required.");
      return;
    }
    if (!f.email.trim()) {
      setAccountMsg("An email is required so the school can contact them.");
      return;
    }
    const email = f.email.trim().toLowerCase();
    const username = f.username.trim().toLowerCase();
    const userErr = validateUsername(f.username, data.users);
    if (userErr) { setAccountMsg(userErr); return; }
    const pwErr = validateTempPassword(f.tempPassword);
    if (pwErr) { setAccountMsg(pwErr); return; }
    const name = `${f.firstName.trim()} ${f.lastName.trim()}`;
    const tempPassword = f.tempPassword;
    const passwordHash = await hashPassword(tempPassword);
    const parent = {
      id: uid("u"),
      name,
      firstName: f.firstName.trim(),
      lastName: f.lastName.trim(),
      role: "parent",
      title: f.relationship || "Parent",
      relationship: f.relationship,
      nationality: f.nationality,
      email,
      phone: f.phone.trim(),
      username,
      passwordHash,
      // Forces the password change screen on their very first sign-in.
      mustChangePassword: true,
    };
    setSavingParent(true);
    await persist({ ...data, users: [...data.users, parent] });
    setSavingParent(false);
    setParentSuccess({ name, username, tempPassword });
  };

  const removeAccount = (id) => {
    persist({
      ...data,
      users: data.users.filter((u) => u.id !== id),
      classes: data.classes.map((c) => (c.homeroomTeacherId === id ? { ...c, homeroomTeacherId: "" } : c)),
      students: data.students.map((s) => ({ ...s, parentIds: s.parentIds.filter((pid) => pid !== id) })),
    });
  };

  const openAddStudent = () => {
    setStudentForm(BLANK_STUDENT_FORM);
    setStudentFormError("");
    setStudentSuccess(null);
    setShowAddStudent(true);
  };

  const createStudent = async () => {
    setStudentFormError("");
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

  const submitAcademicYearRequest = (yearLabel, termDates, reason) => {
    const req = {
      id: uid("cr"),
      type: "academicYear",
      studentId: null,
      fromValue: data.academicYear || "2025/2026",
      toValue: { academicYear: yearLabel, termDates },
      reason,
      requestedBy: user?.id || "u-admin1",
      requestedAt: new Date().toISOString(),
      status: "pending",
      decidedBy: null,
      decidedAt: null,
      decisionNote: "",
    };
    persist({ ...data, changeRequests: [req, ...(data.changeRequests || [])] });
  };



  // Clicking a student name opens their full record; the roster stays slim.
  const [viewStudentId, setViewStudentId] = useState(null);
  const [requestType, setRequestType] = useState(null); // "guardian" | "class"
  const [requestStudentId, setRequestStudentId] = useState(null);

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

  const postAnnouncement = () => {
    setAnnError("");
    if (!newAnn.title.trim()) { setAnnError("Give the announcement a title."); return; }
    const n = {
      id: uid("n"),
      authorId: adminId,
      audience: newAnn.audience,
      title: newAnn.title.trim(),
      body: newAnn.body.trim(),
      date: todayISO(),
    };
    persist({ ...data, announcements: [n, ...data.announcements] });
    setNewAnn({ title: "", body: "", audience: "all" });
  };

  const removeAnnouncement = (id) => {
    persist({ ...data, announcements: data.announcements.filter((n) => n.id !== id) });
  };

  if (tab === "overview") {
    const teacherCount = data.users.filter((u) => u.role === "teacher").length;
    const parentCount = data.users.filter((u) => u.role === "parent").length;

    // Newest students by enrolment date (falls back to nothing if unset).
    const newStudents = [...data.students]
      .filter((s) => s.enrollmentDate)
      .sort((a, b) => (b.enrollmentDate || "").localeCompare(a.enrollmentDate || ""))
      .slice(0, 5);

    // Latest announcements
    const latestAnns = [...(data.announcements || [])]
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
      .slice(0, 4);

    // Attendance rate over the last 14 recorded days.
    const att = data.attendance || [];
    const byDate = {};
    att.forEach((r) => {
      const d = (byDate[r.date] = byDate[r.date] || { present: 0, total: 0 });
      d.total++;
      if (r.status === "present" || r.status === "late") d.present++;
    });
    const series = Object.entries(byDate)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-14)
      .map(([date, v]) => ({ date, pct: v.total ? Math.round((v.present / v.total) * 100) : 0, total: v.total }));

    const stats = [
      { id: "students", label: "Students", eyebrow: "Roster size", value: data.students.length, icon: Users },
      { id: "teachers", label: "Teachers", eyebrow: "Staff", value: teacherCount, icon: UserCircle2 },
      { id: "classes", label: "Classes", eyebrow: "Active", value: data.classes.length, icon: BookOpen },
      { id: "parents", label: "Parents", eyebrow: "Families", value: parentCount, icon: KeyRound },
    ];

    return (
      <>
        <div className="sm-grid">
          {stats.map((s) => {
            const Icon = s.icon;
            return (
              <button key={s.id} className="sm-card sm-stat-card" onClick={() => setTab(s.id)}>
                <div className="sm-stat-head">
                  <div>
                    <div className="sm-eyebrow">{s.eyebrow}</div>
                    <h3>{s.label}</h3>
                  </div>
                  <Icon size={18} strokeWidth={1.75} />
                </div>
                <div className="sm-big-stat">{s.value}</div>
                <span className="sm-stat-link">View {s.label.toLowerCase()} <ChevronRight size={13} /></span>
              </button>
            );
          })}
        </div>

        <Card title="Attendance rate" eyebrow={`Admin · Last ${series.length} recorded day${series.length === 1 ? "" : "s"}`}>
          {series.length < 2 ? (
            <EmptyState text="Not enough attendance recorded yet — the trend appears once teachers have taken the roll on at least two days." />
          ) : (
            <AttendanceChart series={series} />
          )}
        </Card>

        <div className="sm-grid-2">
          <Card
            title="Newest students"
            eyebrow="Admin · Recent enrolments"
            right={<button className="sm-link-btn" onClick={() => setTab("students")}>View all</button>}
          >
            <table className="sm-table">
              <thead><tr><th>Student</th><th>Class</th><th>Enrolled</th></tr></thead>
              <tbody>
                {newStudents.map((s) => {
                  const cls = data.classes.find((c) => s.classIds.includes(c.id));
                  return (
                    <tr key={s.id}>
                      <td style={{ fontWeight: 500 }}>{s.name}</td>
                      <td>{cls ? `Year ${cls.year} — ${cls.name}` : <span className="sm-subtle">Unassigned</span>}</td>
                      <td className="sm-mono" style={{ fontSize: 12 }}>{fmtDate(s.enrollmentDate)}</td>
                    </tr>
                  );
                })}
                {newStudents.length === 0 && <tr><td colSpan={3}><EmptyState text="No students enrolled yet." /></td></tr>}
              </tbody>
            </table>
          </Card>

          <Card
            title="Recent announcements"
            eyebrow="Admin · Notices"
            right={<button className="sm-link-btn" onClick={() => setTab("announcements")}>View all</button>}
          >
            {latestAnns.length === 0 ? (
              <EmptyState text="No announcements posted yet." />
            ) : (
              <ul className="sm-ann-mini">
                {latestAnns.map((n) => {
                  const author = data.users.find((u) => u.id === n.authorId);
                  const cls = data.classes.find((c) => c.id === n.audience);
                  return (
                    <li key={n.id}>
                      <div className="sm-ann-mini-head">
                        <strong>{n.title}</strong>
                        <span className="sm-tag">{audienceLabel(data, n.audience)}</span>
                      </div>
                      <div className="sm-subtle" style={{ fontSize: 12.5, margin: "3px 0" }}>{n.body}</div>
                      <div className="sm-subtle" style={{ fontSize: 11 }}>{author?.name || "Unknown"} · {fmtDate(n.date)}</div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      </>
    );
  }

  if (tab === "students") {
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

  if (tab === "classes") {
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

  if (tab === "teachers") {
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

  if (tab === "grades") {
    const allAssessments = data.assessments || [];
    const activeAcademicYear = data.academicYear || "2025/2026";
    const yearsInUse = [...new Set(allAssessments.map((a) => a.academicYear).filter(Boolean))];
    if (!yearsInUse.includes(activeAcademicYear)) yearsInUse.push(activeAcademicYear);
    yearsInUse.sort().reverse();
    const assessments = [...allAssessments]
      .filter((a) => (a.academicYear || activeAcademicYear) === assessYearFilterAcademic)
      .filter((a) => assessSubjectFilter === "all" || a.subject === assessSubjectFilter)
      .filter((a) => assessYearFilter === "all" || (a.years || []).includes(Number(assessYearFilter)))
      .filter((a) => assessTermFilter === "all" || a.term === assessTermFilter)
      .sort((a, b) => {
        const termDiff = ASSESSMENT_TERMS.indexOf(a.term) - ASSESSMENT_TERMS.indexOf(b.term);
        if (termDiff !== 0) return termDiff;
        return (a.subject || "").localeCompare(b.subject || "") || (a.fixedSlot || "").localeCompare(b.fixedSlot || "");
      });
    const subjectsInUse = [...new Set(allAssessments.map((a) => a.subject).filter(Boolean))].sort();
    const grades = data.grades || [];
    const filtersActive = assessSubjectFilter !== "all" || assessYearFilter !== "all" || assessTermFilter !== "all";
    const isNarrowedDown = assessSubjectFilter !== "all" || assessYearFilter !== "all";
    const termRangeLabel = (term) => {
      const r = data.termDates && data.termDates[term];
      if (!r || !r.start) return "no dates set";
      return `${fmtDate(r.start)} – ${fmtDate(r.end)}`;
    };
    return (
      <>
        <Card
          title="Assessments"
          eyebrow="Admin · Exams & continuous assessment"
          right={<button className="sm-btn" onClick={openAddAssessment}><Plus size={15} /> Add extra assessment</button>}
        >
          <p className="sm-subtle" style={{ marginTop: -4, marginBottom: 12 }}>
            Every subject a teacher is assigned to automatically gets 2 Continuous Assessments and 1 Term Exam each term — no need to create these yourself. Use "Add extra assessment" only for something beyond that fixed plan (e.g. a pop quiz). Teachers enter scores from their Grades tab, and you can enter or correct scores here too.
          </p>

          <div className="sm-current-term-bar">
            <CalendarDays size={15} style={{ color: "var(--navy)", flexShrink: 0 }} />
            <span><strong>{activeAcademicYear}</strong></span>
            <span className="sm-subtle">·</span>
            {computedCurrentTerm ? (
              <span>Currently in <strong>{computedCurrentTerm}</strong> <span className="sm-subtle">({termRangeLabel(computedCurrentTerm)})</span></span>
            ) : (
              <span className="sm-subtle">Between terms — no term is currently open based on the dates below.</span>
            )}
            <button className="sm-btn-ghost" style={{ marginLeft: "auto" }} onClick={() => setShowTermDatesModal(true)}>
              <Pencil size={13} /> Edit term dates / new academic year
            </button>
          </div>
          {pendingYearRequest && (
            <div style={{ marginBottom: 14 }}>
              <PendingRequestNote data={data} req={pendingYearRequest} onCancel={() => cancelChangeRequest(pendingYearRequest.id)} />
            </div>
          )}
          <p className="sm-subtle" style={{ marginTop: -6, marginBottom: 14 }}>
            Teachers can only enter scores for a term once its start date arrives — they won't see or be able to touch a future term early. This is driven entirely by the dates above, not a manual switch.
          </p>

          <div className="sm-filter-row">
            <label className="sm-filter-field">
              <span>Academic year</span>
              <select value={assessYearFilterAcademic} onChange={(e) => setAssessYearFilterAcademic(e.target.value)}>
                {yearsInUse.map((y) => <option key={y} value={y}>{y}{y === activeAcademicYear ? " (current)" : ""}</option>)}
              </select>
            </label>
            <label className="sm-filter-field">
              <span>Subject</span>
              <select value={assessSubjectFilter} onChange={(e) => setAssessSubjectFilter(e.target.value)}>
                <option value="all">All subjects</option>
                {subjectsInUse.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label className="sm-filter-field">
              <span>Year</span>
              <select value={assessYearFilter} onChange={(e) => setAssessYearFilter(e.target.value)}>
                <option value="all">All years</option>
                {[7, 8, 9, 10, 11].map((y) => <option key={y} value={y}>Year {y}</option>)}
              </select>
            </label>
            <label className="sm-filter-field">
              <span>Term</span>
              <select value={assessTermFilter} onChange={(e) => setAssessTermFilter(e.target.value)}>
                <option value="all">All terms</option>
                {ASSESSMENT_TERMS.map((t) => <option key={t} value={t}>{t}{t === computedCurrentTerm ? " (current)" : ""}</option>)}
              </select>
            </label>
            {filtersActive && (
              <button className="sm-btn-ghost" type="button" onClick={() => { setAssessSubjectFilter("all"); setAssessYearFilter("all"); setAssessTermFilter("all"); }}>
                Clear filters
              </button>
            )}
            {isNarrowedDown && <span className="sm-subtle" style={{ marginLeft: "auto" }}>{assessments.length} of {allAssessments.length} assessments</span>}
          </div>

          {!isNarrowedDown ? (
            <div className="sm-narrow-prompt">
              <Search size={18} style={{ color: "var(--ink-soft)" }} />
              <div>
                <strong>{allAssessments.length} assessment{allAssessments.length === 1 ? "" : "s"} on file</strong>
                <p className="sm-subtle" style={{ margin: "2px 0 0" }}>All of them are kept — nothing here is hidden or deleted. Pick a subject or year level above to see the list, so this page doesn't turn into one giant scroll before you reach Results below.</p>
              </div>
            </div>
          ) : (
          <table className="sm-table">
            <thead><tr><th>Assessment</th><th>Subject</th><th>Years</th><th>Type</th><th>Term</th><th>Max</th><th>Scores</th><th></th></tr></thead>
            <tbody>
              {assessments.map((a) => {
                const count = grades.filter((g) => g.assessmentId === a.id).length;
                return (
                  <tr key={a.id}>
                    <td style={{ fontWeight: 500 }}>
                      {a.title} {a.fixedSlot && <span className="sm-tag" style={{ marginLeft: 6 }}>Fixed</span>}
                    </td>
                    <td>{a.subject ? <span className="sm-tag">{a.subject}</span> : <span className="sm-subtle">—</span>}</td>
                    <td className="sm-mono" style={{ fontSize: 12 }}>{a.years && a.years.length ? yearsRangeLabel(a.years) : "—"}</td>
                    <td><span className={`sm-tag${a.type === "exam" ? " sm-tag-exam" : ""}`}>{ASSESSMENT_TYPES[a.type]?.short || a.type}</span></td>
                    <td className="sm-mono" style={{ fontSize: 12 }}>
                      {a.term}{a.term === computedCurrentTerm && <span className="sm-tag" style={{ marginLeft: 4 }}>Current</span>}
                    </td>
                    <td className="sm-mono">{a.max}</td>
                    <td className="sm-mono">{count}</td>
                    <td className="sm-row-actions">
                      <button className="sm-icon-btn" onClick={() => setScoringAssessmentId(a.id)} title="Enter / edit scores"><GraduationCap size={15} /></button>
                      <button className="sm-icon-btn" onClick={() => openEditAssessment(a)} title="Edit"><Pencil size={15} /></button>
                      {a.fixedSlot ? (
                        <span className="sm-icon-btn" style={{ opacity: 0.35, cursor: "default" }} title="Part of the fixed per-term plan — it'll just regenerate if removed">
                          <Trash2 size={15} />
                        </span>
                      ) : (
                        <button className="sm-icon-btn" onClick={() => requestDelete({ label: `assessment "${a.title}"`, detail: count > 0 ? `${count} score${count === 1 ? "" : "s"} recorded` : "", onConfirm: () => removeAssessment(a.id) })} title="Delete"><Trash2 size={15} /></button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {assessments.length === 0 && (
                <tr><td colSpan={8}><EmptyState text={allAssessments.length === 0 ? "No assessments yet — assign a teacher to a subject under Teachers, and their term assessments will appear here." : "No assessments match these filters."} /></td></tr>
              )}
            </tbody>
          </table>
          )}
        </Card>

        <Card title="Results" eyebrow="Admin · Search by student">
          <AdminGradesView data={data} />
        </Card>

        {scoringAssessmentId && (
          <AdminScoreModal
            data={data}
            persist={persist}
            assessment={assessments.find((a) => a.id === scoringAssessmentId)}
            onClose={() => setScoringAssessmentId(null)}
          />
        )}

        {showTermDatesModal && (
          <TermDatesModal
            academicYear={data.academicYear || "2025/2026"}
            termDates={data.termDates || {}}
            hasPendingRequest={!!pendingYearRequest}
            onSaveDirect={saveTermDatesDirect}
            onRequestNewYear={submitAcademicYearRequest}
            onClose={() => setShowTermDatesModal(false)}
          />
        )}

        {showAssessModal && (
          <AssessmentModal
            form={assessForm}
            setForm={setAssessForm}
            isEdit={!!editingAssessId}
            isFixed={!!editingAssessId && !!(data.assessments || []).find((a) => a.id === editingAssessId)?.fixedSlot}
            error={assessError}
            onSave={saveAssessment}
            onClose={() => setShowAssessModal(false)}
          />
        )}
      </>
    );
  }

  if (tab === "parents") {
    const parentAccounts = data.users.filter((u) => u.role === "parent");
    return (
      <Card
        title="Parents & guardians"
        eyebrow="Admin · Families"
        right={<button className="sm-btn" onClick={openCreateAccount}><Plus size={15} /> Add parent</button>}
      >
        <p className="sm-subtle" style={{ marginTop: -6, marginBottom: 12 }}>
          Register a guardian here with their contact details, then link them to a student from “Add student”.
          Teacher logins are created on the Teachers tab when you add a teacher.
        </p>
        <table className="sm-table">
          <thead><tr><th>Name</th><th>Relationship</th><th>Contact</th><th>Children</th><th>Username</th><th></th></tr></thead>
          <tbody>
            {parentAccounts.map((u) => {
              const kids = data.students.filter((s) => s.parentIds.includes(u.id));
              return (
                <tr key={u.id}>
                  <td>
                    {u.name}
                    {u.nationality && <div className="sm-subtle" style={{ fontSize: 11.5 }}>{u.nationality}</div>}
                  </td>
                  <td>{u.relationship || <span className="sm-subtle">—</span>}</td>
                  <td className="sm-subtle" style={{ fontSize: 12 }}>
                    {u.email || u.phone
                      ? <>{u.email}{u.email && u.phone ? <br /> : null}{u.phone}</>
                      : "—"}
                  </td>
                  <td>{kids.length ? kids.map((k) => k.name).join(", ") : <span className="sm-subtle">None linked</span>}</td>
                  <td className="sm-mono">{u.username}</td>
                  <td><button className="sm-icon-btn" onClick={() => requestDelete({ label: `parent account "${u.name}"`, detail: kids.length ? `linked to ${kids.map((k) => k.name).join(", ")}` : "", onConfirm: () => removeAccount(u.id) })} title="Remove"><Trash2 size={15} /></button></td>
                </tr>
              );
            })}
            {parentAccounts.length === 0 && <tr><td colSpan={6}><EmptyState text="No parent accounts yet. Click “Add parent” above." /></td></tr>}
          </tbody>
        </table>

        {showAccountModal && (
          <ParentModal
            form={newAccount}
            setForm={setNewAccount}
            users={data.users}
            error={accountMsg}
            success={parentSuccess}
            saving={savingParent}
            onSave={addAccount}
            onClose={() => setShowAccountModal(false)}
          />
        )}
      </Card>
    );
  }

  if (tab === "announcements") {
    const audienceMeta = ANNOUNCEMENT_AUDIENCES[newAnn.audience] || ANNOUNCEMENT_AUDIENCES.all;
    // Rough count of who this will actually land in front of.
    const reach = data.users
      .filter((u) => u.role !== "admin" && u.role !== "manager")
      .filter((u) => announcementVisibleTo(data, { audience: newAnn.audience }, u)).length;

    return (
      <Card title="Announcements" eyebrow="Admin · Notices">
        <div className="sm-modal-section-label" style={{ marginTop: 0, paddingTop: 0, borderTop: "none" }}>Who should see this?</div>
        <div className="sm-chips">
          {Object.entries(ANNOUNCEMENT_AUDIENCES).map(([key, meta]) => (
            <button
              key={key}
              type="button"
              className={`sm-chip-toggle${newAnn.audience === key ? " is-on" : ""}`}
              onClick={() => setNewAnn({ ...newAnn, audience: key })}
            >
              {newAnn.audience === key && <Check size={13} />} {meta.label}
            </button>
          ))}
        </div>
        <p className="sm-subtle" style={{ fontSize: 12, margin: "8px 0 0" }}>
          {audienceMeta.desc}
          {reach > 0 && <> · <strong>{reach}</strong> account{reach === 1 ? "" : "s"} will receive it</>}
        </p>

        <div className="sm-form-col" style={{ marginTop: 14 }}>
          <input placeholder="Title" value={newAnn.title} onChange={(e) => setNewAnn({ ...newAnn, title: e.target.value })} />
          <textarea placeholder="Message" rows={3} value={newAnn.body} onChange={(e) => setNewAnn({ ...newAnn, body: e.target.value })} />
          {annError && <div className="sm-auth-error"><AlertCircle size={14} /> {annError}</div>}
          <button className="sm-btn" style={{ alignSelf: "flex-start" }} onClick={postAnnouncement}>
            <Megaphone size={15} /> Post to {audienceMeta.short.toLowerCase()}
          </button>
        </div>

        <div className="sm-modal-section-label">Posted</div>
        <ul className="sm-ann-list">
          {[...data.announcements].sort((a, b) => (b.date || "").localeCompare(a.date || "")).map((n) => {
            const author = data.users.find((u) => u.id === n.authorId);
            return (
              <li key={n.id} className="sm-ann-item">
                <div className="sm-ann-mini-head">
                  <strong>{n.title}</strong>
                  <div className="sm-inline-controls">
                    <span className={`sm-tag${n.audience === "all" ? "" : " sm-tag-exam"}`}>{audienceLabel(data, n.audience)}</span>
                    <button className="sm-icon-btn" onClick={() => requestDelete({ label: `announcement "${n.title}"`, onConfirm: () => removeAnnouncement(n.id) })} title="Delete"><Trash2 size={14} /></button>
                  </div>
                </div>
                <div className="sm-subtle" style={{ fontSize: 12.5, margin: "3px 0" }}>{n.body}</div>
                <div className="sm-subtle" style={{ fontSize: 11 }}>{author?.name || "Unknown"} · {fmtDate(n.date)}</div>
              </li>
            );
          })}
          {data.announcements.length === 0 && <EmptyState text="No announcements posted yet." />}
        </ul>
      </Card>
    );
  }

  return null;
}
