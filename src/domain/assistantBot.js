import { SCHOOL_SUBJECTS } from "../config/academics";
import { studentYear } from "./students";
import { fmtDate } from "../lib/dates";
import { money } from "../lib/format";

export function botFindTeacherByName(data, text) {
  const teachers = data.users.filter((u) => u.role === "teacher");
  const lower = text.toLowerCase();
  return teachers.find((t) => {
    const parts = t.name.toLowerCase().split(" ").filter((p) => p.length > 2);
    return parts.some((p) => new RegExp(`\\b${p}\\b`).test(lower));
  }) || null;
}

export function botFindTeacher(data, convo, text) {
  const teachers = data.users.filter((u) => u.role === "teacher");
  const lower = text.toLowerCase();
  // Match by teacher name mentioned
  const byName = botFindTeacherByName(data, text);
  if (byName) return byName;
  // Match by subject mentioned
  const subjHit = SCHOOL_SUBJECTS.find((s) => lower.includes(s.toLowerCase()) || lower.includes(s.toLowerCase().split(" ")[0])) ||
    (/\bmath\b|\bmaths\b/.test(lower) ? "Mathematics" : null);
  if (subjHit) {
    // Prefer a teacher who teaches that subject AND the student's year
    const student = data.students.find((s) => s.id === convo.studentId);
    const yr = student ? studentYear(data, student) : null;
    const candidates = teachers.filter((t) => (t.subjects || []).includes(subjHit));
    const best = candidates.find((t) => yr == null || (t.years || []).includes(yr)) || candidates[0];
    if (best) return best;
  }
  // Match by the student's homeroom teacher as a fallback
  const student = data.students.find((s) => s.id === convo.studentId);
  if (student) {
    const cls = data.classes.find((c) => student.classIds.includes(c.id));
    if (cls?.homeroomTeacherId) return teachers.find((t) => t.id === cls.homeroomTeacherId) || null;
  }
  return null;
}

/* Returns { reply, action } where action is one of:
   { type: "answer" }                      → just reply, stay with bot
   { type: "transfer", teacherId, teacherName } → reply then hand to a teacher
   { type: "escalate" }                    → reply then hand to the office (admin) */
export function botRespond(data, convo, text) {
  const lower = " " + text.toLowerCase().replace(/[^\w\s]/g, " ") + " ";
  const has = (...words) => words.some((w) => lower.includes(` ${w} `) || lower.includes(`${w} `) || lower.includes(` ${w}`));
  const student = data.students.find((s) => s.id === convo.studentId);
  const kidName = student ? student.name.split(" ")[0] : "your child";

  // 1. Explicit request to reach a teacher / human
  const namedTeacher = botFindTeacherByName(data, text);
  const wantsTeacher =
    has("teacher", "teachers") ||
    /(speak|talk|chat|connect|contact|reach)\s+(to|with)?\s*(a |the |my )?(teacher|someone|mr|mrs|ms|miss)/.test(lower) ||
    (namedTeacher && /(speak|talk|chat|connect|contact|reach|message|ask)/.test(lower));

  if (wantsTeacher) {
    const teacher = botFindTeacher(data, convo, text);
    // A "reason" = they explained what it's about, not just "I want a teacher".
    const reasonKeywords = has("because", "about", "regarding", "concern", "concerned", "issue", "problem", "help", "discuss", "question", "progress", "behaviour", "behavior", "homework", "struggling", "worried", "project", "grade", "grades", "result", "results", "exam", "test", "assignment");
    const hasReason = reasonKeywords;
    if (teacher && hasReason) {
      return {
        reply: `Sure — this sounds like something ${teacher.name} (${(teacher.subjects || []).join(", ") || teacher.title}) can help with. I'm connecting you now. They'll see the full conversation and reply here.`,
        action: { type: "transfer", teacherId: teacher.id, teacherName: teacher.name },
      };
    }
    if (teacher && !hasReason) {
      return {
        reply: `I can connect you with ${teacher.name} for that. Could you tell me a little more about what it's regarding, so they have the context? Once you do, I'll pass you straight over.`,
        action: { type: "answer" },
      };
    }
    return {
      reply: `I can put you through to a teacher. Which subject or teacher is this about, and what's it regarding? I'll route you to the right person.`,
      action: { type: "answer" },
    };
  }

  // 2. Fees / billing
  if (has("fee", "fees", "bill", "bills", "billing", "payment", "pay", "owe", "invoice", "outstanding")) {
    if (student) {
      const bills = (data.bills || []).filter((b) => b.studentId === student.id);
      const unpaid = bills.filter((b) => b.status !== "paid");
      if (unpaid.length === 0) {
        return { reply: `Good news — there are no outstanding bills for ${kidName} right now. You can always see the full history under the Billing tab.`, action: { type: "answer" } };
      }
      const total = unpaid.reduce((s, b) => s + b.amount, 0);
      const lines = unpaid.map((b) => `• ${b.description} — ${money(b.amount)} (due ${fmtDate(b.dueDate)})`).join("\n");
      return { reply: `Here's what's currently outstanding for ${kidName}:\n${lines}\nTotal due: ${money(total)}. You can view and track these anytime in the Billing tab.`, action: { type: "answer" } };
    }
    return { reply: `You can see all fees and payment status under the Billing tab. If a charge looks wrong, let me know what it's about and I'll route you to the office.`, action: { type: "answer" } };
  }

  // 3. Timetable / schedule
  if (has("timetable", "schedule", "class", "classes", "lesson", "lessons", "period", "periods") || /what.*(time|day)/.test(lower)) {
    return { reply: `${student ? `${kidName}'s` : "Your child's"} full weekly timetable is under the Timetable tab — it shows every subject, time, and teacher for the week. Is there a specific day or subject you're trying to check?`, action: { type: "answer" } };
  }

  // 4. Activities / clubs / trips
  if (has("activity", "activities", "club", "clubs", "eca", "asa", "trip", "trips", "extracurricular")) {
    const acts = data.activities || [];
    const clubCount = acts.filter((a) => a.category !== "trip").length;
    return { reply: `We currently offer ${clubCount} clubs plus school trips. You can browse everything and sign ${kidName} up under the Activities tab — compulsory clubs (ECA), optional after-school activities (ASA), and any trips are all there. Anything specific you're looking for?`, action: { type: "answer" } };
  }

  // 5. Attendance / absence
  if (has("attendance", "absent", "absence", "sick", "late", "leave", "holiday")) {
    return { reply: `You can review ${kidName}'s attendance record under the Attendance tab. If you need to report an absence or explain one, tell me briefly what it's about and I'll pass it to the office.`, action: { type: "answer" } };
  }

  // 6. Grades / results
  if (has("grade", "grades", "result", "results", "mark", "marks", "report", "exam", "test", "score")) {
    return { reply: `${kidName}'s latest grades and results are under the Grades tab. If you'd like to discuss them in detail, I can connect you with the relevant subject teacher — just tell me which subject and what you'd like to raise.`, action: { type: "answer" } };
  }

  // 7. Contact / hours / general info
  if (has("contact", "phone", "email", "hours", "open", "address", "location", "when")) {
    return { reply: `The school office is reachable during term-time weekdays. For anything specific I can't answer here, I'll route you straight to the right person — just let me know what it's about.`, action: { type: "answer" } };
  }

  // 8. Greetings / thanks
  if (/^\s*(hi|hello|hey|good morning|good afternoon|thanks|thank you|ok|okay)\s*$/.test(lower)) {
    return { reply: `Hello! I'm the School Assistant. I can help with fees, timetables, activities, attendance and more — or connect you with a teacher or the office. What can I help you with?`, action: { type: "answer" } };
  }

  // 9. Fallback → escalate to a human
  return {
    reply: `That's a bit beyond what I can answer directly, so I'm passing you to the school office — a staff member will pick this up and reply here shortly. Thanks for your patience!`,
    action: { type: "escalate" },
  };
}
