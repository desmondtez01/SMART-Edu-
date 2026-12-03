import { ArrowLeft, ArrowRightLeft, Lock, Trash2 } from "lucide-react";
import { useDeleteGuard } from "../../components/DeleteGuard";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { CHANGE_TYPES, pendingRequestFor } from "../../domain/changeRequests";
import { PendingRequestNote } from "./PendingRequestNote";
import { fmtDate } from "../../lib/dates";

export function AdminStudentDetail({ data, student, parents, onBack, onRequestChange, onCancelRequest, onRemove }) {
  const { requestDelete } = useDeleteGuard();
  const s = student;
  const cls = data.classes.find((c) => s.classIds.includes(c.id));
  const homeroom = cls ? data.users.find((u) => u.id === cls.homeroomTeacherId) : null;
  const linked = parents.filter((p) => s.parentIds.includes(p.id));
  const rate = (() => {
    const recs = data.attendance.filter((a) => a.studentId === s.id);
    if (!recs.length) return null;
    return Math.round((recs.filter((r) => r.status === "present" || r.status === "late").length / recs.length) * 100);
  })();
  const resultCount = (data.grades || []).filter((g) => g.studentId === s.id).length;
  const classReq = pendingRequestFor(data, s.id, "class");
  const guardianReq = pendingRequestFor(data, s.id, "guardian");

  const rows = [
    { label: "Full name", value: s.name },
    { label: "Gender", value: s.gender ? <span style={{ textTransform: "capitalize" }}>{s.gender}</span> : "—" },
    { label: "Nationality", value: s.nationality || "—" },
    { label: "Date of birth", value: s.dob ? fmtDate(s.dob) : "—" },
    { label: "Student email", value: s.email || "—" },
    { label: "Class", value: cls ? `${cls.name} · Year ${cls.year}` : "Unassigned" },
    { label: "Homeroom teacher", value: homeroom?.name || "—" },
    { label: "Enrolled", value: s.enrollmentDate ? fmtDate(s.enrollmentDate) : "—" },
    { label: "Joined at", value: s.enrollmentYear ? `Year ${s.enrollmentYear}` : "—" },
    { label: "Attendance", value: rate == null ? "No records yet" : `${rate}%` },
    { label: "Results on file", value: `${resultCount}` },
  ];

  return (
    <>
      <div style={{ marginBottom: 14 }}>
        <button className="sm-btn-ghost" onClick={onBack}><ArrowLeft size={15} /> Back to students</button>
      </div>

      <Card
        title="Student record"
        eyebrow="Admin · Roster"
        right={<button className="sm-btn-ghost" style={{ color: "var(--rust)", borderColor: "var(--rust)" }} onClick={() => requestDelete({ label: `student "${s.name}"`, detail: "their attendance, grades, and billing records will remain but no longer be linked to an active student", onConfirm: onRemove })}><Trash2 size={14} /> Remove student</button>}
      >
        <div className="sm-profile-head">
          <div className="sm-avatar" style={{ "--chip": "var(--gold)" }}>
            {s.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: 17 }}>{s.name}</div>
            <div className="sm-subtle" style={{ fontSize: 12.5 }}>{cls ? `${cls.name} · Year ${cls.year}` : "Unassigned"}{s.nationality ? ` · ${s.nationality}` : ""}</div>
          </div>
        </div>
        <table className="sm-table">
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <td className="sm-subtle" style={{ width: 180 }}>{r.label}</td>
                <td style={{ fontWeight: 500 }}>{r.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <div className="sm-grid-2">
        <Card
          title="Class placement"
          eyebrow="Admin · Locked"
          right={
            !classReq && (
              <button className="sm-btn-ghost" onClick={() => onRequestChange("class")}>
                <ArrowRightLeft size={14} /> Request change
              </button>
            )
          }
        >
          <div className="sm-locked-value">
            <Lock size={14} />
            <strong>{cls ? `${cls.name} · Year ${cls.year}` : "Unassigned"}</strong>
          </div>
          {classReq ? (
            <PendingRequestNote data={data} req={classReq} onCancel={() => onCancelRequest(classReq.id)} />
          ) : (
            <p className="sm-subtle" style={{ fontSize: 12, marginTop: 10 }}>{CHANGE_TYPES.class.why}</p>
          )}
        </Card>

        <Card
          title="Linked guardians"
          eyebrow="Admin · Locked"
          right={
            !guardianReq && (
              <button className="sm-btn-ghost" onClick={() => onRequestChange("guardian")}>
                <ArrowRightLeft size={14} /> Request change
              </button>
            )
          }
        >
          {linked.length > 0 ? (
            <ul className="sm-mini-list">
              {linked.map((p) => (
                <li key={p.id}>
                  <span>
                    <Lock size={12} style={{ verticalAlign: "-1px", marginRight: 5, color: "var(--ink-soft)" }} />
                    {p.name}
                    {p.relationship && <span className="sm-subtle" style={{ fontSize: 11.5 }}> · {p.relationship}</span>}
                    <div className="sm-subtle" style={{ fontSize: 11.5, marginLeft: 17 }}>{p.email || p.username}{p.phone ? ` · ${p.phone}` : ""}</div>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState text="No guardian linked to this student." />
          )}
          {guardianReq ? (
            <PendingRequestNote data={data} req={guardianReq} onCancel={() => onCancelRequest(guardianReq.id)} />
          ) : (
            <p className="sm-subtle" style={{ fontSize: 12, marginTop: 10 }}>{CHANGE_TYPES.guardian.why}</p>
          )}
        </Card>
      </div>
    </>
  );
}
