import { useEffect, useState } from "react";
import { CheckCircle2, CircleDot, Clock } from "lucide-react";
import { EmptyState } from "../../components/ui/EmptyState";
import { PERIODS } from "../../config/academics";
import { periodEnd, periodStart, todayDayName } from "../../domain/schedule";

/* Today's lessons for one teacher, with the current lesson highlighted and the
   next one called out. Re-checks the clock every 30s so "up next" stays honest
   without the teacher having to reload. */
export function TeacherDayTimetable({ data, user, onGoToTimetable }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  const dayName = todayDayName(now);
  const minutesNow = now.getHours() * 60 + now.getMinutes();

  const lessons = (data.timetable || [])
    .filter((e) => e.teacherId === user.id && e.day === dayName)
    .map((e) => {
      const period = PERIODS.find((p) => p.id === e.periodId);
      const cls = data.classes.find((c) => c.id === e.classId);
      return { e, period, cls, start: periodStart(period), end: periodEnd(period) };
    })
    .filter((l) => l.period)
    .sort((a, b) => (a.start ?? 0) - (b.start ?? 0));

  // Merge back-to-back periods of the same class+subject into one block, so a
  // double period reads as a single 90-minute lesson rather than two rows.
  const blocks = [];
  lessons.forEach((l) => {
    const prev = blocks[blocks.length - 1];
    if (prev && prev.e.classId === l.e.classId && prev.e.subject === l.e.subject && prev.endId + 1 === l.e.periodId) {
      prev.end = l.end;
      prev.endId = l.e.periodId;
      prev.count += 1;
    } else {
      blocks.push({ ...l, endId: l.e.periodId, count: 1 });
    }
  });

  const current = blocks.find((b) => b.start != null && b.end != null && minutesNow >= b.start && minutesNow < b.end);
  const next = blocks.find((b) => b.start != null && b.start > minutesNow);
  const fmtMins = (m) => m == null ? "" : `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const untilNext = next && next.start != null ? next.start - minutesNow : null;

  if (!dayName) {
    return <EmptyState text="No lessons today — enjoy the weekend." />;
  }

  return (
    <>
      {next ? (
        <div className="sm-next-class">
          <span className="sm-next-icon"><Clock size={16} /></span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="sm-eyebrow" style={{ marginBottom: 1 }}>
              Up next{untilNext != null && untilNext <= 60 ? ` · in ${untilNext} min` : ""}
            </div>
            <strong>{next.e.subject}</strong>
            <span className="sm-subtle"> · {next.cls?.name || "—"} · {fmtMins(next.start)}–{fmtMins(next.end)}</span>
          </div>
        </div>
      ) : current ? (
        <div className="sm-next-class" style={{ borderColor: "var(--sage)", background: "rgba(92,122,94,0.07)" }}>
          <span className="sm-next-icon" style={{ color: "var(--sage)" }}><CircleDot size={16} /></span>
          <div>
            <div className="sm-eyebrow" style={{ marginBottom: 1 }}>In progress</div>
            <strong>{current.e.subject}</strong>
            <span className="sm-subtle"> · {current.cls?.name || "—"}</span>
          </div>
        </div>
      ) : blocks.length > 0 ? (
        <div className="sm-next-class" style={{ borderColor: "var(--line)", background: "var(--paper)" }}>
          <span className="sm-next-icon" style={{ color: "var(--ink-soft)" }}><CheckCircle2 size={16} /></span>
          <div><strong>That's your last lesson done for today.</strong></div>
        </div>
      ) : null}

      {blocks.length === 0 ? (
        <EmptyState text="No lessons scheduled for you today." />
      ) : (
        <ul className="sm-day-list">
          {blocks.map((b) => {
            const isNow = current && current.e.id === b.e.id;
            const isNext = next && next.e.id === b.e.id;
            const done = b.end != null && minutesNow >= b.end;
            return (
              <li key={b.e.id} className={`sm-day-row${isNow ? " is-now" : ""}${isNext ? " is-next" : ""}${done ? " is-done" : ""}`}>
                <span className="sm-day-time sm-mono">{fmtMins(b.start)}<span className="sm-subtle"> –{fmtMins(b.end)}</span></span>
                <span className="sm-day-main">
                  <strong>{b.e.subject}</strong>
                  <span className="sm-subtle"> · {b.cls?.name || "—"}</span>
                  {b.count > 1 && <span className="sm-tag" style={{ marginLeft: 6 }}>Double</span>}
                </span>
                {isNow && <span className="sm-tag sm-tag-now">Now</span>}
                {isNext && <span className="sm-tag sm-tag-exam">Next</span>}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
