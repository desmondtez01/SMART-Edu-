import { useEffect, useState } from "react";
import { Check, LockKeyhole, X } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { activityMatchesStudent, activitySpots, activityTotalFee, applyActivityStatus, chooseSingleInCategory, datesLabel, earliestDate, feeLabel, termsLabel } from "../../domain/activities";
import { studentYear } from "../../domain/students";
import { useT } from "../../i18n/LangContext";
import { money } from "../../lib/format";

export function ParentActivities({ data, persist, user }) {
  const { t } = useT();
  const myKids = data.students.filter((s) => s.parentIds.includes(user.id));
  const [activeKid, setActiveKid] = useState(myKids[0]?.id || "");
  const [ecaPending, setEcaPending] = useState(null); // activityId
  const [asaPending, setAsaPending] = useState(null); // activityId[] — null means "not touched yet, derive from data"
  const [tripPending, setTripPending] = useState({}); // activityId -> status
  const [confirmTarget, setConfirmTarget] = useState(null); // { category, activities: [...], status? }

  useEffect(() => {
    if (!activeKid && myKids[0]) setActiveKid(myKids[0].id);
  }, [myKids, activeKid]);

  if (myKids.length === 0) {
    return <Card title={t("nav.activities")} eyebrow={t("role.parent")}><EmptyState text={t("overview.noStudents")} /></Card>;
  }

  const kid = data.students.find((s) => s.id === activeKid);
  const kidYearNum = kid ? studentYear(data, kid) : null;
  const KidPicker = myKids.length > 1 ? (
    <select value={activeKid} onChange={(e) => { setActiveKid(e.target.value); setEcaPending(null); setAsaPending(null); setTripPending({}); }}>
      {myKids.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
    </select>
  ) : null;

  const activities = (data.activities || []).filter((a) => activityMatchesStudent(a, kidYearNum));
  const enrollments = data.activityEnrollments || [];
  const enrollmentFor = (activityId) => enrollments.find((e) => e.activityId === activityId && e.studentId === activeKid);

  const ecaClubs = activities.filter((a) => a.category === "eca").sort((a, b) => a.title.localeCompare(b.title));
  const asaClubs = activities.filter((a) => a.category === "asa").sort((a, b) => a.title.localeCompare(b.title));
  const trips = activities.filter((a) => a.category === "trip").sort((a, b) => earliestDate(a).localeCompare(earliestDate(b)));

  const ecaConfirmedEntry = ecaClubs.map((a) => ({ activity: a, enr: enrollmentFor(a.id) })).find((x) => x.enr?.status === "joining" && x.enr?.confirmed);
  const asaConfirmedList = asaClubs.map((a) => ({ activity: a, enr: enrollmentFor(a.id) })).filter((x) => x.enr?.status === "joining" && x.enr?.confirmed);

  const ecaPicked = ecaPending ?? ecaConfirmedEntry?.activity.id ?? "";
  const asaSelected = asaPending ?? asaClubs.filter((a) => enrollmentFor(a.id)?.status === "joining").map((a) => a.id);

  const toggleAsaPick = (activityId) => {
    const current = asaSelected;
    setAsaPending(current.includes(activityId) ? current.filter((id) => id !== activityId) : [...current, activityId]);
  };

  const requestConfirmEca = () => {
    const activity = ecaClubs.find((a) => a.id === ecaPicked);
    if (!activity) return;
    setConfirmTarget({ category: "eca", activities: [activity] });
  };

  const requestConfirmAsa = () => {
    const chosen = asaSelected.map((id) => asaClubs.find((a) => a.id === id)).filter(Boolean);
    if (chosen.length === 0) return;
    setConfirmTarget({ category: "asa", activities: chosen });
  };

  const requestConfirmTrip = (activity, status) => {
    setConfirmTarget({ category: "trip", activities: [activity], status });
  };

  const confirmChoice = () => {
    if (!confirmTarget) return;
    const { category } = confirmTarget;
    if (category === "eca") {
      persist(chooseSingleInCategory(data, "eca", activeKid, confirmTarget.activities[0].id, true));
      setEcaPending(null);
    } else if (category === "asa") {
      const selectedIds = confirmTarget.activities.map((a) => a.id);
      let next = data;
      asaClubs.forEach((act) => {
        if (selectedIds.includes(act.id)) {
          next = applyActivityStatus(next, act.id, activeKid, "joining", true);
        } else {
          const enr = (next.activityEnrollments || []).find((e) => e.activityId === act.id && e.studentId === activeKid);
          if (enr && enr.status === "joining") next = applyActivityStatus(next, act.id, activeKid, "not_joining", false);
        }
      });
      persist(next);
      setAsaPending(null);
    } else {
      persist(applyActivityStatus(data, confirmTarget.activities[0].id, activeKid, confirmTarget.status, true));
      const next = { ...tripPending };
      delete next[confirmTarget.activities[0].id];
      setTripPending(next);
    }
    setConfirmTarget(null);
  };

  const totalFeeFor = (activityList) => activityList.reduce((sum, a) => sum + activityTotalFee(a), 0);

  return (
    <>
      <Card title={t("act.eca.title", { name: kid?.name })} eyebrow={t("act.eca.eyebrow")} right={KidPicker}>
        {ecaConfirmedEntry ? (
          <div className="sm-roll-row" style={{ borderColor: "var(--sage)" }}>
            <div>
              <strong>{ecaConfirmedEntry.activity.title}</strong>
              <div className="sm-subtle">{ecaConfirmedEntry.activity.description}</div>
              <div className="sm-mono sm-subtle" style={{ fontSize: 12, marginTop: 2 }}>{termsLabel(ecaConfirmedEntry.activity)}</div>
            </div>
            <span className="sm-lock-note"><LockKeyhole size={13} /> {t("act.contactToChange")}</span>
          </div>
        ) : (
          <>
            <ul className="sm-check-list" style={{ gap: 10 }}>
              {ecaClubs.map((a) => {
                const spots = activitySpots(a, enrollments, activeKid);
                return (
                  <label key={a.id} className="sm-check-item" style={{ alignItems: "flex-start", opacity: spots.isFull ? 0.55 : 1 }}>
                    <input type="radio" name="eca-pick" checked={ecaPicked === a.id} disabled={spots.isFull} onChange={() => setEcaPending(a.id)} />
                    <div>
                      <div><strong>{a.title}</strong>{a.fee > 0 ? ` · ${feeLabel(a)}` : ""}</div>
                      <div className="sm-subtle">{a.description}</div>
                      <div className="sm-mono" style={{ fontSize: 12 }}>
                        {a.capacity ? (spots.isFull ? <span className="sm-space-full">{t("act.full")}</span> : `${spots.spotsLeft} / ${a.capacity}`) : "—"}
                        {" · "}{termsLabel(a)}
                      </div>
                    </div>
                  </label>
                );
              })}
              {ecaClubs.length === 0 && <EmptyState text={t("grades.none")} />}
            </ul>
            {ecaClubs.length > 0 && (
              <div className="sm-modal-actions" style={{ marginTop: 14, justifyContent: "flex-start" }}>
                <button className="sm-btn" disabled={!ecaPicked} onClick={requestConfirmEca}>{t("act.confirmClub")}</button>
              </div>
            )}
          </>
        )}
      </Card>

      <Card title={t("act.asa.title")} eyebrow={t("act.asa.eyebrow")} right={KidPicker}>
        {asaConfirmedList.length > 0 ? (
          <ul className="sm-roll" style={{ gap: 8 }}>
            {asaConfirmedList.map(({ activity }) => (
              <li key={activity.id} className="sm-roll-row" style={{ borderColor: "var(--sage)" }}>
                <div>
                  <strong>{activity.title}</strong>
                  <div className="sm-subtle">{activity.description}</div>
                  <div className="sm-mono sm-subtle" style={{ fontSize: 12, marginTop: 2 }}>{termsLabel(activity)}{activity.fee > 0 ? ` · ${feeLabel(activity)}` : ""}</div>
                </div>
                <span className="sm-lock-note"><LockKeyhole size={13} /> {t("act.confirmed")}</span>
              </li>
            ))}
          </ul>
        ) : (
          <>
            <ul className="sm-check-list" style={{ gap: 10 }}>
              {asaClubs.map((a) => {
                const spots = activitySpots(a, enrollments, activeKid);
                const checked = asaSelected.includes(a.id);
                const disabled = spots.isFull && !checked;
                return (
                  <label key={a.id} className="sm-check-item" style={{ alignItems: "flex-start", opacity: disabled ? 0.55 : 1 }}>
                    <input type="checkbox" checked={checked} disabled={disabled} onChange={() => toggleAsaPick(a.id)} />
                    <div>
                      <div><strong>{a.title}</strong>{a.fee > 0 ? ` · ${feeLabel(a)}` : ""}</div>
                      <div className="sm-subtle">{a.description}</div>
                      <div className="sm-mono" style={{ fontSize: 12 }}>
                        {a.capacity ? (spots.isFull ? <span className="sm-space-full">{t("act.full")}</span> : `${spots.spotsLeft} / ${a.capacity}`) : "—"}
                        {" · "}{termsLabel(a)}
                      </div>
                    </div>
                  </label>
                );
              })}
              {asaClubs.length === 0 && <EmptyState text={t("grades.none")} />}
            </ul>
            {asaClubs.length > 0 && (
              <div className="sm-modal-actions" style={{ marginTop: 14, justifyContent: "flex-start", alignItems: "center" }}>
                <button className="sm-btn" disabled={asaSelected.length === 0} onClick={requestConfirmAsa}>
                  {t("act.confirmActivity")}{asaSelected.length > 0 ? ` (${asaSelected.length})` : ""}
                </button>
                <span className="sm-subtle">{t("act.notInterested")}</span>
              </div>
            )}
          </>
        )}
      </Card>

      <Card title={t("act.trips.title")} eyebrow={t("act.trips.eyebrow")} right={KidPicker}>
        <table className="sm-table">
          <thead><tr><th>{t("act.col.trip")}</th><th>{t("act.col.date")}</th><th>{t("act.col.fee")}</th><th>{t("act.col.response")}</th><th></th></tr></thead>
          <tbody>
            {trips.map((a) => {
              const enr = enrollmentFor(a.id);
              const locked = !!enr?.confirmed;
              const currentStatus = tripPending[a.id] ?? enr?.status ?? "undecided";
              return (
                <tr key={a.id}>
                  <td>
                    <div style={{ fontWeight: 500 }}>{a.title}</div>
                    {a.description && <div className="sm-subtle" style={{ marginTop: 2 }}>{a.description}</div>}
                  </td>
                  <td className="sm-mono">{datesLabel(a)}</td>
                  <td className="sm-mono">{feeLabel(a)}</td>
                  <td>
                    {locked ? (
                      <span className={`sm-pill sm-pill-${enr.status === "joining" ? "joining" : "notjoining"}`}>
                        {enr.status === "joining" ? <Check size={11} /> : <X size={11} />} {enr.status === "joining" ? t("act.status.joining") : t("act.status.notJoining")}
                      </span>
                    ) : (
                      <select value={currentStatus} onChange={(e) => setTripPending({ ...tripPending, [a.id]: e.target.value })}>
                        <option value="undecided">{t("act.status.undecided")}</option>
                        <option value="joining">{t("act.status.join")}</option>
                        <option value="not_joining">{t("act.status.notJoining")}</option>
                      </select>
                    )}
                  </td>
                  <td>
                    {locked ? (
                      <span className="sm-lock-note"><LockKeyhole size={13} /> {t("act.confirmed")}</span>
                    ) : (
                      <button className="sm-btn-ghost" style={{ padding: "5px 10px" }} disabled={currentStatus === "undecided"} onClick={() => requestConfirmTrip(a, currentStatus)}>
                        {t("act.confirm")}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {trips.length === 0 && <tr><td colSpan={5}><EmptyState text={t("act.noTrips")} /></td></tr>}
          </tbody>
        </table>
        <p className="sm-subtle" style={{ marginTop: 12 }}>
          {t("act.lockNote")}
        </p>
      </Card>

      {confirmTarget && (
        <div className="sm-modal-overlay" onClick={() => setConfirmTarget(null)}>
          <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="sm-modal-head">
              <h3>{confirmTarget.category === "asa" ? t("act.dlg.titleActivities") : t("act.dlg.titleResponse")}</h3>
              <button className="sm-icon-btn" onClick={() => setConfirmTarget(null)}><X size={16} /></button>
            </div>
            <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>
              {confirmTarget.category === "eca" && (
                <p>{t("act.dlg.eca", { kid: kid?.name, title: confirmTarget.activities[0].title, terms: termsLabel(confirmTarget.activities[0]) })}
                  {confirmTarget.activities[0].fee > 0 && <> {t("act.dlg.feeAdded", { fee: money(activityTotalFee(confirmTarget.activities[0])) })}</>}
                </p>
              )}
              {confirmTarget.category === "asa" && (
                <>
                  <p>{t("act.dlg.asaIntro", { kid: kid?.name })}</p>
                  <ul style={{ margin: "6px 0 10px", paddingLeft: 18 }}>
                    {confirmTarget.activities.map((a) => (
                      <li key={a.id}>{a.title} <span className="sm-subtle">({termsLabel(a)}{a.fee > 0 ? ` · ${feeLabel(a)}` : ""})</span></li>
                    ))}
                  </ul>
                  {totalFeeFor(confirmTarget.activities) > 0 && (
                    <p>{t("act.dlg.total", { total: money(totalFeeFor(confirmTarget.activities)) })}</p>
                  )}
                </>
              )}
              {confirmTarget.category === "trip" && (
                <p>
                  {t(confirmTarget.status === "joining" ? "act.dlg.tripJoin" : "act.dlg.tripSkip", { kid: kid?.name, title: confirmTarget.activities[0].title })}
                  {confirmTarget.status === "joining" && confirmTarget.activities[0].fee > 0 && (
                    <> {t("act.dlg.feeAdded", { fee: money(activityTotalFee(confirmTarget.activities[0])) })}</>
                  )}
                </p>
              )}
              <p className="sm-subtle">{t("act.dlg.irreversible")}</p>
            </div>
            <div className="sm-modal-actions">
              <button className="sm-btn-ghost" type="button" onClick={() => setConfirmTarget(null)}>{t("action.cancel")}</button>
              <button className="sm-btn" type="button" onClick={confirmChoice}><Check size={15} /> {t("action.confirm")}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
