import { ArrowLeft } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { ACTIVITY_CATEGORIES } from "../../domain/activities";
import { useT } from "../../i18n/LangContext";
import { fmtDate } from "../../lib/dates";
import { money } from "../../lib/format";

/* A read-only profile a parent sees when tapping one of their children on the
   overview: who they are, their class and homeroom teacher, attendance, the
   activities they're signed up to, and anything still owed. */
export function StudentProfileCard({ data, student, onBack, rate }) {
  const { t } = useT();
  const cls = data.classes.find((c) => student.classIds.includes(c.id));
  const homeroom = cls ? data.users.find((u) => u.id === cls.homeroomTeacherId) : null;
  const enrollments = (data.activityEnrollments || []).filter(
    (e) => e.studentId === student.id && e.status === "joining"
  );
  const signedUp = enrollments
    .map((e) => ({ e, activity: (data.activities || []).find((a) => a.id === e.activityId) }))
    .filter((x) => x.activity);
  const owed = (data.bills || []).filter((b) => b.studentId === student.id && b.status !== "paid");
  const owedTotal = owed.reduce((s, b) => s + b.amount, 0);

  const rows = [
    { label: t("sprofile.class"), value: cls ? `${cls.name} · ${t("overview.grade", { g: student.grade })}` : "—" },
    { label: t("sprofile.homeroom"), value: homeroom?.name || "—" },
    { label: t("sprofile.dob"), value: student.dob ? fmtDate(student.dob) : "—" },
    { label: t("sprofile.enrolled"), value: student.enrollmentDate ? fmtDate(student.enrollmentDate) : "—" },
  ];

  return (
    <>
      <div style={{ marginBottom: 14 }}>
        <button className="sm-btn-ghost" onClick={onBack}><ArrowLeft size={15} /> {t("sprofile.back")}</button>
      </div>

      <Card title={t("sprofile.details")} eyebrow={t("role.parent")}>
        <div className="sm-profile-head">
          <div className="sm-avatar" style={{ "--chip": "var(--gold)" }}>
            {student.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: 17 }}>{student.name}</div>
            <div className="sm-subtle" style={{ fontSize: 12.5 }}>{cls ? cls.name : "—"}</div>
          </div>
          {rate != null && (
            <div className="sm-profile-rate">
              <span className="sm-subtle" style={{ fontSize: 11 }}>{t("overview.attendanceRate")}</span>
              <strong style={{ color: rate >= 90 ? "var(--sage)" : rate >= 75 ? "var(--gold)" : "var(--rust)" }}>{rate}%</strong>
            </div>
          )}
        </div>
        <table className="sm-table">
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <td className="sm-subtle" style={{ width: 170 }}>{r.label}</td>
                <td style={{ fontWeight: 500 }}>{r.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <div className="sm-grid-2">
        <Card title={t("sprofile.activities")} eyebrow={t("nav.activities")}>
          {signedUp.length === 0 ? (
            <EmptyState text={t("sprofile.noActivities")} />
          ) : (
            <ul className="sm-mini-list">
              {signedUp.map(({ e, activity }) => (
                <li key={e.id}>
                  <span>
                    {activity.title}
                    <span className="sm-subtle" style={{ fontSize: 11.5 }}> · {ACTIVITY_CATEGORIES[activity.category]?.short || activity.category}</span>
                  </span>
                  <span className="sm-tag">{e.confirmed ? t("act.confirmed") : "—"}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title={t("sprofile.outstanding")} eyebrow={t("nav.billing")}>
          {owed.length === 0 ? (
            <div className="sm-big-stat" style={{ color: "var(--sage)" }}>{money(0)}</div>
          ) : (
            <>
              <div className="sm-big-stat" style={{ color: "var(--rust)" }}>{money(owedTotal)}</div>
              <ul className="sm-mini-list">
                {owed.map((b) => (
                  <li key={b.id}>
                    <span>{b.description}</span>
                    <span className="sm-mono">{money(b.amount)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>
    </>
  );
}
