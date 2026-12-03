import { useEffect } from "react";
import { useTenant } from "../../tenancy/TenantContext";
import { Printer, School, X } from "lucide-react";
import { ACTIVITY_CATEGORIES, datesLabel, termsLabel, yearsLabel } from "../../domain/activities";

export function ActivityRosterPrint({ data, activity, category, roster, onClose }) {
  const { schoolName } = useTenant();
  const today = new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  const categoryLabel = ACTIVITY_CATEGORIES[category]?.label || "Activity";

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="sm-report-overlay" onClick={onClose}>
      <div className="sm-report-shell" onClick={(e) => e.stopPropagation()}>
        <div className="sm-report-actions">
          <button className="sm-btn-ghost" onClick={onClose}><X size={15} /> Close</button>
          <button className="sm-btn" onClick={() => window.print()}>
            <Printer size={15} /> Print / Save as PDF
          </button>
        </div>

        <div className="sm-report">
          <header className="sm-report-head">
            <div className="sm-report-crest"><School size={26} strokeWidth={1.5} /></div>
            <h1>{schoolName}</h1>
            <div className="sm-report-sub">{categoryLabel} — Student List</div>
          </header>

          <div className="sm-report-meta">
            <div><span>Activity</span><strong>{activity.title}</strong></div>
            <div><span>Eligibility</span><strong>{yearsLabel(activity)}</strong></div>
            <div><span>Term</span><strong>{termsLabel(activity)}</strong></div>
            <div><span>Date(s)</span><strong>{datesLabel(activity)}</strong></div>
            <div><span>Date printed</span><strong>{today}</strong></div>
            <div><span>Students joining</span><strong>{roster.length}</strong></div>
          </div>

          <table className="sm-report-table">
            <thead>
              <tr>
                <th>#</th><th>Student</th><th>Guardian</th><th className="c">Confirmed</th>
              </tr>
            </thead>
            <tbody>
              {roster.map(({ student: s, enr }, i) => {
                const guardian = s.parentIds.map((pid) => data.users.find((u) => u.id === pid)?.name).filter(Boolean).join(", ") || "—";
                return (
                  <tr key={s.id}>
                    <td className="c mono">{i + 1}</td>
                    <td>{s.name}</td>
                    <td>{guardian}</td>
                    <td className="c">{enr?.confirmed ? "Yes" : "No"}</td>
                  </tr>
                );
              })}
              {roster.length === 0 && (
                <tr><td colSpan={4} style={{ textAlign: "center", padding: 20 }}>No students have joined yet.</td></tr>
              )}
            </tbody>
          </table>

          <p className="sm-report-note">This list reflects students who have responded "Joining" as of the print date.</p>
        </div>
      </div>
    </div>
  );
}
