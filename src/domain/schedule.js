import { DAYS } from "../config/academics";

/* Period times are stored as "8:00 – 8:45" (24-hour, en-dash separated).
   These turn them into minutes-since-midnight so we can work out which lesson
   is running now and which one is coming next. */
export function parseClock(s) {
  const m = String(s || "").trim().match(/(\d{1,2}):(\d{2})/);
  return m ? parseInt(m[1], 10) * 60 + parseInt(m[2], 10) : null;
}

export function periodStart(period) {
  return parseClock(String(period?.time || "").split("–")[0]);
}

export function periodEnd(period) {
  const parts = String(period?.time || "").split("–");
  return parseClock(parts[1]);
}

/* Today's weekday as the timetable labels it ("Mon".."Fri"), or null at weekends. */
export function todayDayName(now = new Date()) {
  const dow = now.getDay(); // 0 = Sunday
  return dow >= 1 && dow <= 5 ? DAYS[dow - 1] : null;
}
