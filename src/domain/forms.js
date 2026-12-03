import { ALL_ACTIVITY_YEARS } from "./activities";
import { todayISO } from "../lib/dates";

export const BLANK_STAFF_FORM = {
  name: "", position: "", department: "", email: "", phone: "",
  employeeId: "", hireDate: todayISO(), employmentType: "Full-time",
};

export const BLANK_STUDENT_FORM = {
  firstName: "", lastName: "", email: "", dob: "", gender: "", nationality: "",
  classId: "", enrollmentDate: todayISO(),
  guardianId: "",
};

export const BLANK_PARENT_FORM = {
  firstName: "", lastName: "", email: "", phone: "", relationship: "", nationality: "",
  username: "", tempPassword: "",
};

export const BLANK_TEACHER_FORM = {
  firstName: "", lastName: "", email: "", phone: "", subjects: [], years: [],
  username: "", tempPassword: "",
};

export const BLANK_ASSESS_FORM = { title: "", type: "exam", term: "Term 1", max: "100", subject: "", years: [] };

export const BLANK_ACTIVITY_FORM = {
  category: "eca", title: "", description: "", dates: [todayISO()], fee: "", capacity: "",
  years: [...ALL_ACTIVITY_YEARS], terms: ["Term 1"], teacherIds: [],
};
