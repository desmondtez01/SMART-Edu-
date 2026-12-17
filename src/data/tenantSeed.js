import { todayISO } from "../lib/dates";
import { SEED } from "./seed";

/* Builds a school's starting dataset. Every dataset has the same shape the portals already
   expect, and is stamped with its schoolId (see tenancy/tenantData.js). */

const clone = (v) => JSON.parse(JSON.stringify(v));

/* Demo schools get their own student names and notice so that cross-school leakage would
   be visible at a glance. First names replace the base seed's students s1–s3. */
const DEMO_FLAVOURS = {
  "SKY-KL-001": { first: ["Aisha", "Ryan", "Noah"], notice: "Term timetables are live. Parents can view schedules and grades from the portal." },
  "SKY-SG-002": { first: ["Wei Jie", "Mei Ling", "Arjun"], notice: "Evening revision classes begin Monday. Please check your child's updated timetable." },
  "SKY-PG-003": { first: ["Zara", "Hugo", "Lila"], notice: "Saturday art & robotics workshops are now open for sign-up." },
  "SKY-JB-004": { first: ["Ethan", "Sofia", "Kai"], notice: "Welcome to your trial! Explore every portal with the demo accounts." },
  "SKY-IP-005": { first: ["Amira", "Daniel", "Mateo"], notice: "Semester registration is open to returning students." },
  "SKY-MK-006": { first: ["Chloe", "Ivan", "Nora"], notice: "Mock exam schedule has been posted for Year 11 students." },
  "SKY-BK-007": { first: ["Lucas", "Mina", "Omar"], notice: "New conversation groups start next week — see the timetable." },
};

const welcomeNotice = (school, body, authorId = "u-admin1") => ({
  id: "n1",
  authorId,
  audience: "all",
  title: `Welcome to ${school.schoolName}`,
  body,
  date: todayISO(),
});

/** Full sample dataset (students, classes, timetable, grades, bills, activities …). */
export function buildSampleTenantData(school) {
  const data = clone(SEED);
  const flavour = DEMO_FLAVOURS[school.schoolId];
  const first = flavour?.first || ["Sam", "Alex", "Jamie"];
  data.students.forEach((s, i) => {
    s.firstName = first[i] || s.firstName;
    s.name = `${s.firstName} ${s.lastName}`;
  });
  data.announcements = [
    welcomeNotice(school, flavour?.notice || `Welcome to ${school.schoolName}. This sample data is here to help you explore — edit or delete it any time.`),
  ];
  data.schoolId = school.schoolId;
  return data;
}

/** Clean slate: ONE primary Manager account (the registrant), an empty roster and sensible term dates.
    Admins, teachers, parents and students are created later by the school itself. */
export function buildEmptyTenantData(school, owner) {
  const year = new Date().getFullYear() + (new Date().getMonth() >= 10 ? 1 : 0);
  const data = {
    schoolId: school.schoolId,
    users: [],
    classes: [],
    students: [],
    attendance: [],
    grades: [],
    assessments: [],
    announcements: [welcomeNotice(school, "Your SKYschool workspace is ready. Start by creating classes, then add teachers, parents and students.", "u-mgr1")],
    conversations: [],
    messages: [],
    bills: [],
    feePlans: [],
    reportReleases: [],
    timetable: [],
    activities: [],
    activityEnrollments: [],
    subjectPlan: clone(SEED.subjectPlan),
    auditLog: [],
    reads: {},
    changeRequests: [],
    academicYear: `${year - 1}/${year}`,
    termDates: {
      "Term 1": { start: `${year}-01-05`, end: `${year}-04-10` },
      "Term 2": { start: `${year}-04-21`, end: `${year}-08-15` },
      "Term 3": { start: `${year}-08-24`, end: `${year}-11-20` },
    },
    staff: [],
    settings: [],
    payrollEmployees: [],
    payrollRuns: [],
    signatures: [],
    reportRemarks: [],
  };
  data.users = owner ? [managerAccount(owner)] : [];
  return data;
}

/* The single initial account for a new school. Role "manager" can create every other account. */
function managerAccount(owner) {
  return {
    id: "u-mgr1",
    name: owner.name,
    role: "manager",
    title: "School Manager",
    email: owner.email || "",
    username: owner.username,
    passwordHash: owner.passwordHash,
  };
}

/* ---- Optional demo sample data ("Load Demo Sample Data" button) ---- */

/** Sample data may only be loaded into a school that hasn't started building its own records. */
export function canLoadSample(data) {
  return (
    data.students.length === 0 &&
    data.classes.length === 0 &&
    !data.users.some((u) => u.role !== "manager") &&
    !data.sampleLoaded
  );
}

/** Demo usernames that would collide with the school's existing accounts (empty when safe). */
export function sampleConflicts(data, school) {
  const taken = new Set(data.users.map((u) => u.username.toLowerCase()));
  return buildSampleTenantData(school).users
    .filter((u) => u.id !== "u-mgr1" && taken.has(u.username.toLowerCase()))
    .map((u) => u.username);
}

/** The demo logins that a sample load adds, so the UI can show them. */
export const SAMPLE_LOGINS = [
  ["Administrator", "priya.nair", "admin123"],
  ["Teacher", "james.carter", "teach123"],
  ["Parent", "fatima.khan", "parent123"],
];

/** Adds the sample records to an empty school. The school's own Manager is kept untouched. */
export function mergeSampleData(existing, school) {
  const sample = buildSampleTenantData(school);
  return {
    ...sample,
    schoolId: school.schoolId,
    users: [...existing.users, ...sample.users.filter((u) => u.id !== "u-mgr1")],
    announcements: [...existing.announcements, ...sample.announcements.map((a) => ({ ...a, id: "n-sample", authorId: "u-admin1" }))],
    auditLog: existing.auditLog || [],
    sampleLoaded: true,
  };
}
