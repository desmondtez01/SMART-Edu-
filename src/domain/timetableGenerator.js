import { DAYS, PERIODS } from "../config/academics";
import { uid } from "../lib/ids";

export const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/* Normalises a subject row to its session blocks. A block is
   { periods, count }: `count` sessions per week, each `periods` consecutive
   periods long (a double period is periods=2). Legacy rows that only carry a
   flat periodsPerWeek are treated as that many single-period sessions. */
export function planBlocks(row) {
  if (Array.isArray(row.blocks) && row.blocks.length) {
    return row.blocks.map((b) => ({ periods: Number(b.periods) || 1, count: Number(b.count) || 0 })).filter((b) => b.count > 0);
  }
  const n = Number(row.periodsPerWeek) || 0;
  return n > 0 ? [{ periods: 1, count: n }] : [];
}

export function blocksTotal(blocks) {
  return blocks.reduce((s, b) => s + (Number(b.periods) || 0) * (Number(b.count) || 0), 0);
}

/* All valid contiguous windows of a given length across the teaching day.
   Consecutive means the period ids are back-to-back with no break between
   them, so a double period can't straddle recess. */
export const TEACHING_PERIOD_IDS = PERIODS.filter((p) => !p.isBreak).map((p) => p.id);

export function windowsOfLength(len) {
  const res = [];
  for (let i = 0; i + len <= TEACHING_PERIOD_IDS.length; i++) {
    const seq = TEACHING_PERIOD_IDS.slice(i, i + len);
    let ok = true;
    for (let k = 1; k < len; k++) if (seq[k] !== seq[k - 1] + 1) { ok = false; break; }
    if (ok) res.push(seq);
  }
  return res;
}

/* Longest run of back-to-back teaching periods (the biggest block that could
   ever fit in a day, e.g. 3 if periods 1–3 run before recess). */
export function longestTeachingRun() {
  let best = 1, run = 1;
  for (let i = 1; i < TEACHING_PERIOD_IDS.length; i++) {
    if (TEACHING_PERIOD_IDS[i] === TEACHING_PERIOD_IDS[i - 1] + 1) { run++; best = Math.max(best, run); }
    else run = 1;
  }
  return best;
}

export function generateTimetable({ classes, subjectPlan, keptEntries }) {
  const ATTEMPTS = 40;
  let best = null;

  // Precompute the day windows we might need (session lengths in the plan).
  const maxLen = Math.max(1, ...subjectPlan.flatMap((s) => planBlocks(s).map((b) => b.periods)));
  const windowsByLen = {};
  for (let L = 1; L <= maxLen; L++) windowsByLen[L] = windowsOfLength(L);

  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const busy = new Set(); // "teacherId|day|periodId"
    keptEntries.forEach((t) => { if (t.teacherId) busy.add(`${t.teacherId}|${t.day}|${t.periodId}`); });

    // 1. Assign a teacher per (class, subject), balancing total load, and build
    //    the list of sessions to place (each session is one block occurrence).
    const teacherLoad = {};
    keptEntries.forEach((t) => { if (t.teacherId) teacherLoad[t.teacherId] = (teacherLoad[t.teacherId] || 0) + 1; });
    const sessions = []; // { classId, subjectName, teacherId, length }
    for (const cls of shuffle(classes)) {
      for (const subj of shuffle(subjectPlan)) {
        const blocks = planBlocks(subj);
        const total = blocksTotal(blocks);
        let teacherId = "";
        if (subj.teacherIds.length > 0) {
          const sorted = shuffle(subj.teacherIds).sort((a, b) => (teacherLoad[a] || 0) - (teacherLoad[b] || 0));
          teacherId = sorted[0];
          teacherLoad[teacherId] = (teacherLoad[teacherId] || 0) + total;
        }
        for (const b of blocks) {
          for (let i = 0; i < b.count; i++) {
            sessions.push({ classId: cls.id, subjectName: subj.name, teacherId, length: b.periods });
          }
        }
      }
    }

    // 2. Place hardest first: longer blocks are harder to fit, then busiest teachers.
    sessions.sort((a, b) => (b.length - a.length) || ((teacherLoad[b.teacherId] || 0) - (teacherLoad[a.teacherId] || 0)));

    const classSlotFree = {}; // classId -> Set("day|periodId")
    const allSlots = [];
    DAYS.forEach((day) => TEACHING_PERIOD_IDS.forEach((pid) => allSlots.push(`${day}|${pid}`)));
    classes.forEach((c) => { classSlotFree[c.id] = new Set(allSlots); });
    keptEntries.forEach((t) => { if (classSlotFree[t.classId]) classSlotFree[t.classId].delete(`${t.day}|${t.periodId}`); });

    const subjDayCount = {}; // "classId|subject|day" -> n
    const entries = [];
    const unplaced = [];

    for (const session of sessions) {
      // Candidate (day, window) placements where the class and teacher are free
      // for every period in the window.
      const candidates = [];
      for (const day of shuffle(DAYS)) {
        for (const win of windowsByLen[session.length] || []) {
          const classOk = win.every((pid) => classSlotFree[session.classId].has(`${day}|${pid}`));
          if (!classOk) continue;
          const teacherOk = !session.teacherId || win.every((pid) => !busy.has(`${session.teacherId}|${day}|${pid}`));
          if (!teacherOk) continue;
          candidates.push({ day, win });
        }
      }
      if (candidates.length === 0) { unplaced.push(session); continue; }
      // Prefer days where this subject appears least (spread across the week).
      candidates.sort((a, b) =>
        (subjDayCount[`${session.classId}|${session.subjectName}|${a.day}`] || 0) -
        (subjDayCount[`${session.classId}|${session.subjectName}|${b.day}`] || 0)
      );
      const { day, win } = candidates[0];
      for (const pid of win) {
        entries.push({ id: uid("tt"), classId: session.classId, day, periodId: pid, subject: session.subjectName, teacherId: session.teacherId });
        classSlotFree[session.classId].delete(`${day}|${pid}`);
        if (session.teacherId) busy.add(`${session.teacherId}|${day}|${pid}`);
      }
      subjDayCount[`${session.classId}|${session.subjectName}|${day}`] = (subjDayCount[`${session.classId}|${session.subjectName}|${day}`] || 0) + 1;
    }

    if (!best || unplaced.length < best.unplaced.length) best = { entries, unplaced, teacherLoad };
    if (best.unplaced.length === 0) break;
  }
  return best;
}
