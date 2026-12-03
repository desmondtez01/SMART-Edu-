import { BookOpen, ChevronRight, KeyRound, UserCircle2, Users } from "lucide-react";
import { Card } from "../../../components/ui/Card";
import { EmptyState } from "../../../components/ui/EmptyState";
import { audienceLabel } from "../../../domain/announcements";
import { AttendanceChart } from "../AttendanceChart";
import { fmtDate } from "../../../lib/dates";

export function AdminOverviewTab({ data, setTab }) {
  const teacherCount = data.users.filter((u) => u.role === "teacher").length;
  const parentCount = data.users.filter((u) => u.role === "parent").length;

  // Newest students by enrolment date (falls back to nothing if unset).
  const newStudents = [...data.students]
    .filter((s) => s.enrollmentDate)
    .sort((a, b) => (b.enrollmentDate || "").localeCompare(a.enrollmentDate || ""))
    .slice(0, 5);

  // Latest announcements
  const latestAnns = [...(data.announcements || [])]
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .slice(0, 4);

  // Attendance rate over the last 14 recorded days.
  const att = data.attendance || [];
  const byDate = {};
  att.forEach((r) => {
    const d = (byDate[r.date] = byDate[r.date] || { present: 0, total: 0 });
    d.total++;
    if (r.status === "present" || r.status === "late") d.present++;
  });
  const series = Object.entries(byDate)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-14)
    .map(([date, v]) => ({ date, pct: v.total ? Math.round((v.present / v.total) * 100) : 0, total: v.total }));

  const stats = [
    { id: "students", label: "Students", eyebrow: "Roster size", value: data.students.length, icon: Users },
    { id: "teachers", label: "Teachers", eyebrow: "Staff", value: teacherCount, icon: UserCircle2 },
    { id: "classes", label: "Classes", eyebrow: "Active", value: data.classes.length, icon: BookOpen },
    { id: "parents", label: "Parents", eyebrow: "Families", value: parentCount, icon: KeyRound },
  ];

  return (
    <>
      <div className="sm-grid">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <button key={s.id} className="sm-card sm-stat-card" onClick={() => setTab(s.id)}>
              <div className="sm-stat-head">
                <div>
                  <div className="sm-eyebrow">{s.eyebrow}</div>
                  <h3>{s.label}</h3>
                </div>
                <Icon size={18} strokeWidth={1.75} />
              </div>
              <div className="sm-big-stat">{s.value}</div>
              <span className="sm-stat-link">View {s.label.toLowerCase()} <ChevronRight size={13} /></span>
            </button>
          );
        })}
      </div>

      <Card title="Attendance rate" eyebrow={`Admin · Last ${series.length} recorded day${series.length === 1 ? "" : "s"}`}>
        {series.length < 2 ? (
          <EmptyState text="Not enough attendance recorded yet — the trend appears once teachers have taken the roll on at least two days." />
        ) : (
          <AttendanceChart series={series} />
        )}
      </Card>

      <div className="sm-grid-2">
        <Card
          title="Newest students"
          eyebrow="Admin · Recent enrolments"
          right={<button className="sm-link-btn" onClick={() => setTab("students")}>View all</button>}
        >
          <table className="sm-table">
            <thead><tr><th>Student</th><th>Class</th><th>Enrolled</th></tr></thead>
            <tbody>
              {newStudents.map((s) => {
                const cls = data.classes.find((c) => s.classIds.includes(c.id));
                return (
                  <tr key={s.id}>
                    <td style={{ fontWeight: 500 }}>{s.name}</td>
                    <td>{cls ? `Year ${cls.year} — ${cls.name}` : <span className="sm-subtle">Unassigned</span>}</td>
                    <td className="sm-mono" style={{ fontSize: 12 }}>{fmtDate(s.enrollmentDate)}</td>
                  </tr>
                );
              })}
              {newStudents.length === 0 && <tr><td colSpan={3}><EmptyState text="No students enrolled yet." /></td></tr>}
            </tbody>
          </table>
        </Card>

        <Card
          title="Recent announcements"
          eyebrow="Admin · Notices"
          right={<button className="sm-link-btn" onClick={() => setTab("announcements")}>View all</button>}
        >
          {latestAnns.length === 0 ? (
            <EmptyState text="No announcements posted yet." />
          ) : (
            <ul className="sm-ann-mini">
              {latestAnns.map((n) => {
                const author = data.users.find((u) => u.id === n.authorId);
                return (
                  <li key={n.id}>
                    <div className="sm-ann-mini-head">
                      <strong>{n.title}</strong>
                      <span className="sm-tag">{audienceLabel(data, n.audience)}</span>
                    </div>
                    <div className="sm-subtle" style={{ fontSize: 12.5, margin: "3px 0" }}>{n.body}</div>
                    <div className="sm-subtle" style={{ fontSize: 11 }}>{author?.name || "Unknown"} · {fmtDate(n.date)}</div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
