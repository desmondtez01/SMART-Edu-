import { DAYS, PERIODS } from "../config/academics";

/* School-level timetable rules. Stored in the school's own dataset as one record of the `settings`
   collection ({ id: "timetable-rules", rules }), so they are scoped to the active schoolId like everything
   else and travel with exports/migrations. */

export const RULES_ID = "timetable-rules";

export const DEFAULT_RULES = {
  days: [...DAYS],            // working days (subset of Mon–Fri)
  disabledPeriods: [],        // teaching period ids not used by this school
  maxConsecutive: 0,          // max back-to-back periods per teacher (0 = no limit)
  maxPerDay: 0,               // max teaching periods per teacher per day (0 = no limit)
  maxSameSubjectPerDay: 2,    // max sessions of one subject per class per day (0 = no limit)
  teacherUnavailable: {},     // { teacherId: ["Mon|3", …] } time-off / unavailable slots
  rooms: [],                  // [{ id, name, type: "room" | "lab" }]
  subjectRoomType: {},        // { "Science": "lab" } → subject needs a free room of that type
};

export function getRules(data) {
  const saved = (data.settings || []).find((s) => s.id === RULES_ID)?.rules || {};
  return {
    ...DEFAULT_RULES, ...saved,
    days: (saved.days?.length ? saved.days : DEFAULT_RULES.days).filter((d) => DAYS.includes(d)),
    teacherUnavailable: saved.teacherUnavailable || {}, rooms: saved.rooms || [], subjectRoomType: saved.subjectRoomType || {},
    disabledPeriods: saved.disabledPeriods || [],
  };
}

/** Immutable write of the rules record into the dataset. */
export function withRules(data, rules) {
  const rec = { id: RULES_ID, rules };
  return { ...data, settings: [...(data.settings || []).filter((s) => s.id !== RULES_ID), rec] };
}

export const slotKey = (day, periodId) => `${day}|${periodId}`;

/** Teaching period ids in use, in order (breaks and disabled periods removed). */
export const activePeriodIds = (rules) => PERIODS.filter((p) => !p.isBreak && !rules.disabledPeriods.includes(p.id)).map((p) => p.id);

/** Contiguous windows of `len` periods with no break or disabled period between them. */
export function windowsOfLength(len, ids) {
  const res = [];
  for (let i = 0; i + len <= ids.length; i++) {
    const seq = ids.slice(i, i + len);
    if (seq.every((id, k) => k === 0 || id === seq[k - 1] + 1)) res.push(seq);
  }
  return res;
}

export const longestRun = (ids) => {
  let best = ids.length ? 1 : 0, run = 1;
  for (let i = 1; i < ids.length; i++) { run = ids[i] === ids[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run); }
  return best;
};

/** Longest back-to-back run inside a set of period ids. */
export const longestConsecutive = (periodIds) => longestRun([...new Set(periodIds)].sort((a, b) => a - b));

export const periodLabelOf = (id) => PERIODS.find((p) => p.id === id)?.label || `Period ${id}`;
export const roomName = (rules, id) => rules.rooms.find((r) => r.id === id)?.name || "";

/** Short colour for a subject so a grid can be scanned at a glance (stable per name). */
export function subjectHue(name) {
  let h = 0;
  for (const ch of String(name || "")) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}
