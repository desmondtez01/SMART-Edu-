import { grantUnlock } from "./einvoice";

// Which top-level collections we track, and how to describe an item in words.
/* ---------------- Change requests ----------------
   A student's guardian links and class placement are the two things an
   administrator can't alter on their own: guardian links decide who can see a
   child's data, and both carry enough weight that a second pair of eyes is
   worth the friction. Admins raise a request with a reason; only a manager can
   approve it, and only then is the change actually applied. */
export const CHANGE_TYPES = {
  guardian: {
    label: "Guardian change",
    short: "Guardian",
    why: "Guardian links control who can see this student's records, so a manager has to approve the change.",
  },
  class: {
    label: "Class change",
    short: "Class",
    why: "Moving a student between classes affects their timetable and teachers, so a manager has to approve it.",
  },
  einvoice: {
    label: "e-Invoice settings change",
    short: "e-Invoice",
    system: true,
    why: "e-Invoice registration and tax details are locked after the first save, so a manager has to approve any change.",
  },
  academicYear: {
    label: "New academic year",
    short: "Academic Year",
    why: "Opening a new academic year regenerates every subject's Continuous Assessments and Term Exam, and can't be deleted afterward — so a manager has to approve it first.",
  },
};

export const CHANGE_STATUS_META = {
  pending: { label: "Awaiting approval", color: "var(--gold)" },
  approved: { label: "Approved", color: "var(--sage)" },
  rejected: { label: "Rejected", color: "var(--rust)" },
};

/* Renders a request's before/after in words, used by both the admin's status
   banner and the manager's approval queue. */
export function describeChange(data, req) {
  const names = (ids) =>
    (ids || []).map((id) => data.users.find((u) => u.id === id)?.name).filter(Boolean).join(", ") || "None";
  const className = (id) => data.classes.find((c) => c.id === id)?.name || "Unassigned";
  if (req.type === "einvoice") return { from: "Locked", to: "Unlock for one edit" };
  if (req.type === "guardian") return { from: names(req.fromValue), to: names(req.toValue) };
  if (req.type === "academicYear") return { from: req.fromValue, to: req.toValue?.academicYear || "New year" };
  return { from: className(req.fromValue), to: className(req.toValue) };
}

export const pendingRequestFor = (data, studentId, type) =>
  (data.changeRequests || []).find((r) => r.studentId === studentId && r.type === type && r.status === "pending");

export const pendingRequestCount = (data) => (data.changeRequests || []).filter((r) => r.status === "pending").length;

/* Applies an approved request to the student record. Capacity is re-checked at
   approval time, not just at request time — the class may have filled up while
   the request sat in the queue. */
export function applyChangeRequest(data, req) {
  if (req.type === "academicYear") {
    // Release schedules are per academic year, so a new year starts with none (results visible once entered until staff schedule them).
    return { ...data, academicYear: req.toValue.academicYear, termDates: req.toValue.termDates, reportReleases: [] };
  }
  if (req.type === "einvoice") {
    return grantUnlock(data, { requestId: req.id, manager: { id: req.decidedBy, name: req.decidedByName } });
  }
  if (req.type === "guardian") {
    return {
      ...data,
      students: data.students.map((s) => (s.id === req.studentId ? { ...s, parentIds: [...req.toValue] } : s)),
    };
  }
  if (req.type === "class") {
    const target = data.classes.find((c) => c.id === req.toValue);
    if (target) {
      const enrolled = data.students.filter((s) => s.id !== req.studentId && s.classIds.includes(target.id)).length;
      if (enrolled >= target.capacity) return null; // full — caller reports this
    }
    return {
      ...data,
      students: data.students.map((s) =>
        s.id === req.studentId
          ? { ...s, classIds: req.toValue ? [req.toValue] : [], grade: target ? target.name : "" }
          : s
      ),
    };
  }
  return data;
}
