export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

export const PERIODS = [
  { id: 1, label: "Period 1", time: "8:00 – 8:45" },
  { id: 2, label: "Period 2", time: "8:45 – 9:30" },
  { id: 3, label: "Period 3", time: "9:30 – 10:15" },
  { id: 4, label: "Recess", time: "10:15 – 10:35", isBreak: true },
  { id: 5, label: "Period 4", time: "10:35 – 11:20" },
  { id: 6, label: "Period 5", time: "11:20 – 12:05" },
  { id: 7, label: "Period 6", time: "12:05 – 12:50" },
  { id: 8, label: "Lunch", time: "12:50 – 13:30", isBreak: true },
  { id: 9, label: "Period 7", time: "13:30 – 14:15" },
  { id: 10, label: "Period 8", time: "14:15 – 15:00" },
];

export const SCHOOL_SUBJECTS = [
  "Mathematics", "English", "Science", "Biology", "Chemistry", "Physics",
  "History", "Geography", "Computer Science", "Physical Education",
  "Art & Design", "Music", "Drama", "Foreign Language", "Economics",
];

export const ASSESSMENT_TYPES = {
  exam: { label: "Exam", short: "Exam" },
  ca: { label: "Continuous Assessment", short: "CA" },
};

export const ASSESSMENT_TERMS = ["Term 1", "Term 2", "Term 3"];

/* Every subject gets the same fixed structure each term — 2 continuous
   assessments plus 1 exam — so admins don't create these one by one.
   Marked with `fixedSlot` so the sync function can recognize them and admins
   can still rename/adjust max score, just not delete or duplicate the slot. */
export const FIXED_ASSESSMENT_SLOTS = [
  { key: "CA1", title: "Continuous Assessment 1", type: "ca" },
  { key: "CA2", title: "Continuous Assessment 2", type: "ca" },
  { key: "EXAM", title: "Term Exam", type: "exam" },
];
