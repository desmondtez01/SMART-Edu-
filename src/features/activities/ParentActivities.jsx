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
          <thead><tr><th>Trip</th><th>Date</th><th>Fee</th><th>Your response</th><th></th></tr></thead>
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
                        {enr.status === "joining" ? <Check size={11} /> : <X size={11} />} {enr.status === "joining" ? "Joining" : "Not joining"}
                      </span>
                    ) : (
                      <select value={currentStatus} onChange={(e) => setTripPending({ ...tripPending, [a.id]: e.target.value })}>
                        <option value="undecided">Undecided</option>
                        <option value="joining">Join</option>
                        <option value="not_joining">Not joining</option>
                      </select>
                    )}
                  </td>
                  <td>
                    {locked ? (
                      <span className="sm-lock-note"><LockKeyhole size={13} /> Confirmed</span>
                    ) : (
                      <button className="sm-btn-ghost" style={{ padding: "5px 10px" }} disabled={currentStatus === "undecided"} onClick={() => requestConfirmTrip(a, currentStatus)}>
                        Confirm
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
            {trips.length === 0 && <tr><td colSpan={5}><EmptyState text="No trips have been posted yet." /></td></tr>}
          </tbody>
        </table>
        <p className="sm-subtle" style={{ marginTop: 12 }}>
          Once you confirm a response, it locks — only the school office can change it after that. If there's a fee, confirming "Join" adds it to Billing automatically.
        </p>
      </Card>

      {confirmTarget && (
        <div className="sm-modal-overlay" onClick={() => setConfirmTarget(null)}>
          <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <div className="sm-modal-head">
              <h3>Confirm {confirmTarget.category === "asa" ? "activities" : "response"}</h3>
              <button className="sm-icon-btn" onClick={() => setConfirmTarget(null)}><X size={16} /></button>
            </div>
            <div style={{ fontSize: 13.5, lineHeight: 1.5 }}>
              {confirmTarget.category === "eca" && (
                <p>{kid?.name} will be enrolled in <strong>{confirmTarget.activities[0].title}</strong> ({termsLabel(confirmTarget.activities[0])}) as their compulsory club.
                  {confirmTarget.activities[0].fee > 0 && <> A {money(activityTotalFee(confirmTarget.activities[0]))} fee will be added to Billing.</>}
                </p>
              )}
              {confirmTarget.category === "asa" && (
                <>
                  <p>{kid?.name} will join:</p>
                  <ul style={{ margin: "6px 0 10px", paddingLeft: 18 }}>
                    {confirmTarget.activities.map((a) => (
                      <li key={a.id}>{a.title} <span className="sm-subtle">({termsLabel(a)}{a.fee > 0 ? ` · ${feeLabel(a)}` : ""})</span></li>
                    ))}
                  </ul>
                  {totalFeeFor(confirmTarget.activities) > 0 && (
                    <p>Total added to Billing: <strong>{money(totalFeeFor(confirmTarget.activities))}</strong></p>
                  )}
                </>
              )}
              {confirmTarget.category === "trip" && (
                <p>
                  {kid?.name} will be marked as <strong>{confirmTarget.status === "joining" ? "joining" : "not joining"}</strong> <strong>{confirmTarget.activities[0].title}</strong>.
                  {confirmTarget.status === "joining" && confirmTarget.activities[0].fee > 0 && (
                    <> A {money(activityTotalFee(confirmTarget.activities[0]))} fee will be added to Billing.</>
                  )}
                </p>
              )}
              <p className="sm-subtle">This can't be changed from the parent portal afterward — you'll need to contact the school office.</p>
            </div>
            <div className="sm-modal-actions">
              <button className="sm-btn-ghost" type="button" onClick={() => setConfirmTarget(null)}>Cancel</button>
              <button className="sm-btn" type="button" onClick={confirmChoice}><Check size={15} /> Confirm</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
