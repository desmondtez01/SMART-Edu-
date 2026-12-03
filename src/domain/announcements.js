/* ---------------- Announcement audiences ----------------
   An announcement's `audience` is one of these keys, or a class id when a
   teacher posts to their own class from the Teacher portal. */
export const ANNOUNCEMENT_AUDIENCES = {
  all: { label: "Whole school", short: "Whole school", desc: "Everyone — parents, teachers and all staff" },
  teachers: { label: "Teachers only", short: "Teachers", desc: "Teaching staff only — parents won't see it" },
  staff: { label: "All staff", short: "All staff", desc: "Teachers, administrators and managers" },
};

/* Human-readable label for an announcement's audience. */
export function audienceLabel(data, audience) {
  if (ANNOUNCEMENT_AUDIENCES[audience]) return ANNOUNCEMENT_AUDIENCES[audience].short;
  const cls = data.classes.find((c) => c.id === audience);
  return cls ? cls.name : "Class";
}

/* The single source of truth for who may read an announcement. Every view uses
   this, so a targeted notice can't leak through a screen that forgot a rule.
   Anything unrecognised falls through to the class check and then to `false`,
   so unknown audiences fail closed rather than open. */
export function announcementVisibleTo(data, ann, user) {
  const a = ann.audience;
  const role = user.role;
  // Admins and managers oversee everything.
  if (role === "admin" || role === "manager") return true;
  if (a === "all") return true;
  if (a === "teachers" || a === "staff") return role === "teacher";
  // Otherwise it's aimed at one class (posted by that class's teacher).
  const cls = data.classes.find((c) => c.id === a);
  if (!cls) return false;
  if (role === "parent") {
    return data.students.some((s) => s.parentIds.includes(user.id) && s.classIds.includes(cls.id));
  }
  if (role === "teacher") {
    if (cls.homeroomTeacherId === user.id) return true;
    return (data.timetable || []).some((e) => e.classId === cls.id && e.teacherId === user.id);
  }
  return false;
}
