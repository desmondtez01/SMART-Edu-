import { uid } from "../lib/ids";
import { DEFAULT_RULES, activePeriodIds, slotKey, windowsOfLength, longestRun, longestConsecutive, periodLabelOf } from "./timetableRules";

/* Constraint-based timetable engine (greedy placement with randomised restarts, most-constrained-first ordering and
   a one-move repair pass, in the spirit of aSc / FET). Hard constraints are never broken:
     class in one place at a time · teacher in one place at a time · room/lab in one place at a time ·
     teacher time-off · working days & periods · teacher max periods/day · max consecutive periods ·
     locked (pinned) lessons stay exactly where they are.
   Soft: spread a subject across the week (relaxed automatically when nothing else fits).
   Anything that cannot be placed is returned with a plain-language reason. */

export const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

/* A block is { periods, count }: `count` sessions per week, each `periods` consecutive periods long (double = 2).
   Legacy rows with only periodsPerWeek become that many single-period sessions. */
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

/** Longest back-to-back run of open teaching periods (the biggest block that can ever fit in a day). */
export const longestTeachingRun = (rules = DEFAULT_RULES) => longestRun(activePeriodIds(rules));

const REASON_TEXT = {
  class: (n, ctx) => `${ctx.className} already has lessons in ${n} of those slots`,
  unavail: (n, ctx) => `${ctx.teacher} is marked unavailable in ${n}`,
  teacherBusy: (n, ctx) => `${ctx.teacher} is already teaching another class in ${n}`,
  maxDay: (n, ctx) => `${ctx.teacher} would exceed the daily limit in ${n}`,
  consecutive: (n, ctx) => `${ctx.teacher} would exceed the back-to-back limit in ${n}`,
  noRoomType: (n, ctx) => `the school has no ${ctx.roomType} defined (${n})`,
  room: (n, ctx) => `no ${ctx.roomType} is free in ${n}`,
  noTeacherSlots: (n) => `${n}`,
};
const ADVICE = {
  class: "The class timetable is nearly full — reduce periods per week or unlock lessons that could move.",
  unavail: "Remove some of the teacher's time-off marks, or add another qualified teacher for this subject.",
  teacherBusy: "Add another qualified teacher for this subject, or lower the weekly periods of other classes taught by them.",
  maxDay: "Raise the teacher's daily limit under Rules, or add another teacher.",
  consecutive: "Raise the back-to-back limit under Rules, or add another teacher.",
  noRoomType: "Add a room of that type under Rules → Rooms & labs.",
  room: "Add more rooms/labs of that type, or spread the subject across more days.",
};

function makeState(rules, ids, classes, kept) {
  const st = {
    rules, ids,
    teacherBusy: new Set(), teacherDay: new Map(), roomBusy: new Set(), roomUse: {},
    classFree: new Map(), subjDay: new Map(), placed: [],
  };
  const slots = [];
  rules.days.forEach((d) => ids.forEach((p) => slots.push(slotKey(d, p))));
  classes.forEach((c) => st.classFree.set(c.id, new Set(slots)));
  for (const e of kept) {
    st.classFree.get(e.classId)?.delete(slotKey(e.day, e.periodId));
    if (e.teacherId) markTeacher(st, e.teacherId, e.day, [e.periodId], true);
    if (e.roomId) { st.roomBusy.add(`${e.roomId}|${e.day}|${e.periodId}`); st.roomUse[e.roomId] = (st.roomUse[e.roomId] || 0) + 1; }
    const k = `${e.classId}|${e.subject}|${e.day}`;
    st.subjDay.set(k, (st.subjDay.get(k) || 0) + 1);
  }
  return st;
}

function markTeacher(st, tid, day, win, on) {
  const dk = `${tid}|${day}`;
  const set = st.teacherDay.get(dk) || new Set();
  for (const p of win) {
    if (on) { st.teacherBusy.add(`${tid}|${day}|${p}`); set.add(p); } else { st.teacherBusy.delete(`${tid}|${day}|${p}`); set.delete(p); }
  }
  st.teacherDay.set(dk, set);
}

/* Why a window can't take a session: first failing reason, or null (+ chosen room). */
function checkWindow(st, s, day, win, relax) {
  const { rules } = st;
  const free = st.classFree.get(s.classId);
  if (!win.every((p) => free.has(slotKey(day, p)))) return { reason: "class" };
  if (s.teacherId) {
    const off = rules.teacherUnavailable[s.teacherId] || [];
    if (win.some((p) => off.includes(slotKey(day, p)))) return { reason: "unavail" };
    if (win.some((p) => st.teacherBusy.has(`${s.teacherId}|${day}|${p}`))) return { reason: "teacherBusy" };
    const have = [...(st.teacherDay.get(`${s.teacherId}|${day}`) || [])];
    if (rules.maxPerDay > 0 && have.length + win.length > rules.maxPerDay) return { reason: "maxDay" };
    if (rules.maxConsecutive > 0 && longestConsecutive([...have, ...win]) > rules.maxConsecutive) return { reason: "consecutive" };
  }
  if (!relax && rules.maxSameSubjectPerDay > 0 && (st.subjDay.get(`${s.classId}|${s.subject}|${day}`) || 0) >= rules.maxSameSubjectPerDay) return { reason: "subjectDay" };
  let room = "";
  if (s.roomType) {
    const pool = rules.rooms.filter((r) => r.type === s.roomType);
    if (pool.length === 0) return { reason: "noRoomType" };
    const open = pool.filter((r) => win.every((p) => !st.roomBusy.has(`${r.id}|${day}|${p}`)));
    if (open.length === 0) return { reason: "room" };
    room = open.sort((a, b) => (st.roomUse[a.id] || 0) - (st.roomUse[b.id] || 0))[0].id;
  }
  return { reason: null, room };
}

function place(st, s, day, win, room) {
  const entries = win.map((p) => ({ id: uid("tt"), classId: s.classId, day, periodId: p, subject: s.subject, teacherId: s.teacherId, ...(room ? { roomId: room } : {}) }));
  win.forEach((p) => st.classFree.get(s.classId).delete(slotKey(day, p)));
  if (s.teacherId) markTeacher(st, s.teacherId, day, win, true);
  if (room) win.forEach((p) => { st.roomBusy.add(`${room}|${day}|${p}`); st.roomUse[room] = (st.roomUse[room] || 0) + 1; });
  const k = `${s.classId}|${s.subject}|${day}`;
  st.subjDay.set(k, (st.subjDay.get(k) || 0) + 1);
  const rec = { session: s, day, win, room, entries };
  st.placed.push(rec);
  return rec;
}

function unplace(st, rec) {
  const { session: s, day, win, room } = rec;
  win.forEach((p) => st.classFree.get(s.classId).add(slotKey(day, p)));
  if (s.teacherId) markTeacher(st, s.teacherId, day, win, false);
  if (room) win.forEach((p) => { st.roomBusy.delete(`${room}|${day}|${p}`); st.roomUse[room] -= 1; });
  const k = `${s.classId}|${s.subject}|${day}`;
  st.subjDay.set(k, (st.subjDay.get(k) || 1) - 1);
  st.placed.splice(st.placed.indexOf(rec), 1);
}

function candidates(st, s, relax, windows) {
  const out = [];
  for (const day of shuffle(st.rules.days)) {
    for (const win of windows[s.length] || []) {
      const r = checkWindow(st, s, day, win, relax);
      if (!r.reason) out.push({ day, win, room: r.room });
    }
  }
  const spread = (c) => st.subjDay.get(`${s.classId}|${s.subject}|${c.day}`) || 0;
  return out.sort((a, b) => spread(a) - spread(b));
}

function tryPlace(st, s, windows) {
  const c = candidates(st, s, false, windows)[0] || candidates(st, s, true, windows)[0];
  return c ? place(st, s, c.day, c.win, c.room) : null;
}

/* One-move repair: free a slot by moving a single generated lesson elsewhere. */
function repair(st, s, windows) {
  let tries = 0;
  for (const day of shuffle(st.rules.days)) {
    for (const win of windows[s.length] || []) {
      if (tries++ > 60) return null;
      const blockers = st.placed.filter((p) =>
        p.day === day && p.win.some((x) => win.includes(x)) &&
        (p.session.classId === s.classId || (s.teacherId && p.session.teacherId === s.teacherId)));
      if (blockers.length !== 1) continue;
      const b = blockers[0];
      unplace(st, b);
      const r = checkWindow(st, s, day, win, true);
      if (r.reason) { place(st, b.session, b.day, b.win, b.room); continue; }
      const rec = place(st, s, day, win, r.room);
      const moved = tryPlace(st, b.session, windows);
      if (moved) return rec;
      unplace(st, rec);
      place(st, b.session, b.day, b.win, b.room);
    }
  }
  return null;
}

function explain(st, s, windows, names) {
  const tally = {};
  let total = 0;
  for (const day of st.rules.days) {
    for (const win of windows[s.length] || []) {
      total++;
      const r = checkWindow(st, s, day, win, true);
      if (r.reason) tally[r.reason] = (tally[r.reason] || 0) + 1;
    }
  }
  const ctx = { className: names.cls(s.classId), teacher: s.teacherId ? names.teacher(s.teacherId) : "The teacher", roomType: s.roomType || "room" };
  const ranked = Object.entries(tally).sort((a, b) => b[1] - a[1]);
  const parts = ranked.map(([k, n]) => REASON_TEXT[k]?.(n, ctx)).filter(Boolean);
  const label = `${names.cls(s.classId)} ${s.subject}${s.length > 1 ? ` (${s.length}-period block)` : ""}`;
  if (total === 0) return { text: `${label}: no ${s.length}-period window exists in the school day (breaks, disabled periods or closed days leave no room).`, advice: "Shorten the block, or re-enable periods under Rules.", top: "none" };
  if (!s.teacherId) return { text: `${label}: no teacher is qualified for ${s.subject}. ${parts.join("; ")}.`, advice: "Add a teacher who teaches this subject (Teachers tab) and regenerate.", top: "noTeacher" };
  return { text: `${label}: no valid slot among ${total} possible. ${parts.join("; ")}.`, advice: ADVICE[ranked[0]?.[0]] || "Reduce periods per week and regenerate.", top: ranked[0]?.[0] || "none" };
}

export function generateTimetable({ classes, subjectPlan, keptEntries, rules = DEFAULT_RULES, names, effort = "standard" }) {
  const nm = names || { cls: (id) => classes.find((c) => c.id === id)?.name || "Class", teacher: () => "A teacher" };
  const ids = activePeriodIds(rules);
  const maxLen = Math.max(1, ...subjectPlan.flatMap((s) => planBlocks(s).map((b) => b.periods)));
  const windows = {};
  for (let L = 1; L <= maxLen; L++) windows[L] = windowsOfLength(L, ids);
  const budgetMs = effort === "thorough" ? 4000 : 1200;
  const maxAttempts = effort === "thorough" ? 200 : 50;
  const start = Date.now();
  const slotCount = rules.days.length * ids.length;
  const avail = (tid) => slotCount - (rules.teacherUnavailable[tid] || []).filter((k) => rules.days.includes(k.split("|")[0]) && ids.includes(Number(k.split("|")[1]))).length;
  let best = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const st = makeState(rules, ids, classes, keptEntries);
    const load = {};
    keptEntries.forEach((t) => { if (t.teacherId) load[t.teacherId] = (load[t.teacherId] || 0) + 1; });
    const sessions = [];
    for (const cls of shuffle(classes)) {
      for (const subj of shuffle(subjectPlan)) {
        const blocks = planBlocks(subj);
        let teacherId = "";
        if (subj.teacherIds.length > 0) {
          teacherId = shuffle(subj.teacherIds).sort((a, b) => (load[a] || 0) - (load[b] || 0))[0];
          load[teacherId] = (load[teacherId] || 0) + blocksTotal(blocks);
        }
        const roomType = rules.subjectRoomType[subj.name] || "";
        for (const b of blocks) for (let i = 0; i < b.count; i++) sessions.push({ classId: cls.id, subject: subj.name, teacherId, length: b.periods, roomType });
      }
    }
    // Most constrained first: long blocks, then teachers with the fewest free slots, then heaviest load.
    sessions.sort((a, b) => (b.length - a.length) || ((a.teacherId ? avail(a.teacherId) : 999) - (b.teacherId ? avail(b.teacherId) : 999)) || ((load[b.teacherId] || 0) - (load[a.teacherId] || 0)));

    const failed = [];
    for (const s of sessions) {
      if (!tryPlace(st, s, windows) && !repair(st, s, windows)) failed.push(s);
    }
    const unplaced = failed.map((s) => ({ ...s, ...explain(st, s, windows, nm) }));
    const score = failed.reduce((sum, s) => sum + s.length, 0);
    if (!best || score < best.score) best = { entries: st.placed.flatMap((p) => p.entries), unplaced, teacherLoad: load, score };
    if (score === 0 || Date.now() - start > budgetMs) { best.attempts = attempt + 1; break; }
    best.attempts = attempt + 1;
  }
  best.ms = Date.now() - start;
  return best;
}

/* Pre-flight check: is there enough teacher capacity for the plan? Shown before generating. */
export function capacityReport({ classes, plan, teachersFor, rules, keptEntries }) {
  const ids = activePeriodIds(rules);
  const base = rules.days.length * ids.length;
  const perTeacher = (tid) => {
    const off = (rules.teacherUnavailable[tid] || []).filter((k) => rules.days.includes(k.split("|")[0]) && ids.includes(Number(k.split("|")[1]))).length;
    const kept = keptEntries.filter((e) => e.teacherId === tid).length;
    let cap = base - off - kept;
    if (rules.maxPerDay > 0) cap = Math.min(cap, rules.maxPerDay * rules.days.length - kept);
    return Math.max(0, cap);
  };
  return plan.map((row) => {
    const demand = classes.length * blocksTotal(row.blocks || []);
    const teachers = teachersFor(row.name);
    const supply = teachers.reduce((s, t) => s + perTeacher(t.id), 0);
    return { subject: row.name, demand, supply, teacherCount: teachers.length, ok: demand <= supply && teachers.length > 0 };
  });
}
export { periodLabelOf };
