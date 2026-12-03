import { useState } from "react";
import { Search } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { ALL_ACTIVITY_YEARS } from "../../domain/activities";
import { fmtDate } from "../../lib/dates";

/* Read-only roster for the manager — search and filter, no edit or delete
   controls. Student records themselves stay owned by Admin (and guardian/
   class changes route through the manager's own Approvals queue anyway). */
export function ManagerStudentsView({ data }) {
  const [q, setQ] = useState("");
  const [yearFilter, setYearFilter] = useState("all");

  const rows = data.students
    .map((s) => {
      const cls = data.classes.find((c) => s.classIds.includes(c.id));
      const guardians = s.parentIds.map((pid) => data.users.find((u) => u.id === pid)?.name).filter(Boolean);
      return { s, cls, guardians };
    })
    .filter(({ s, cls, guardians }) => {
      if (yearFilter !== "all" && cls?.year !== Number(yearFilter)) return false;
      if (!q.trim()) return true;
      const hay = [s.name, cls?.name || "", ...guardians].join(" ").toLowerCase();
      return hay.includes(q.trim().toLowerCase());
    })
    .sort((a, b) => a.s.name.localeCompare(b.s.name));

  return (
    <Card title="Students" eyebrow="Manager · Roster (read-only)">
      <p className="sm-subtle" style={{ marginTop: -4, marginBottom: 12 }}>
        For oversight — student records are managed by Admin, and guardian/class changes still come to you through Approvals.
      </p>
      <div className="sm-filter-row">
        <div className="sm-input-icon" style={{ maxWidth: 320 }}>
          <Search size={15} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by student, class or guardian…" />
        </div>
        <label className="sm-filter-field">
          <span>Year</span>
          <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
            <option value="all">All years</option>
            {ALL_ACTIVITY_YEARS.map((y) => <option key={y} value={y}>Year {y}</option>)}
          </select>
        </label>
        <span className="sm-subtle" style={{ marginLeft: "auto" }}>{rows.length} of {data.students.length} students</span>
      </div>
      <table className="sm-table">
        <thead><tr><th>Name</th><th>Class</th><th>Nationality</th><th>Guardian(s)</th><th>Enrolled</th></tr></thead>
        <tbody>
          {rows.map(({ s, cls, guardians }) => (
            <tr key={s.id}>
              <td>{s.name}</td>
              <td>{cls ? `Year ${cls.year} — ${cls.name}` : <span className="sm-subtle">Unassigned</span>}</td>
              <td>{s.nationality || <span className="sm-subtle">—</span>}</td>
              <td>{guardians.length ? guardians.join(", ") : <span className="sm-subtle">None linked</span>}</td>
              <td className="sm-mono">{s.enrollmentDate ? fmtDate(s.enrollmentDate) : "—"}</td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={5}><EmptyState text="No students match." /></td></tr>}
        </tbody>
      </table>
    </Card>
  );
}
