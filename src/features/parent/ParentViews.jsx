import { useEffect, useState } from "react";
import { CalendarDays, CalendarClock, ChevronRight, FileText, Megaphone, Sparkles, Wallet } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { StatusPill } from "../../components/ui/StatusPill";
import { ASSESSMENT_TERMS, ASSESSMENT_TYPES } from "../../config/academics";
import { activityMatchesStudent, earliestDate } from "../../domain/activities";
import { announcementVisibleTo } from "../../domain/announcements";
import { releaseNotice, releaseState } from "../../domain/reportRelease";
import { useNow } from "../../hooks/useNow";
import { gradeYear, studentYear, studentYearOptions } from "../../domain/students";
import { AnnouncementList } from "../announcements/AnnouncementList";
import { ReportCard } from "../grades/ReportCard";
import { StudentProfileCard } from "./StudentProfileCard";
import { useT } from "../../i18n/LangContext";
import { TRANSLATIONS } from "../../i18n/translations";
import { fmtDate, todayISO } from "../../lib/dates";
import { money } from "../../lib/format";
import { fmtTime } from "../../lib/dates";
import { useTenant } from "../../tenancy/TenantContext";

export function ParentViews({ tab, data, user, setTab }) {
  const { t } = useT();
  const { hasFeature } = useTenant();
  const now = useNow();
  const myKids = data.students.filter((s) => s.parentIds.includes(user.id));
  const [activeKid, setActiveKid] = useState(myKids[0]?.id || "");
  const [profileKid, setProfileKid] = useState(null);
  const [gradeYearFilter, setGradeYearFilter] = useState(null);
  const [gradeTermFilter, setGradeTermFilter] = useState("all");
  const [reportCard, setReportCard] = useState(null); // { student, term, rows }

  useEffect(() => {
    if (!activeKid && myKids[0]) setActiveKid(myKids[0].id);
  }, [myKids, activeKid]);

  if (myKids.length === 0) {
    return <Card title={t("nav.overview")} eyebrow={t("role.parent")}><EmptyState text={t("overview.noStudents")} /></Card>;
  }

  const kid = data.students.find((s) => s.id === activeKid);
  const KidPicker = myKids.length > 1 ? (
    <select value={activeKid} onChange={(e) => setActiveKid(e.target.value)}>
      {myKids.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
    </select>
  ) : null;

  // Attendance rate across a student's whole record.
  const rateFor = (studentId) => {
    const recs = data.attendance.filter((a) => a.studentId === studentId);
    if (recs.length === 0) return null;
    const ok = recs.filter((r) => r.status === "present" || r.status === "late").length;
    return Math.round((ok / recs.length) * 100);
  };

  if (tab === "overview") {
    if (profileKid) {
      const child = data.students.find((s) => s.id === profileKid);
      if (child) return <StudentProfileCard data={data} student={child} onBack={() => setProfileKid(null)} rate={rateFor(child.id)} />;
    }

    /* Notice board = real announcements plus anything actually needing the
       parent's action, computed from their own data (bills, club choices,
       trip responses). Sorted so time-critical things surface first. */
    const notices = [];
    const today = todayISO();

    // Outstanding bills
    (data.bills || []).forEach((b) => {
      if (b.status === "paid") return;
      const child = myKids.find((k) => k.id === b.studentId);
      if (!child) return;
      const overdue = b.dueDate < today;
      notices.push({
        id: `bill-${b.id}`,
        kind: overdue ? "urgent" : "action",
        icon: Wallet,
        title: overdue ? t("notice.paymentOverdue") : t("notice.paymentDue"),
        body: `${b.description} — ${t("notice.amountFor", { amount: money(b.amount), name: child.name })}`,
        meta: t("notice.dueOn", { date: fmtDate(b.dueDate) }),
        sortKey: b.dueDate,
        action: { label: t("notice.goToBilling"), tab: "billing" },
      });
    });

    // Compulsory club not yet confirmed
    const enrollments = data.activityEnrollments || [];
    myKids.forEach((child) => {
      const yr = studentYear(data, child);
      const ecas = (data.activities || []).filter((a) => a.category === "eca" && activityMatchesStudent(a, yr));
      if (ecas.length === 0) return;
      const confirmed = enrollments.some((e) =>
        e.studentId === child.id && e.confirmed && e.status === "joining" && ecas.some((a) => a.id === e.activityId)
      );
      if (confirmed) return;
      const deadline = [...ecas].map((a) => earliestDate(a)).sort()[0];
      notices.push({
        id: `eca-${child.id}`,
        kind: "action",
        icon: Sparkles,
        title: t("notice.clubSelection"),
        body: t("notice.clubSelectionBody", { name: child.name }),
        meta: deadline ? t("notice.dueOn", { date: fmtDate(deadline) }) : "",
        sortKey: deadline || "9999",
        action: { label: t("notice.goToActivities"), tab: "activities" },
      });
    });

    // Trips awaiting a response
    myKids.forEach((child) => {
      const yr = studentYear(data, child);
      (data.activities || []).filter((a) => a.category === "trip" && activityMatchesStudent(a, yr)).forEach((tr) => {
        const answered = enrollments.some((e) => e.studentId === child.id && e.activityId === tr.id && e.confirmed);
        if (answered) return;
        const deadline = earliestDate(tr);
        notices.push({
          id: `trip-${child.id}-${tr.id}`,
          kind: "action",
          icon: CalendarDays,
          title: t("notice.tripPending"),
          body: t("notice.tripBody", { name: child.name, title: tr.title }),
          meta: deadline ? t("notice.dueOn", { date: fmtDate(deadline) }) : "",
          sortKey: deadline || "9999",
          action: { label: t("notice.goToActivities"), tab: "activities" },
        });
      });
    });

    // School announcements addressed to these children
    (data.announcements || [])
      .filter((n) => announcementVisibleTo(data, n, user))
      .forEach((n) => {
        notices.push({
          id: `ann-${n.id}`,
          kind: "info",
          icon: Megaphone,
          title: n.title,
          body: n.body,
          meta: fmtDate(n.date),
          sortKey: n.date,
        });
      });

    const rank = { urgent: 0, action: 1, info: 2 };
    notices.sort((a, b) => (rank[a.kind] - rank[b.kind]) || String(a.sortKey).localeCompare(String(b.sortKey)));

    // Recent attendance for the selected child
    const recent = data.attendance
      .filter((a) => a.studentId === activeKid)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 8);

    return (
      <>
        <div className="sm-grid">
          {myKids.map((k) => {
            const cls = data.classes.find((c) => k.classIds.includes(c.id));
            const r = rateFor(k.id);
            return (
              <button key={k.id} className="sm-card sm-stat-card" onClick={() => setProfileKid(k.id)}>
                <div className="sm-stat-head">
                  <div>
                    <div className="sm-eyebrow">{t("overview.grade", { g: k.grade })}</div>
                    <h3>{k.name}</h3>
                  </div>
                  <span className="sm-avatar sm-avatar-sm" style={{ "--chip": "var(--gold)" }}>
                    {k.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
                  </span>
                </div>
                <div className="sm-subtle" style={{ fontSize: 12.5 }}>
                  {cls ? cls.name : t("overview.classesEnrolled", { n: k.classIds.length })}
                  {r != null && <> · {t("overview.attendanceRate")} <strong style={{ color: r >= 90 ? "var(--sage)" : r >= 75 ? "var(--gold)" : "var(--rust)" }}>{r}%</strong></>}
                </div>
                <span className="sm-stat-link">{t("overview.viewProfile")} <ChevronRight size={13} /></span>
              </button>
            );
          })}
        </div>

        <Card title={t("overview.noticeBoard")} eyebrow={t("role.parent")}>
          {notices.length === 0 ? (
            <EmptyState text={t("overview.noNotices")} />
          ) : (
            <ul className="sm-notice-list">
              {notices.map((n) => {
                const Icon = n.icon;
                return (
                  <li key={n.id} className={`sm-notice sm-notice-${n.kind}`}>
                    <span className="sm-notice-icon"><Icon size={15} /></span>
                    <div className="sm-notice-body">
                      <div className="sm-notice-top">
                        <strong>{n.title}</strong>
                        {n.meta && <span className="sm-subtle" style={{ fontSize: 11.5 }}>{n.meta}</span>}
                      </div>
                      <div className="sm-subtle" style={{ fontSize: 12.5 }}>{n.body}</div>
                      {n.action && (
                        <button className="sm-link-btn" style={{ marginTop: 4 }} onClick={() => setTab(n.action.tab)}>
                          {n.action.label} <ChevronRight size={12} style={{ verticalAlign: "-2px" }} />
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card
          title={t("overview.recentAttendance")}
          eyebrow={kid?.name}
          right={
            <div className="sm-inline-controls">
              {KidPicker}
              <button className="sm-link-btn" onClick={() => setTab("attendance")}>
                {t("nav.attendance")} <ChevronRight size={12} style={{ verticalAlign: "-2px" }} />
              </button>
            </div>
          }
        >
          <table className="sm-table">
            <thead><tr><th>{t("att.date")}</th><th>{t("att.time")}</th><th>{t("att.status")}</th></tr></thead>
            <tbody>
              {recent.map((r) => (
                <tr key={r.id}>
                  <td className="sm-mono">{fmtDate(r.date)}</td>
                  <td className="sm-mono">{fmtTime(r.takenAt)}</td>
                  <td><StatusPill status={r.status} label={TRANSLATIONS.en[`status.${r.status}`] ? t(`status.${r.status}`) : undefined} /></td>
                </tr>
              ))}
              {recent.length === 0 && <tr><td colSpan={3}><EmptyState text={t("att.none")} /></td></tr>}
            </tbody>
          </table>
        </Card>
      </>
    );
  }

  if (tab === "attendance") {
    const records = data.attendance.filter((a) => a.studentId === activeKid).sort((a, b) => b.date.localeCompare(a.date));
    return (
      <Card title={t("att.title", { name: kid?.name })} eyebrow={t("att.eyebrow")} right={KidPicker}>
        <table className="sm-table">
          <thead><tr><th>{t("att.date")}</th><th>{t("att.time")}</th><th>{t("att.status")}</th></tr></thead>
          <tbody>
            {records.map((r) => (
              <tr key={r.id}>
                <td className="sm-mono">{fmtDate(r.date)}</td>
                <td className="sm-mono">{fmtTime(r.takenAt)}</td>
                <td><StatusPill status={r.status} label={TRANSLATIONS.en[`status.${r.status}`] ? t(`status.${r.status}`) : undefined} /></td>
              </tr>
            ))}
            {records.length === 0 && <tr><td colSpan={3}><EmptyState text={t("att.none")} /></td></tr>}
          </tbody>
        </table>
      </Card>
    );
  }

  if (tab === "grades") {
    // Year options run from the year this child joined up to the year they're
    // in now — never a year they haven't reached.
    const yearOpts = studentYearOptions(data, kid);
    const currentYr = studentYear(data, kid);
    const selYear = yearOpts.includes(gradeYearFilter) ? gradeYearFilter : (currentYr ?? yearOpts[yearOpts.length - 1] ?? null);

    const records = (data.grades || [])
      .filter((g) => g.studentId === activeKid)
      .filter((g) => selYear == null || gradeYear(data, g) === selYear)
      .filter((g) => {
        if (gradeTermFilter === "all") return true;
        const a = (data.assessments || []).find((x) => x.id === g.assessmentId);
        return a && a.term === gradeTermFilter;
      })
      .map((g) => ({ g, assessment: (data.assessments || []).find((a) => a.id === g.assessmentId) }))
      .filter((r) => r.assessment)
      .sort((a, b) =>
        (a.assessment.term || "").localeCompare(b.assessment.term || "") ||
        (a.assessment.subject || "").localeCompare(b.assessment.subject || "") ||
        b.g.date.localeCompare(a.g.date)
      );

    // Group by term so a parent can generate a report card per term.
    const byTerm = {};
    records.forEach((r) => {
      const term = r.assessment.term || "—";
      (byTerm[term] = byTerm[term] || []).push(r);
    });
    const terms = ASSESSMENT_TERMS.filter((term) => byTerm[term]);

    const Filters = (
      <div className="sm-inline-controls">
        {KidPicker}
        {yearOpts.length > 1 && (
          <select value={selYear ?? ""} onChange={(e) => setGradeYearFilter(Number(e.target.value))}>
            {yearOpts.map((y) => <option key={y} value={y}>{t("grades.yearLabel", { y })}</option>)}
          </select>
        )}
        <select value={gradeTermFilter} onChange={(e) => setGradeTermFilter(e.target.value)}>
          <option value="all">{t("grades.allTerms")}</option>
          {ASSESSMENT_TERMS.map((tm) => <option key={tm} value={tm}>{tm}</option>)}
        </select>
      </div>
    );

    return (
      <Card title={t("grades.title", { name: kid?.name })} eyebrow={t("grades.eyebrow")} right={Filters}>
        {terms.map((term) => {
          const rows = byTerm[term];
          // Unreleased terms show a notice only — no scores, no report card — until the school's release time.
          const rel = releaseState(data, selYear ?? gradeYear(data, rows[0].g), term, now);
          if (!rel.released) {
            return (
              <div key={term} className="sm-term-block">
                <div className="sm-term-head"><h4>{term}</h4></div>
                <div className="tt-banner" role="status"><CalendarClock size={15} /> {releaseNotice(rel)}</div>
              </div>
            );
          }
          const totalPct = Math.round(rows.reduce((s, r) => s + (r.g.score / r.assessment.max) * 100, 0) / rows.length);
          return (
            <div key={term} className="sm-term-block">
              <div className="sm-term-head">
                <h4>{term}</h4>
                <div className="sm-inline-controls">
                  <span className="sm-subtle">{t("grades.average")}: <strong>{totalPct}%</strong></span>
                  {hasFeature("reportCards") && (
                    <button className="sm-btn-ghost" onClick={() => setReportCard({ student: kid, term, rows })}>
                      <FileText size={14} /> {t("grades.reportCard")}
                    </button>
                  )}
                </div>
              </div>
              <table className="sm-table">
                <thead><tr><th>{t("grades.subject")}</th><th>{t("grades.assessment")}</th><th>{t("grades.type")}</th><th>{t("grades.score")}</th><th>%</th></tr></thead>
                <tbody>
                  {rows.map(({ g, assessment }) => (
                    <tr key={g.id}>
                      <td style={{ fontWeight: 500 }}>{assessment.subject || "—"}</td>
                      <td>{assessment.title}</td>
                      <td><span className={`sm-tag${assessment.type === "exam" ? " sm-tag-exam" : ""}`}>{ASSESSMENT_TYPES[assessment.type]?.short}</span></td>
                      <td className="sm-mono">{g.score}/{assessment.max}</td>
                      <td className="sm-mono">{Math.round((g.score / assessment.max) * 100)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })}
        {records.length === 0 && (
          <EmptyState text={selYear != null ? t("grades.noneForFilter", { y: selYear }) : t("grades.none")} />
        )}
        {reportCard && (
          <ReportCard
            data={data}
            student={reportCard.student}
            term={reportCard.term}
            rows={reportCard.rows}
            onClose={() => setReportCard(null)}
          />
        )}
      </Card>
    );
  }

  if (tab === "announcements") {
    const items = data.announcements.filter((n) => announcementVisibleTo(data, n, user));
    return (
      <Card title={t("ann.title")} eyebrow={t("ann.eyebrow")} right={KidPicker}>
        <AnnouncementList items={items} users={data.users} data={data} />
      </Card>
    );
  }

  return null;
}
