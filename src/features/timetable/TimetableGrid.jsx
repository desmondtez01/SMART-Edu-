import { AlertTriangle, Clock, Lock, Plus } from "lucide-react";
import { PERIODS } from "../../config/academics";
import { subjectHue } from "../../domain/timetableRules";

/* One week grid, shared by the Class / Teacher / Room views and the print sheets.
   Cells hold 0..n lessons (more than one means a clash in this view and is flagged red). */
export function TimetableGrid({
  days, periods = PERIODS, entriesAt, describe, issuesFor, shade, onCell, onDropLesson, targetState, flash, readOnly = false, compact = false,
}) {
  const hide = new Set(periods.filter((p) => p.hidden).map((p) => p.id));
  return (
    <div className={`tt-scroll ${compact ? "is-compact" : ""}`}>
      <table className="tt-grid">
        <thead>
          <tr><th className="tt-corner">Period</th>{days.map((d) => <th key={d}>{d}</th>)}</tr>
        </thead>
        <tbody>
          {periods.filter((p) => !hide.has(p.id)).map((p) =>
            p.isBreak ? (
              <tr key={p.id} className="tt-break"><td colSpan={days.length + 1}><Clock size={11} /> {p.label} · {p.time}</td></tr>
            ) : (
              <tr key={p.id}>
                <th scope="row" className="tt-period"><span>{p.label}</span><small>{p.time}</small></th>
                {days.map((d) => {
                  const list = entriesAt(d, p.id);
                  const issues = list.flatMap((e) => issuesFor(e));
                  const clash = list.length > 1 || issues.some((i) => i.severity === "error");
                  const shaded = shade?.(d, p.id);
                  const target = targetState?.(d, p.id); // "ok" | "bad" | undefined
                  const isFlash = flash && flash.day === d && flash.periodId === p.id;
                  return (
                    <td
                      key={d}
                      className={`tt-cell ${clash ? "has-error" : issues.length ? "has-warn" : ""} ${shaded ? "is-shaded" : ""} ${target ? `is-target-${target}` : ""} ${isFlash ? "is-flash" : ""} ${readOnly ? "is-static" : ""}`}
                      tabIndex={readOnly ? undefined : 0}
                      onClick={() => !readOnly && onCell?.(d, p.id, list)}
                      onKeyDown={(e) => { if (!readOnly && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onCell?.(d, p.id, list); } }}
                      onDragOver={(e) => { if (onDropLesson) e.preventDefault(); }}
                      onDrop={(e) => { const id = e.dataTransfer?.getData("text/tt-lesson"); if (id && onDropLesson) { e.preventDefault(); onDropLesson(id, d, p.id); } }}
                      title={issues.length ? issues.map((i) => i.message).join("\n") : shaded || undefined}
                      aria-label={`${d} ${p.label}${list.length ? `: ${list.map((e) => e.subject).join(", ")}` : ": empty"}${clash ? ", conflict" : ""}`}
                    >
                      {list.map((e) => {
                        const info = describe(e);
                        return (
                          <div
                            key={e.id}
                            className={`tt-lesson ${e.locked ? "is-locked" : ""}`}
                            style={{ "--hue": subjectHue(e.subject) }}
                            draggable={!readOnly && !e.locked && !!onDropLesson}
                            onDragStart={(ev) => ev.dataTransfer.setData("text/tt-lesson", e.id)}
                          >
                            <strong>{e.subject}</strong>
                            {info.line1 && <span>{info.line1}</span>}
                            {info.line2 && <span className="tt-room">{info.line2}</span>}
                            {(e.locked || issuesFor(e).length > 0) && (
                              <i className="tt-flags">
                                {e.locked && <Lock size={10} aria-label="Locked" />}
                                {issuesFor(e).length > 0 && <AlertTriangle size={10} aria-label="Conflict" />}
                              </i>
                            )}
                          </div>
                        );
                      })}
                      {list.length === 0 && (shaded ? <span className="tt-off">{shaded}</span> : !readOnly && <span className="tt-add"><Plus size={12} /></span>)}
                    </td>
                  );
                })}
              </tr>
            )
          )}
        </tbody>
      </table>
    </div>
  );
}
