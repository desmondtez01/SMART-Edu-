import { useMemo, useState } from "react";
import { CalendarClock, CheckCircle2, Lock } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { ASSESSMENT_TERMS } from "../../config/academics";
import { RELEASE_MODES, clearRelease, fromLocalInput, releaseState, setRelease, toLocalInput } from "../../domain/reportRelease";
import { useNow } from "../../hooks/useNow";

/* Manager / Admin: when do parents see each term's results and report cards? Saved per school, per year level + term.
   Staff always see everything; parents see a "Scheduled for release on …" notice until the time arrives. */
export function ReportReleaseCard({ data, persist, user }) {
  const now = useNow();
  const levels = useMemo(() => {
    const set = new Set([...(data.classes || []).map((c) => c.year), ...(data.grades || []).map((g) => g.year)].filter((y) => y != null));
    return [...set].sort((a, b) => a - b);
  }, [data.classes, data.grades]);
  const [scope, setScope] = useState("all");
  const targets = scope === "all" ? levels : [Number(scope)];
  const [drafts, setDrafts] = useState({}); // term -> local datetime string while typing

  const apply = (term, mode, localValue) => {
    let next = data;
    for (const y of targets) {
      if (mode === "unset") next = clearRelease(next, y, term);
      else next = setRelease(next, { year: y, term, mode, releaseAt: fromLocalInput(localValue) }, user);
    }
    persist(next);
  };

  const rowInfo = (term) => {
    const states = targets.map((y) => releaseState(data, y, term, now));
    const modes = new Set(states.map((s) => s.rec?.mode || "unset"));
    const first = states[0];
    const mixed = modes.size > 1 || new Set(states.map((s) => s.releaseAt)).size > 1;
    return { mode: mixed ? "mixed" : (first?.rec?.mode || "unset"), releaseAt: mixed ? "" : first?.releaseAt || first?.rec?.releaseAt || "", released: states.filter((s) => s.released).length, total: states.length, mixed };
  };

  return (
    <Card title="Report card release" eyebrow="Manager / Admin · When parents can see results"
      right={levels.length > 0 && (
        <select value={scope} onChange={(e) => { setScope(e.target.value); setDrafts({}); }} aria-label="Year level">
          <option value="all">All year levels</option>
          {levels.map((y) => <option key={y} value={y}>Year {y}</option>)}
        </select>
      )}>
      <p className="sm-subtle" style={{ marginTop: 0 }}>Choose when each term's results and report cards become visible to parents. Until then parents see only “Scheduled for release on …”; staff keep full access. Terms with no setting are visible as soon as results are entered. Released terms stay available to parents as history.</p>
      {levels.length === 0 ? <p className="sm-subtle">Add classes first.</p> : (
        <div className="rel-list">
          {ASSESSMENT_TERMS.map((term) => {
            const info = rowInfo(term);
            const local = drafts[term] ?? toLocalInput(info.releaseAt);
            const mode = info.mode;
            return (
              <div key={term} className="rel-row">
                <strong>{term}</strong>
                <select value={mode === "mixed" ? "" : mode} aria-label={`${term} release mode`}
                  onChange={(e) => apply(term, e.target.value, local)}>
                  {mode === "mixed" && <option value="">Mixed — choose to apply to all</option>}
                  <option value="unset">No setting (visible when entered)</option>
                  <option value="now">{RELEASE_MODES.now}</option>
                  <option value="scheduled">{RELEASE_MODES.scheduled}</option>
                  <option value="hold">{RELEASE_MODES.hold}</option>
                </select>
                <input type="datetime-local" value={local} disabled={mode !== "scheduled" && mode !== "hold"} aria-label={`${term} release date and time`}
                  onChange={(e) => setDrafts({ ...drafts, [term]: e.target.value })}
                  onBlur={() => { if (drafts[term]) apply(term, "scheduled", drafts[term]); }} />
                <span className={`rel-state ${info.released === info.total ? "is-open" : "is-closed"}`}>
                  {info.released === info.total ? <><CheckCircle2 size={13} /> Released</> : info.released === 0 ? <>{info.mode === "scheduled" ? <CalendarClock size={13} /> : <Lock size={13} />} {info.mode === "scheduled" ? "Scheduled" : "Held"}</> : <>{info.released}/{info.total} released</>}
                </span>
              </div>
            );
          })}
        </div>
      )}
      <p className="sm-subtle" style={{ marginBottom: 0 }}>To schedule: set “Hold” or “Schedule”, pick the date and time, then click outside the box to save. Times use this device's clock. When a new academic year opens, release settings reset.</p>
    </Card>
  );
}
