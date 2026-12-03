import { Clock, Trophy } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { DAYS, PERIODS } from "../../config/academics";
import { datesLabel, termsLabel, yearsLabel } from "../../domain/activities";

export function TeacherTimetable({ data, user }) {
  const timetable = (data.timetable || []).filter((t) => t.teacherId === user.id);
  const myClub = (data.activities || []).find((a) => a.category === "eca" && (a.teacherIds || []).includes(user.id));
  return (
    <>
      {myClub && (
        <Card title="Club in charge" eyebrow="Teacher · ECA">
          <div className="sm-club-incharge">
            <div className="sm-club-icon"><Trophy size={18} /></div>
            <div>
              <strong>{myClub.title}</strong>
              <div className="sm-subtle">{yearsLabel(myClub)} · {termsLabel(myClub)} · {datesLabel(myClub)}</div>
              {(myClub.teacherIds || []).length > 1 && (
                <div className="sm-subtle">
                  Co-run with {(myClub.teacherIds || []).filter((tid) => tid !== user.id).map((tid) => data.users.find((u) => u.id === tid)?.name).filter(Boolean).join(", ")}
                </div>
              )}
            </div>
          </div>
        </Card>
      )}
      <Card title="My Timetable" eyebrow="Teacher · Weekly schedule">
      <div className="sm-tt-scroll">
        <table className="sm-tt-table">
          <thead>
            <tr>
              <th className="sm-tt-corner">Period</th>
              {DAYS.map((d) => <th key={d}>{d}</th>)}
            </tr>
          </thead>
          <tbody>
            {PERIODS.map((p) => (
              p.isBreak ? (
                <tr key={p.id} className="sm-tt-break-row">
                  <td colSpan={DAYS.length + 1}><Clock size={12} /> {p.label} · {p.time}</td>
                </tr>
              ) : (
                <tr key={p.id}>
                  <td className="sm-tt-period-cell">
                    <div>{p.label}</div>
                    <div className="sm-subtle">{p.time}</div>
                  </td>
                  {DAYS.map((d) => {
                    const slot = timetable.find((t) => t.day === d && t.periodId === p.id);
                    const cls = data.classes.find((c) => c.id === slot?.classId);
                    return (
                      <td key={d} className="sm-tt-cell sm-tt-cell-static">
                        {slot ? (
                          <div className="sm-tt-slot">
                            <strong>{slot.subject}</strong>
                            {cls && <span className="sm-subtle">Year {cls.year} — {cls.name}</span>}
                          </div>
                        ) : (
                          <span className="sm-subtle">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              )
            ))}
          </tbody>
        </table>
      </div>
      </Card>
    </>
  );
}
