import { useState } from "react";
import { AlertTriangle, CheckCircle2, Eye, XCircle } from "lucide-react";
import { Card } from "../../components/ui/Card";

const FILTERS = [["all", "All"], ["error", "Clashes"], ["warn", "Warnings"], ["unmet", "Unmet targets"]];
const isUnmet = (i) => i.kind === "unmet" || i.kind === "empty";

/* Every problem in the current timetable, why it matters, and how to fix it. "Show" jumps to the lesson in the grid. */
export function TimetableDiagnostics({ issues, onShow }) {
  const [filter, setFilter] = useState("all");
  const shown = issues.filter((i) => filter === "all" || (filter === "unmet" ? isUnmet(i) : filter === "warn" ? i.severity === "warn" && !isUnmet(i) : i.severity === "error"));
  const errors = issues.filter((i) => i.severity === "error").length;
  return (
    <Card title="Conflicts & diagnostics" eyebrow="Checked live as you edit">
      <div className="tt-summary" role="status">
        {issues.length === 0
          ? <span className="tt-ok-msg"><CheckCircle2 size={15} /> No conflicts. Every lesson fits and all weekly targets are met.</span>
          : <span className={errors ? "tt-bad-msg" : "tt-warn-msg"}>{errors ? <XCircle size={15} /> : <AlertTriangle size={15} />} {errors} clash{errors === 1 ? "" : "es"} · {issues.length - errors} warning{issues.length - errors === 1 ? "" : "s"}</span>}
      </div>
      <div className="sm-inline-controls" role="group" aria-label="Filter" style={{ margin: "10px 0" }}>
        {FILTERS.map(([id, label]) => <button key={id} type="button" className={filter === id ? "sm-btn" : "sm-btn-ghost"} onClick={() => setFilter(id)}>{label}</button>)}
      </div>
      <ul className="tt-issues">
        {shown.map((i) => (
          <li key={i.id} className={`tt-issue is-${i.severity}`}>
            {i.severity === "error" ? <XCircle size={16} /> : <AlertTriangle size={16} />}
            <div>
              <div>{i.message}</div>
              <div className="sm-subtle"><strong>Fix:</strong> {i.fix}</div>
            </div>
            {(i.entryIds.length > 0 || i.classIds.length > 0) && <button type="button" className="sm-btn-ghost" onClick={() => onShow(i)}><Eye size={13} /> Show</button>}
          </li>
        ))}
        {shown.length === 0 && issues.length > 0 && <li className="sm-subtle">Nothing in this filter.</li>}
      </ul>
    </Card>
  );
}
