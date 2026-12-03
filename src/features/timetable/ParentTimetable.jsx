import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { DAYS, PERIODS } from "../../config/academics";

export function ParentTimetable({ data, user }) {
  const myKids = data.students.filter((s) => s.parentIds.includes(user.id));
  const [activeKid, setActiveKid] = useState(myKids[0]?.id || "");
  useEffect(() => {
    if (!activeKid && myKids[0]) setActiveKid(myKids[0].id);
  }, [myKids, activeKid]);

  if (myKids.length === 0) {
    return <Card title="Timetable" eyebrow="Parent"><EmptyState text="No students are linked to this account yet." /></Card>;
  }

  const kid = data.students.find((s) => s.id === activeKid);
  const classId = kid?.classIds[0];
  const cls = data.classes.find((c) => c.id === classId);
  const timetable = (data.timetable || []).filter((t) => t.classId === classId);
  const KidPicker = myKids.length > 1 ? (
    <select value={activeKid} onChange={(e) => setActiveKid(e.target.value)}>
      {myKids.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
    </select>
  ) : null;

  return (
    <Card title={`Timetable${cls ? ` — ${cls.name}` : ""}`} eyebrow={`Parent${kid ? ` · ${kid.name}` : ""}`} right={KidPicker}>
      {!classId ? (
        <EmptyState text={`${kid?.name || "This student"} isn't assigned to a homeroom class yet.`} />
      ) : (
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
                      const teacher = data.users.find((u) => u.id === slot?.teacherId);
                      return (
                        <td key={d} className="sm-tt-cell sm-tt-cell-static">
                          {slot ? (
                            <div className="sm-tt-slot">
                              <strong>{slot.subject}</strong>
                              {teacher && <span className="sm-subtle">{teacher.name}</span>}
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
      )}
    </Card>
  );
}
