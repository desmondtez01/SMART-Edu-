import { PERIODS } from "../config/academics";
import { blocksTotal, planBlocks } from "./timetableGenerator";
import { longestConsecutive, periodLabelOf, roomName, slotKey } from "./timetableRules";

/* Conflict detection for a school's timetable. Pure; run on every render so the grid and diagnostics
   update live as lessons are edited, moved or generated.

   Issue = { id, kind, severity: "error" | "warn", message, fix, entryIds: [], classIds: [], teacherId, day, periodId }
   Hard (error): teacher double-booking, class clash, room clash, teacher unavailable, lesson on a disabled day/period.
   Soft (warn): teacher over daily/consecutive limit, lesson with no teacher, unmet weekly targets. */

const clsLabel = (c) => (c ? `Year ${c.year} ${c.name}` : "a class");
const when = (day, pid) => `${day}, ${periodLabelOf(pid)}`;

export function detectConflicts(data, rules) {
  const entries = data.timetable || [];
  const classes = data.classes || [];
  const cls = (id) => classes.find((c) => c.id === id);
  const tName = (id) => (data.users || []).find((u) => u.id === id)?.name || "A teacher";
  const issues = [];
  let n = 0;
  const add = (i) => issues.push({ id: `iss${n++}`, entryIds: [], classIds: [], ...i });

  const group = (keyFn) => {
    const m = new Map();
    for (const e of entries) { const k = keyFn(e); if (k) (m.get(k) || m.set(k, []).get(k)).push(e); }
    return m;
  };

  for (const list of group((e) => `${e.classId}|${slotKey(e.day, e.periodId)}`).values()) {
    if (list.length < 2) continue;
    const [a] = list;
    add({ kind: "classClash", severity: "error", entryIds: list.map((e) => e.id), classIds: [a.classId], day: a.day, periodId: a.periodId,
      message: `${clsLabel(cls(a.classId))} has ${list.length} lessons at the same time on ${when(a.day, a.periodId)}: ${list.map((e) => e.subject).join(" and ")}.`,
      fix: "A class can only be in one lesson at a time — clear or move one of them." });
  }
  for (const list of group((e) => e.teacherId && `${e.teacherId}|${slotKey(e.day, e.periodId)}`).values()) {
    if (list.length < 2) continue;
    const [a] = list;
    add({ kind: "teacherClash", severity: "error", entryIds: list.map((e) => e.id), classIds: list.map((e) => e.classId), teacherId: a.teacherId, day: a.day, periodId: a.periodId,
      message: `${tName(a.teacherId)} is booked into ${list.length} classes at once on ${when(a.day, a.periodId)} (${list.map((e) => `${clsLabel(cls(e.classId))} ${e.subject}`).join("; ")}).`,
      fix: "Give one lesson to another teacher, or move it to a slot where this teacher is free." });
  }
  for (const list of group((e) => e.roomId && `${e.roomId}|${slotKey(e.day, e.periodId)}`).values()) {
    if (list.length < 2) continue;
    const [a] = list;
    add({ kind: "roomClash", severity: "error", entryIds: list.map((e) => e.id), classIds: list.map((e) => e.classId), day: a.day, periodId: a.periodId,
      message: `${roomName(rules, a.roomId) || "A room"} is used by ${list.length} lessons on ${when(a.day, a.periodId)} (${list.map((e) => clsLabel(cls(e.classId))).join(", ")}).`,
      fix: "Pick a different room for one lesson." });
  }
  for (const e of entries) {
    if (e.teacherId && (rules.teacherUnavailable[e.teacherId] || []).includes(slotKey(e.day, e.periodId))) {
      add({ kind: "unavailable", severity: "error", entryIds: [e.id], classIds: [e.classId], teacherId: e.teacherId, day: e.day, periodId: e.periodId,
        message: `${tName(e.teacherId)} is marked unavailable on ${when(e.day, e.periodId)} but teaches ${clsLabel(cls(e.classId))} ${e.subject} then.`,
        fix: "Move the lesson, choose another teacher, or remove the time-off mark under Rules." });
    }
    if (!rules.days.includes(e.day) || rules.disabledPeriods.includes(e.periodId)) {
      add({ kind: "closedSlot", severity: "error", entryIds: [e.id], classIds: [e.classId], day: e.day, periodId: e.periodId,
        message: `${clsLabel(cls(e.classId))} ${e.subject} sits on ${when(e.day, e.periodId)}, which is switched off in the school's week structure.`,
        fix: "Move the lesson to an open slot or re-enable that day/period under Rules." });
    }
    if (!e.teacherId) {
      add({ kind: "noTeacher", severity: "warn", entryIds: [e.id], classIds: [e.classId], day: e.day, periodId: e.periodId,
        message: `${clsLabel(cls(e.classId))} ${e.subject} on ${when(e.day, e.periodId)} has no teacher assigned.`, fix: "Open the lesson and choose a teacher." });
    }
  }
  // Workload limits per teacher per day.
  if (rules.maxPerDay > 0 || rules.maxConsecutive > 0) {
    for (const list of group((e) => e.teacherId && `${e.teacherId}|${e.day}`).values()) {
      const [a] = list;
      const ids = [...new Set(list.map((e) => e.periodId))];
      if (rules.maxPerDay > 0 && ids.length > rules.maxPerDay) {
        add({ kind: "maxDay", severity: "warn", entryIds: list.map((e) => e.id), teacherId: a.teacherId, day: a.day,
          message: `${tName(a.teacherId)} teaches ${ids.length} periods on ${a.day} (limit ${rules.maxPerDay}).`, fix: "Move a lesson to a lighter day." });
      }
      const run = longestConsecutive(ids);
      if (rules.maxConsecutive > 0 && run > rules.maxConsecutive) {
        add({ kind: "maxConsecutive", severity: "warn", entryIds: list.map((e) => e.id), teacherId: a.teacherId, day: a.day,
          message: `${tName(a.teacherId)} has ${run} back-to-back periods on ${a.day} (limit ${rules.maxConsecutive}).`, fix: "Spread the lessons or add a gap." });
      }
    }
  }
  // Unmet weekly targets from the subject plan.
  for (const c of [...classes].sort((a, b) => a.year - b.year || a.name.localeCompare(b.name))) {
    const mine = entries.filter((e) => e.classId === c.id);
    if (mine.length === 0) { if ((data.subjectPlan || []).length) add({ kind: "empty", severity: "warn", classIds: [c.id], message: `${clsLabel(c)} has no lessons yet.`, fix: "Use Auto-generate or add lessons by hand." }); continue; }
    for (const row of data.subjectPlan || []) {
      const planned = blocksTotal(planBlocks(row));
      const placed = mine.filter((e) => e.subject === row.name).length;
      if (planned > 0 && placed < planned) {
        add({ kind: "unmet", severity: "warn", classIds: [c.id], subject: row.name,
          message: `${clsLabel(c)} ${row.name}: ${placed} of ${planned} planned periods are scheduled.`,
          fix: `Add ${planned - placed} more period${planned - placed === 1 ? "" : "s"}, or lower the target in the generator's subject plan.` });
      }
    }
  }
  return issues;
}

/** entryId → issues touching it, for highlighting grid cells. */
export function issuesByEntry(issues) {
  const m = new Map();
  for (const i of issues) for (const id of i.entryIds) (m.get(id) || m.set(id, []).get(id)).push(i);
  return m;
}

export const HARD_KINDS = new Set(["classClash", "teacherClash", "roomClash", "unavailable", "closedSlot"]);

/** Would these entries introduce a hard conflict? Returns the first blocking issue (or null). */
export function firstHardIssueFor(data, rules, entryIds) {
  const ids = new Set(entryIds);
  return detectConflicts(data, rules).find((i) => HARD_KINDS.has(i.kind) && i.entryIds.some((id) => ids.has(id))) || null;
}

export const PERIOD_LABELS = Object.fromEntries(PERIODS.map((p) => [p.id, p.label]));
