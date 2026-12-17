import { todayISO } from "../lib/dates";

/* Builds ~3 weeks of weekday attendance for the demo students so the admin
   overview chart has a real trend to draw. Uses a fixed pattern (not random)
   so the demo data is stable between reloads. */
export function seedAttendance() {
  const roster = [
    { studentId: "s1", classId: "c-7a" },
    { studentId: "s2", classId: "c-7a" },
    { studentId: "s3", classId: "c-8a" },
  ];
  // Absence pattern per weekday index — gives a believable dip mid-period.
  const absences = [[], ["s2"], [], ["s1", "s3"], ["s2"], [], ["s3"], [], ["s1"], ["s2", "s3"], [], ["s1"], [], ["s2"], []];
  const out = [];
  let cursor = new Date();
  const days = [];
  // Walk backwards collecting the last 15 weekdays.
  while (days.length < 15) {
    const dow = cursor.getDay();
    if (dow !== 0 && dow !== 6) days.push(new Date(cursor));
    cursor.setDate(cursor.getDate() - 1);
  }
  days.reverse().forEach((d, i) => {
    const iso = d.toISOString().slice(0, 10);
    const out_ = absences[i] || [];
    roster.forEach((r, j) => {
      out.push({
        id: `a-${i}-${j}`,
        studentId: r.studentId,
        classId: r.classId,
        date: iso,
        status: out_.includes(r.studentId) ? "absent" : "present",
      });
    });
  });
  return out;
}

export const SEED = {
  users: [
    { id: "u-admin1", name: "Priya Nair", role: "admin", title: "Head Administrator", username: "priya.nair", passwordHash: "240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9" },
    { id: "u-mgr1", name: "Grace Okoro", role: "manager", title: "School Manager", username: "grace.okoro", passwordHash: "240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9" },
    { id: "u-t1", name: "James Carter", role: "teacher", title: "Mathematics", email: "james.carter@school.edu", phone: "+65 8123 4567", subjects: ["Mathematics"], years: [7, 8, 9], username: "james.carter", passwordHash: "63cb9c6fa2d65784658539a93ad47f2274a02ddff344537beb97bd399938ad22" },
    { id: "u-t2", name: "Aiko Tanaka", role: "teacher", title: "Science", email: "aiko.tanaka@school.edu", phone: "+65 8234 5678", subjects: ["Science", "Biology"], years: [7, 8, 9, 10, 11], username: "aiko.tanaka", passwordHash: "63cb9c6fa2d65784658539a93ad47f2274a02ddff344537beb97bd399938ad22" },
    { id: "u-t3", name: "Sarah Mensah", role: "teacher", title: "Mathematics", email: "sarah.mensah@school.edu", phone: "+65 8345 6781", subjects: ["Mathematics"], years: [9, 10, 11], username: "sarah.mensah", passwordHash: "63cb9c6fa2d65784658539a93ad47f2274a02ddff344537beb97bd399938ad22" },
    { id: "u-t4", name: "Daniel Cohen", role: "teacher", title: "English", email: "daniel.cohen@school.edu", phone: "+65 8456 7812", subjects: ["English", "Drama"], years: [7, 8, 9, 10, 11], username: "daniel.cohen", passwordHash: "63cb9c6fa2d65784658539a93ad47f2274a02ddff344537beb97bd399938ad22" },
    { id: "u-t5", name: "Mei Ling Wong", role: "teacher", title: "English", email: "meiling.wong@school.edu", phone: "+65 8567 8123", subjects: ["English", "Foreign Language"], years: [7, 8, 9], username: "meiling.wong", passwordHash: "63cb9c6fa2d65784658539a93ad47f2274a02ddff344537beb97bd399938ad22" },
    { id: "u-t6", name: "Omar Farouk", role: "teacher", title: "Physics", email: "omar.farouk@school.edu", phone: "+65 8678 1234", subjects: ["Physics", "Science"], years: [9, 10, 11], username: "omar.farouk", passwordHash: "63cb9c6fa2d65784658539a93ad47f2274a02ddff344537beb97bd399938ad22" },
    { id: "u-t7", name: "Elena Rossi", role: "teacher", title: "Chemistry", email: "elena.rossi@school.edu", phone: "+65 8781 2345", subjects: ["Chemistry", "Science"], years: [9, 10, 11], username: "elena.rossi", passwordHash: "63cb9c6fa2d65784658539a93ad47f2274a02ddff344537beb97bd399938ad22" },
    { id: "u-t8", name: "Marcus Bell", role: "teacher", title: "History", email: "marcus.bell@school.edu", phone: "+65 8891 2346", subjects: ["History", "Geography"], years: [7, 8, 9, 10, 11], username: "marcus.bell", passwordHash: "63cb9c6fa2d65784658539a93ad47f2274a02ddff344537beb97bd399938ad22" },
    { id: "u-t9", name: "Priscilla Adeyemi", role: "teacher", title: "Geography", email: "priscilla.adeyemi@school.edu", phone: "+65 8912 3457", subjects: ["Geography", "History"], years: [7, 8, 9], username: "priscilla.adeyemi", passwordHash: "63cb9c6fa2d65784658539a93ad47f2274a02ddff344537beb97bd399938ad22" },
    { id: "u-t10", name: "Kevin O'Brien", role: "teacher", title: "Physical Education", email: "kevin.obrien@school.edu", phone: "+65 8123 4568", subjects: ["Physical Education"], years: [7, 8, 9, 10, 11], username: "kevin.obrien", passwordHash: "63cb9c6fa2d65784658539a93ad47f2274a02ddff344537beb97bd399938ad22" },
    { id: "u-t11", name: "Hana Kim", role: "teacher", title: "Art & Design", email: "hana.kim@school.edu", phone: "+65 8234 5679", subjects: ["Art & Design", "Music"], years: [7, 8, 9, 10, 11], username: "hana.kim", passwordHash: "63cb9c6fa2d65784658539a93ad47f2274a02ddff344537beb97bd399938ad22" },
    { id: "u-t12", name: "Ravi Patel", role: "teacher", title: "Computer Science", email: "ravi.patel@school.edu", phone: "+65 8345 6782", subjects: ["Computer Science", "Mathematics"], years: [8, 9, 10, 11], username: "ravi.patel", passwordHash: "63cb9c6fa2d65784658539a93ad47f2274a02ddff344537beb97bd399938ad22" },
    { id: "u-t13", name: "Sophie Laurent", role: "teacher", title: "Foreign Language", email: "sophie.laurent@school.edu", phone: "+65 8456 7813", subjects: ["Foreign Language"], years: [7, 8, 9, 10, 11], username: "sophie.laurent", passwordHash: "63cb9c6fa2d65784658539a93ad47f2274a02ddff344537beb97bd399938ad22" },
    { id: "u-t14", name: "Thomas Wright", role: "teacher", title: "Economics", email: "thomas.wright@school.edu", phone: "+65 8567 8124", subjects: ["Economics", "Mathematics"], years: [10, 11], username: "thomas.wright", passwordHash: "63cb9c6fa2d65784658539a93ad47f2274a02ddff344537beb97bd399938ad22" },
    { id: "u-t15", name: "Grace Bello", role: "teacher", title: "Music", email: "grace.bello@school.edu", phone: "+65 8678 1235", subjects: ["Music", "Drama"], years: [7, 8, 9], username: "grace.bello", passwordHash: "63cb9c6fa2d65784658539a93ad47f2274a02ddff344537beb97bd399938ad22" },
    { id: "u-t16", name: "Anna Schmidt", role: "teacher", title: "English", email: "anna.schmidt@school.edu", phone: "+65 8781 2346", subjects: ["English"], years: [7, 8, 9, 10, 11], username: "anna.schmidt", passwordHash: "63cb9c6fa2d65784658539a93ad47f2274a02ddff344537beb97bd399938ad22" },
    { id: "u-t17", name: "Leon Fernandez", role: "teacher", title: "English", email: "leon.fernandez@school.edu", phone: "+65 8891 2347", subjects: ["English", "History"], years: [7, 8, 9, 10, 11], username: "leon.fernandez", passwordHash: "63cb9c6fa2d65784658539a93ad47f2274a02ddff344537beb97bd399938ad22" },
    { id: "u-t18", name: "Yuki Sato", role: "teacher", title: "Physical Education", email: "yuki.sato@school.edu", phone: "+65 8912 3458", subjects: ["Physical Education"], years: [7, 8, 9, 10, 11], username: "yuki.sato", passwordHash: "63cb9c6fa2d65784658539a93ad47f2274a02ddff344537beb97bd399938ad22" },
    { id: "u-t19", name: "Nadia Hassan", role: "teacher", title: "Science", email: "nadia.hassan@school.edu", phone: "+65 8123 4569", subjects: ["Science", "Biology"], years: [7, 8, 9], username: "nadia.hassan", passwordHash: "63cb9c6fa2d65784658539a93ad47f2274a02ddff344537beb97bd399938ad22" },
    { id: "u-t20", name: "Benjamin Clarke", role: "teacher", title: "Geography", email: "benjamin.clarke@school.edu", phone: "+65 8234 5680", subjects: ["Geography", "History"], years: [7, 8, 9, 10, 11], username: "benjamin.clarke", passwordHash: "63cb9c6fa2d65784658539a93ad47f2274a02ddff344537beb97bd399938ad22" },
    { id: "u-p1", name: "Fatima Khan", role: "parent", title: "Parent", email: "fatima.khan@example.com", phone: "+65 9111 2222", nationality: "Singaporean", relationship: "Mother", username: "fatima.khan", passwordHash: "82e3edf5f5f3a46b5f94579b61817fd9a1f356adcef5ee22da3b96ef775c4860" },
    { id: "u-p2", name: "David Lee", role: "parent", title: "Parent", email: "david.lee@example.com", phone: "+65 9333 4444", nationality: "Malaysian", relationship: "Father", username: "david.lee", passwordHash: "82e3edf5f5f3a46b5f94579b61817fd9a1f356adcef5ee22da3b96ef775c4860" },
  ],
  classes: [
    { id: "c-7a", year: 7, name: "7A", homeroomTeacherId: "u-t1", capacity: 25 },
    { id: "c-7b", year: 7, name: "7B", homeroomTeacherId: "", capacity: 25 },
    { id: "c-7c", year: 7, name: "7C", homeroomTeacherId: "", capacity: 25 },
    { id: "c-8a", year: 8, name: "8A", homeroomTeacherId: "u-t2", capacity: 25 },
    { id: "c-8b", year: 8, name: "8B", homeroomTeacherId: "", capacity: 25 },
    { id: "c-8c", year: 8, name: "8C", homeroomTeacherId: "", capacity: 25 },
    { id: "c-9a", year: 9, name: "9A", homeroomTeacherId: "", capacity: 25 },
    { id: "c-9b", year: 9, name: "9B", homeroomTeacherId: "", capacity: 25 },
    { id: "c-9c", year: 9, name: "9C", homeroomTeacherId: "", capacity: 25 },
    { id: "c-10a", year: 10, name: "10A", homeroomTeacherId: "", capacity: 25 },
    { id: "c-10b", year: 10, name: "10B", homeroomTeacherId: "", capacity: 25 },
    { id: "c-10c", year: 10, name: "10C", homeroomTeacherId: "", capacity: 25 },
    { id: "c-11a", year: 11, name: "11A", homeroomTeacherId: "", capacity: 25 },
    { id: "c-11b", year: 11, name: "11B", homeroomTeacherId: "", capacity: 25 },
    { id: "c-11c", year: 11, name: "11C", homeroomTeacherId: "", capacity: 25 },
  ],
  students: [
    { id: "s1", name: "Aisha Khan", firstName: "Aisha", lastName: "Khan", email: "", dob: "2013-03-12", gender: "female", nationality: "Singaporean", grade: "7A", classIds: ["c-7a"], parentIds: ["u-p1"], enrollmentDate: "2023-08-01", enrollmentYear: 7 },
    { id: "s2", name: "Ryan Lee", firstName: "Ryan", lastName: "Lee", email: "", dob: "2013-07-22", gender: "male", nationality: "Malaysian", grade: "7A", classIds: ["c-7a"], parentIds: ["u-p2"], enrollmentDate: "2023-08-01", enrollmentYear: 7 },
    { id: "s3", name: "Noah Carter", firstName: "Noah", lastName: "Carter", email: "", dob: "2012-01-05", gender: "male", nationality: "British", grade: "8A", classIds: ["c-8a"], parentIds: ["u-p2"], enrollmentDate: "2022-08-01", enrollmentYear: 7 },
  ],
  attendance: seedAttendance(),
  grades: [
    { id: "g1", studentId: "s1", classId: "c-7a", assessmentId: "as1", score: 18, year: 7, date: todayISO() },
    { id: "g2", studentId: "s2", classId: "c-7a", assessmentId: "as1", score: 14, year: 7, date: todayISO() },
    // Noah joined in Year 7 and is now in Year 8, so he has two years of history.
    { id: "g3", studentId: "s3", classId: "c-7a", assessmentId: "as1", score: 15, year: 7, date: "2025-10-20" },
    { id: "g4", studentId: "s3", classId: "c-8a", assessmentId: "as2", score: 78, year: 8, date: todayISO() },
  ],
  assessments: [
    { id: "as1", title: "Fractions Quiz", type: "ca", term: "Term 1", max: 20, subject: "Mathematics", years: [7], createdDate: todayISO() },
    { id: "as2", title: "Mid-Year Examination", type: "exam", term: "Term 2", max: 100, subject: "Science", years: [7, 8, 9, 10, 11], createdDate: todayISO() },
  ],
  announcements: [
    {
      id: "n1",
      authorId: "u-admin1",
      audience: "all",
      title: "Term Break Notice",
      body: "School will be closed next Friday for the mid-term staff planning day.",
      date: todayISO(),
    },
  ],
  conversations: [],
  messages: [],
  feePlans: [],
  reportReleases: [],
  bills: [
    { id: "b1", studentId: "s1", description: "Term 3 Tuition Fee", amount: 450, dueDate: todayISO(), status: "unpaid", createdDate: todayISO(), paidDate: null },
    { id: "b2", studentId: "s2", description: "School Trip — Science Museum", amount: 35, dueDate: todayISO(), status: "paid", createdDate: todayISO(), paidDate: todayISO() },
  ],
  timetable: [
    { id: "tt1", classId: "c-7a", day: "Mon", periodId: 1, subject: "Mathematics", teacherId: "u-t1" },
    { id: "tt2", classId: "c-7a", day: "Mon", periodId: 2, subject: "Science", teacherId: "u-t2" },
    { id: "tt3", classId: "c-7a", day: "Wed", periodId: 1, subject: "Mathematics", teacherId: "u-t1" },
  ],
  activities: [
    { id: "act-eca-1", category: "eca", title: "Robotics Club", description: "Build and program simple robots as a team.", dates: [todayISO()], fee: 0, capacity: 30, years: [7, 8, 9, 10, 11], terms: ["Term 1"], createdDate: todayISO() },
    { id: "act-eca-2", category: "eca", title: "Art & Design", description: "Painting, sketching, and mixed-media projects.", dates: [todayISO()], fee: 0, capacity: 30, years: [7, 8, 9, 10, 11], terms: ["Term 1"], createdDate: todayISO() },
    { id: "act-eca-3", category: "eca", title: "Debate Society", description: "Public speaking and structured debate.", dates: [todayISO()], fee: 0, capacity: 30, years: [9, 10, 11], terms: ["Term 1"], createdDate: todayISO() },
    { id: "act-asa-1", category: "asa", title: "Badminton", description: "Coached badminton sessions after school.", dates: [todayISO()], fee: 20, capacity: 30, years: [7, 8, 9, 10, 11], terms: ["Term 1"], createdDate: todayISO() },
    { id: "act-asa-2", category: "asa", title: "Dodgeball", description: "Fun, fast-paced dodgeball games.", dates: [todayISO()], fee: 15, capacity: 30, years: [7, 8, 9, 10, 11], terms: ["Term 1"], createdDate: todayISO() },
    { id: "act-asa-3", category: "asa", title: "Cooking Club", description: "Learn basic cooking and baking skills.", dates: [todayISO()], fee: 25, capacity: 30, years: [7, 8, 9, 10, 11], terms: ["Term 1"], createdDate: todayISO() },
    { id: "act-trip-1", category: "trip", title: "School Trip — Science Museum", description: "Full-day excursion to the Science Museum, including transport and lunch.", dates: [todayISO()], fee: 35, capacity: 60, years: [7, 8, 9, 10, 11], terms: ["Term 2"], createdDate: todayISO() },
  ],
  activityEnrollments: [],
  subjectPlan: [
    { id: "sp1", name: "Mathematics", blocks: [{ periods: 1, count: 6 }], teacherIds: [] },
    { id: "sp2", name: "English", blocks: [{ periods: 2, count: 2 }, { periods: 1, count: 2 }], teacherIds: [] },
    { id: "sp3", name: "Science", blocks: [{ periods: 2, count: 1 }, { periods: 1, count: 3 }], teacherIds: [] },
    { id: "sp4", name: "History", blocks: [{ periods: 1, count: 3 }], teacherIds: [] },
    { id: "sp5", name: "Geography", blocks: [{ periods: 1, count: 3 }], teacherIds: [] },
    { id: "sp6", name: "Physical Education", blocks: [{ periods: 2, count: 1 }], teacherIds: [] },
  ],
  auditLog: [],
  reads: {},
  changeRequests: [],
  academicYear: "2025/2026",
  termDates: {
    "Term 1": { start: "2026-01-05", end: "2026-04-10" },
    "Term 2": { start: "2026-04-21", end: "2026-08-15" },
    "Term 3": { start: "2026-08-24", end: "2026-11-20" },
  },
  staff: [
    { id: "stf1", name: "Grace Lim", position: "Front Office Administrator", department: "Administration", email: "grace.lim@example.com", phone: "+65 9000 1111", employeeId: "STF-0001", hireDate: "2022-01-10", employmentType: "Full-time" },
    { id: "stf2", name: "Marcus Tan", position: "IT Support Officer", department: "IT", email: "marcus.tan@example.com", phone: "+65 9000 2222", employeeId: "STF-0002", hireDate: "2023-06-01", employmentType: "Full-time" },
  ],
};
