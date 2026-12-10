import { useEffect, useState } from "react";
import { CalendarCheck, Check, CheckCircle2, ChevronRight, GraduationCap, Plus, ShieldCheck, X } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { ASSESSMENT_TERMS, ASSESSMENT_TYPES } from "../../config/academics";
import { announcementVisibleTo, audienceLabel } from "../../domain/announcements";
import { isTermOpen, termStatus } from "../../domain/assessments";
import { AnnouncementList } from "../announcements/AnnouncementList";
import { AdminGradesView } from "../grades/AdminGradesView";
import { TeacherDayTimetable } from "./TeacherDayTimetable";
import { fmtDate, todayISO } from "../../lib/dates";
import { uid } from "../../lib/ids";

export function TeacherViews({ tab, data, persist, user, setTab }) {
  const myClasses = data.classes.filter((c) => c.homeroomTeacherId === user.id);
  const [activeClass, setActiveClass] = useState(myClasses[0]?.id || "");
  const [attDate, setAttDate] = useState(todayISO());
  const [newAnn, setNewAnn] = useState({ title: "", body: "" });

  useEffect(() => {
    if (!activeClass && myClasses[0]) setActiveClass(myClasses[0].id);
  }, [myClasses, activeClass]);

  const rosterFor = (classId) => data.students.filter((s) => s.classIds.includes(classId));

  const setAttendance = (studentId, status) => {
    const existing = data.attendance.find((a) => a.studentId === studentId && a.classId === activeClass && a.date === attDate);
    let next;
    if (existing) {
      next = data.attendance.map((a) => (a.id === existing.id ? { ...a, status, takenAt: new Date().toISOString(), takenBy: user.id } : a));
    } else {
      next = [...data.attendance, { id: uid("a"), studentId, classId: activeClass, date: attDate, status, takenAt: new Date().toISOString(), takenBy: user.id }];
    }
    persist({ ...data, attendance: next });
  };

  const [gradeAssessId, setGradeAssessId] = useState("");
  const [scoreDraft, setScoreDraft] = useState({}); // studentId -> string score
  const [savedFlash, setSavedFlash] = useState(false);

  const loadScoreDraft = (classId, assessmentId) => {
    const draft = {};
    (data.grades || []).forEach((g) => {
      if (g.classId === classId && g.assessmentId === assessmentId) draft[g.studentId] = String(g.score);
    });
    setScoreDraft(draft);
  };

  const saveScores = (assessment, roster) => {
    if (!assessment) return;
    if (termStatus(data.termDates, assessment.term, todayISO()) === "closed") return; // belt-and-braces — UI already hides this path
    // Stamp the year level the class is in, so results stay filed under the
    // year the student actually sat them — even after they move up.
    const classYear = data.classes.find((c) => c.id === activeClass)?.year ?? null;
    const others = (data.grades || []).filter((g) => !(g.classId === activeClass && g.assessmentId === assessment.id));
    const entries = [];
    roster.forEach((s) => {
      const raw = scoreDraft[s.id];
      if (raw === undefined || raw === "") return; // blank = not graded, skip
      let score = Number(raw);
      if (Number.isNaN(score)) return;
      score = Math.max(0, Math.min(score, assessment.max)); // clamp to valid range
      entries.push({ id: uid("g"), studentId: s.id, classId: activeClass, assessmentId: assessment.id, score, year: classYear, date: todayISO() });
    });
    persist({ ...data, grades: [...others, ...entries] });
    setSavedFlash(true);
    setTimeout(() => setSavedFlash(false), 1800);
  };

  const postAnnouncement = () => {
    if (!newAnn.title.trim()) return;
    const n = { id: uid("n"), authorId: user.id, audience: activeClass, title: newAnn.title.trim(), body: newAnn.body.trim(), date: todayISO() };
    persist({ ...data, announcements: [n, ...data.announcements] });
    setNewAnn({ title: "", body: "" });
  };

  if (myClasses.length === 0) {
    return <Card title="My Classes" eyebrow="Teacher"><EmptyState text="No classes assigned yet — ask an administrator to add you to a class." /></Card>;
  }

  if (tab === "overview") {
    const today = todayISO();
    const mySubjects = user.subjects || [];

    /* Things actually needing this teacher's attention today. */
    const todos = [];

    // Attendance not yet taken for a homeroom class today
    myClasses.forEach((c) => {
      const roster = rosterFor(c.id);
      if (roster.length === 0) return;
      const taken = data.attendance.some((a) => a.classId === c.id && a.date === today);
      if (taken) return;
      todos.push({
        id: `att-${c.id}`,
        kind: "action",
        icon: CalendarCheck,
        title: "Attendance not taken",
        body: `${c.name} — ${roster.length} student${roster.length === 1 ? "" : "s"} on roll.`,
        meta: "Today",
        tab: "attendance",
        cta: "Take attendance",
      });
    });

    // Assessments in my subjects with scores still missing for my classes
    // (only ones whose term has actually opened, in the current academic year)
    const activeAcademicYearOverview = data.academicYear || "2025/2026";
    (data.assessments || []).forEach((a) => {
      if (!mySubjects.includes(a.subject)) return;
      if ((a.academicYear || activeAcademicYearOverview) !== activeAcademicYearOverview) return;
      if (!isTermOpen(data.termDates, a.term, today)) return;
      myClasses.forEach((c) => {
        if (a.years && a.years.length && !a.years.includes(c.year)) return;
        const roster = rosterFor(c.id);
        if (roster.length === 0) return;
        const entered = (data.grades || []).filter((g) => g.assessmentId === a.id && g.classId === c.id).length;
        if (entered >= roster.length) return;
        todos.push({
          id: `grade-${a.id}-${c.id}`,
          kind: entered === 0 ? "action" : "info",
          icon: GraduationCap,
          title: entered === 0 ? "Scores not entered" : "Scores incomplete",
          body: `${a.title} (${a.subject}) — ${c.name}: ${entered}/${roster.length} entered.`,
          meta: a.term,
          tab: "grades",
          cta: "Enter scores",
        });
      });
    });

    // Announcements from the office (admins/managers), plus my classes' notices
    const staffIds = data.users.filter((u) => u.role === "admin" || u.role === "manager").map((u) => u.id);
    const notices = (data.announcements || [])
      .filter((n) => staffIds.includes(n.authorId) && announcementVisibleTo(data, n, user))
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
      .slice(0, 4);

    const rank = { action: 0, info: 1 };
    todos.sort((a, b) => rank[a.kind] - rank[b.kind]);

    return (
      <>
        <div className="sm-grid">
          {myClasses.map((c) => (
            <Card key={c.id} title={c.name} eyebrow={`Year ${c.year} · Homeroom`}>
              <div className="sm-big-stat">{rosterFor(c.id).length}</div>
              <div className="sm-subtle">students enrolled</div>
            </Card>
          ))}
        </div>

        <Card
          title="Today's lessons"
          eyebrow={`Teacher · ${new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}`}
          right={<button className="sm-link-btn" onClick={() => setTab("timetable")}>Full timetable <ChevronRight size={12} style={{ verticalAlign: "-2px" }} /></button>}
        >
          <TeacherDayTimetable data={data} user={user} />
        </Card>

        <div className="sm-grid-2">
          <Card title="Needs your attention" eyebrow="Teacher · To do">
            {todos.length === 0 ? (
              <EmptyState text="All caught up — nothing outstanding right now." />
            ) : (
              <ul className="sm-notice-list">
                {todos.map((n) => {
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
                        <button className="sm-link-btn" style={{ marginTop: 4 }} onClick={() => setTab(n.tab)}>
                          {n.cta} <ChevronRight size={12} style={{ verticalAlign: "-2px" }} />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card
            title="From the office"
            eyebrow="Teacher · Announcements"
            right={<button className="sm-link-btn" onClick={() => setTab("announcements")}>View all <ChevronRight size={12} style={{ verticalAlign: "-2px" }} /></button>}
          >
            {notices.length === 0 ? (
              <EmptyState text="No announcements from the office yet." />
            ) : (
              <ul className="sm-ann-mini">
                {notices.map((n) => {
                  const author = data.users.find((u) => u.id === n.authorId);
                  return (
                    <li key={n.id}>
                      <div className="sm-ann-mini-head">
                        <strong>{n.title}</strong>
                        <span className="sm-tag">{audienceLabel(data, n.audience)}</span>
                      </div>
                      <div className="sm-subtle" style={{ fontSize: 12.5, margin: "3px 0" }}>{n.body}</div>
                      <div className="sm-subtle" style={{ fontSize: 11 }}>{author?.name || "Office"} · {fmtDate(n.date)}</div>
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

  const ClassPicker = (
    <select value={activeClass} onChange={(e) => setActiveClass(e.target.value)}>
      {myClasses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
    </select>
  );

  if (tab === "attendance") {
    const roster = rosterFor(activeClass);
    return (
      <Card title="Take attendance" eyebrow="Teacher · Roll call" right={<div className="sm-inline-controls">{ClassPicker}<input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} /></div>}>
        <ul className="sm-roll">
          {roster.map((s) => {
            const rec = data.attendance.find((a) => a.studentId === s.id && a.classId === activeClass && a.date === attDate);
            return (
              <li key={s.id} className="sm-roll-row">
                <span>{s.name}</span>
                <div className="sm-roll-actions">
                  <button className={`sm-chip-btn sm-chip-present ${rec?.status === "present" ? "is-on" : ""}`} onClick={() => setAttendance(s.id, "present")}><Check size={13} /> Present</button>
                  <button className={`sm-chip-btn sm-chip-absent ${rec?.status === "absent" ? "is-on" : ""}`} onClick={() => setAttendance(s.id, "absent")}><X size={13} /> Absent</button>
                </div>
              </li>
            );
          })}
          {roster.length === 0 && <EmptyState text="No students in this class yet." />}
        </ul>
      </Card>
    );
  }

  if (tab === "grades") {
    const roster = rosterFor(activeClass);
    const mySubjects = user.subjects || (user.title ? [user.title] : []);
    const activeClassObj = data.classes.find((c) => c.id === activeClass);
    const classYear = activeClassObj?.year ?? null;
    const activeAcademicYear = data.academicYear || "2025/2026";
    const today = todayISO();
    // A teacher only ever sees assessments for the subjects they teach, for
    // the current academic year, and only once that term's start date has
    // actually arrived — a future term simply isn't in this list yet.
    const allMyAssessments = (data.assessments || [])
      .filter((a) => mySubjects.includes(a.subject))
      .filter((a) => classYear == null || !a.years || a.years.length === 0 || a.years.includes(classYear))
      .filter((a) => (a.academicYear || activeAcademicYear) === activeAcademicYear);
    const assessments = allMyAssessments
      .filter((a) => isTermOpen(data.termDates, a.term, today))
      .sort((a, b) => (a.term || "").localeCompare(b.term || "") || (b.createdDate || "").localeCompare(a.createdDate || ""));
    const lockedCount = allMyAssessments.length - assessments.length;
    const nextLockedTerm = ASSESSMENT_TERMS.find((t) => !isTermOpen(data.termDates, t, today) && allMyAssessments.some((a) => a.term === t));
    const nextLockedStart = nextLockedTerm && data.termDates?.[nextLockedTerm]?.start;
    const selectedAssess = assessments.find((a) => a.id === gradeAssessId) || null;
    const selectedTermStatus = selectedAssess ? termStatus(data.termDates, selectedAssess.term, today) : null;
    const isClosedTerm = selectedTermStatus === "closed";

    const onPickClass = (cid) => { setActiveClass(cid); if (selectedAssess) loadScoreDraft(cid, selectedAssess.id); };
    const onPickAssess = (aid) => {
      setGradeAssessId(aid);
      const a = assessments.find((x) => x.id === aid);
      if (a) loadScoreDraft(activeClass, a.id);
      else setScoreDraft({});
    };

    const ClassPickerLocal = (
      <select value={activeClass} onChange={(e) => onPickClass(e.target.value)}>
        {myClasses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    );

    return (
      <>
      <Card
        title="Grades"
        eyebrow={`Teacher · Gradebook${mySubjects.length ? ` · ${mySubjects.join(", ")}` : ""}`}
        right={
          <div className="sm-inline-controls">
            {ClassPickerLocal}
            <select value={gradeAssessId} onChange={(e) => onPickAssess(e.target.value)} disabled={assessments.length === 0}>
              <option value="">Select assessment…</option>
              {assessments.map((a) => {
                const closed = termStatus(data.termDates, a.term, today) === "closed";
                return <option key={a.id} value={a.id}>{a.term} · {a.subject} · {a.title} ({ASSESSMENT_TYPES[a.type]?.short}){closed ? " — closed" : ""}</option>;
              })}
            </select>
          </div>
        }
      >
        {mySubjects.length === 0 && (
          <EmptyState text="No subjects are assigned to your account yet — ask an administrator to set which subjects you teach, then your assessments will appear here." />
        )}

        {mySubjects.length > 0 && assessments.length === 0 && lockedCount === 0 && (
          <EmptyState text={`No assessments to grade yet for your subject${mySubjects.length > 1 ? "s" : ""}${classYear ? ` in Year ${classYear}` : ""}. An administrator creates these, scoped to a subject and year levels.`} />
        )}

        {mySubjects.length > 0 && assessments.length === 0 && lockedCount > 0 && (
          <EmptyState text={`${nextLockedTerm || "The next term"}'s assessments aren't open yet${nextLockedStart ? ` — they unlock on ${fmtDate(nextLockedStart)}` : ""}.`} />
        )}

        {assessments.length > 0 && !selectedAssess && (
          <EmptyState text="Pick an assessment above to start entering scores for this class." />
        )}
        {lockedCount > 0 && assessments.length > 0 && (
          <p className="sm-subtle" style={{ marginTop: 10 }}>
            {lockedCount} more assessment{lockedCount === 1 ? "" : "s"} for {nextLockedTerm}{nextLockedStart ? ` (from ${fmtDate(nextLockedStart)})` : ""} will appear here once that term opens.
          </p>
        )}

        {selectedAssess && (
          <>
            <div className="sm-assess-head">
              <div>
                <span className="sm-tag">{selectedAssess.subject}</span>
                <span className={`sm-tag${selectedAssess.type === "exam" ? " sm-tag-exam" : ""}`} style={{ marginLeft: 6 }}>{ASSESSMENT_TYPES[selectedAssess.type]?.label}</span>
                <span className="sm-subtle" style={{ marginLeft: 8 }}>{selectedAssess.term} · out of {selectedAssess.max}</span>
              </div>
            </div>
            {isClosedTerm && (
              <div className="sm-thread-closed" style={{ marginBottom: 12 }}>
                <ShieldCheck size={15} /> {selectedAssess.term} ended {data.termDates?.[selectedAssess.term]?.end ? `on ${fmtDate(data.termDates[selectedAssess.term].end)}` : ""} — scores are now read-only. Contact an administrator if a correction is needed.
              </div>
            )}
            <table className="sm-table">
              <thead><tr><th>Student</th><th style={{ width: 160 }}>Score</th><th style={{ width: 70 }}>%</th></tr></thead>
              <tbody>
                {roster.map((s) => {
                  const val = scoreDraft[s.id] ?? "";
                  const pct = val !== "" && !Number.isNaN(Number(val)) ? Math.round((Number(val) / selectedAssess.max) * 100) : null;
                  return (
                    <tr key={s.id}>
                      <td>{s.name}</td>
                      <td>
                        <div className="sm-score-input">
                          <input
                            type="number"
                            min="0"
                            max={selectedAssess.max}
                            value={val}
                            placeholder="—"
                            disabled={isClosedTerm}
                            onChange={(e) => setScoreDraft({ ...scoreDraft, [s.id]: e.target.value })}
                          />
                          <span className="sm-subtle">/ {selectedAssess.max}</span>
                        </div>
                      </td>
                      <td className="sm-mono">{pct == null ? "—" : `${pct}%`}</td>
                    </tr>
                  );
                })}
                {roster.length === 0 && <tr><td colSpan={3}><EmptyState text="No students in this class yet." /></td></tr>}
              </tbody>
            </table>
            {roster.length > 0 && !isClosedTerm && (
              <div className="sm-thread-actions" style={{ justifyContent: "flex-end", alignItems: "center" }}>
                {savedFlash && <span className="sm-saved-flash"><CheckCircle2 size={14} /> Saved</span>}
                <button className="sm-btn" onClick={() => saveScores(selectedAssess, roster)}><Check size={15} /> Save all scores</button>
              </div>
            )}
            {!isClosedTerm && (
              <p className="sm-subtle" style={{ marginTop: 10 }}>
                Leave a student blank if they haven't been graded yet. Scores are capped at the maximum and can be edited and re-saved any time until the term ends.
              </p>
            )}
          </>
        )}
      </Card>

      <Card title="Results" eyebrow="Teacher · Search by student">
        <AdminGradesView data={data} restrictSubjects={mySubjects} user={user} persist={persist} />
      </Card>
    </>
    );
  }

  if (tab === "announcements") {
    return (
      <Card title="Class announcements" eyebrow="Teacher · Notices" right={ClassPicker}>
        <div className="sm-form-col">
          <input placeholder="Title" value={newAnn.title} onChange={(e) => setNewAnn({ ...newAnn, title: e.target.value })} />
          <textarea placeholder="Message" rows={3} value={newAnn.body} onChange={(e) => setNewAnn({ ...newAnn, body: e.target.value })} />
          <button className="sm-btn" style={{ alignSelf: "flex-start" }} onClick={postAnnouncement}><Plus size={15} /> Post to class</button>
        </div>
        <AnnouncementList items={data.announcements.filter((n) => announcementVisibleTo(data, n, user))} users={data.users} data={data} />
      </Card>
    );
  }

  return null;
}
