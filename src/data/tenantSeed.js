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

const welcomeNotice = (school, body) => ({
  id: "n1",
  authorId: "u-admin1",
  audience: "all",
  title: `Welcome to ${school.schoolName}`,
  body,
  date: todayISO(),
});

/** Full sample dataset (students, classes, timetable, grades, bills, activities …). */
export function buildSampleTenantData(school, owner) {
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
  if (owner) applyOwner(data, owner);
  data.schoolId = school.schoolId;
  return data;
}

/** Clean slate: just the owner's accounts, an empty roster and sensible term dates. */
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
    announcements: [welcomeNotice(school, "Your SKYschool workspace is ready. Start by creating classes, then add teachers, parents and students.")],
    conversations: [],
    messages: [],
    bills: [],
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
  };
  data.users = [ownerAccount(owner, "admin", "u-admin1"), ownerAccount(owner, "manager", "u-mgr1")];
  return data;
}

/* The registrant becomes the Head Administrator; a linked manager account carries the
   oversight tabs (approvals, change log). Both start with the same chosen password. */
function ownerAccount(owner, role, id) {
  const isAdmin = role === "admin";
  return {
    id,
    name: owner.name,
    role,
    title: isAdmin ? "Head Administrator" : "School Manager",
    email: owner.email || "",
    username: isAdmin ? owner.username : `${owner.username}.manager`,
    passwordHash: owner.passwordHash,
  };
}

/* Sample data keeps the base seed's ids (so grades/classes still link up) but swaps the demo
   admin and manager for the registrant, and forces everyone else to set a new password. */
function applyOwner(data, owner) {
  data.users = data.users.map((u) => {
    if (u.id === "u-admin1") return ownerAccount(owner, "admin", u.id);
    if (u.id === "u-mgr1") return ownerAccount(owner, "manager", u.id);
    return { ...u, mustChangePassword: true };
  });
}
