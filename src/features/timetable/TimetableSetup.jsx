import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { DAYS, PERIODS } from "../../config/academics";
import { getRules, slotKey, withRules } from "../../domain/timetableRules";
import { uid } from "../../lib/ids";

const Num = ({ label, hint, value, onChange }) => (
  <label className="sm-field"><span>{label}</span>
    <input type="number" min="0" max="12" value={value} onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))} />
    <small className="sm-field-hint">{hint}</small>
  </label>
);

/* Rules the generator and the live conflict checker both obey. Changes save immediately to this school's dataset. */
export function TimetableSetup({ data, persist }) {
  const rules = getRules(data);
  const teachers = data.users.filter((u) => u.role === "teacher");
  const [teacherId, setTeacherId] = useState(teachers[0]?.id || "");
  const [room, setRoom] = useState({ name: "", type: "room" });
  const save = (patch) => persist(withRules(data, { ...rules, ...patch }));
  const teaching = PERIODS.filter((p) => !p.isBreak);
  const off = new Set(rules.teacherUnavailable[teacherId] || []);
  const toggleOff = (key) => {
    const next = new Set(off);
    if (next.has(key)) next.delete(key); else next.add(key);
    save({ teacherUnavailable: { ...rules.teacherUnavailable, [teacherId]: [...next] } });
  };
  const subjects = [...new Set([...(data.subjectPlan || []).map((s) => s.name), ...Object.keys(rules.subjectRoomType)])];

  return (
    <>
      <Card title="Week structure" eyebrow="Rules · days & periods">
        <p className="sm-subtle" style={{ marginTop: 0 }}>Untick days or periods this school doesn't teach. Lessons placed on a closed slot are flagged as conflicts. Period times and breaks are shared across the app.</p>
        <div className="tt-setup-row">
          <div><strong className="tt-set-label">Working days</strong>
            <div className="sm-check-grid">
              {DAYS.map((d) => (
                <label key={d} className="sm-check-item"><input type="checkbox" checked={rules.days.includes(d)} onChange={(e) => save({ days: DAYS.filter((x) => (x === d ? e.target.checked : rules.days.includes(x))) })} /> {d}</label>
              ))}
            </div>
          </div>
          <div><strong className="tt-set-label">Teaching periods in use</strong>
            <div className="sm-check-grid">
              {teaching.map((p) => (
                <label key={p.id} className="sm-check-item"><input type="checkbox" checked={!rules.disabledPeriods.includes(p.id)} onChange={(e) => save({ disabledPeriods: e.target.checked ? rules.disabledPeriods.filter((x) => x !== p.id) : [...rules.disabledPeriods, p.id] })} /> {p.label} <span className="sm-subtle">{p.time}</span></label>
              ))}
            </div>
          </div>
        </div>
      </Card>

      <Card title="Workload limits" eyebrow="Rules · constraints">
        <div className="sm-modal-grid">
          <Num label="Max back-to-back periods per teacher" hint="0 = no limit. A break between periods resets the count." value={rules.maxConsecutive} onChange={(v) => save({ maxConsecutive: v })} />
          <Num label="Max periods per teacher per day" hint="0 = no limit." value={rules.maxPerDay} onChange={(v) => save({ maxPerDay: v })} />
          <Num label="Max sessions of one subject per class per day" hint="0 = no limit. Double periods count as one session." value={rules.maxSameSubjectPerDay} onChange={(v) => save({ maxSameSubjectPerDay: v })} />
        </div>
      </Card>

      <Card title="Teacher time-off" eyebrow="Rules · unavailable slots" right={
        <select value={teacherId} onChange={(e) => setTeacherId(e.target.value)} aria-label="Teacher">{teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>}>
        {teachers.length === 0 ? <p className="sm-subtle">No teachers yet.</p> : (
          <>
            <p className="sm-subtle" style={{ marginTop: 0 }}>Click a slot to mark it unavailable (part-time days, meetings, other duties). Marked slots are never used by the generator.</p>
            <div className="tt-scroll"><table className="tt-grid tt-off-grid">
              <thead><tr><th className="tt-corner">Period</th>{rules.days.map((d) => <th key={d}>{d}</th>)}</tr></thead>
              <tbody>{teaching.filter((p) => !rules.disabledPeriods.includes(p.id)).map((p) => (
                <tr key={p.id}><th scope="row" className="tt-period"><span>{p.label}</span></th>
                  {rules.days.map((d) => { const k = slotKey(d, p.id); return (
                    <td key={d} className={`tt-cell ${off.has(k) ? "is-shaded" : ""}`} tabIndex={0} role="button" aria-pressed={off.has(k)} aria-label={`${d} ${p.label} ${off.has(k) ? "unavailable" : "available"}`}
                      onClick={() => toggleOff(k)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleOff(k); } }}>
                      {off.has(k) ? <span className="tt-off">Unavailable</span> : <span className="tt-ok">·</span>}
                    </td>); })}
                </tr>))}</tbody>
            </table></div>
          </>
        )}
      </Card>

      <Card title="Rooms & labs" eyebrow="Rules · optional">
        <p className="sm-subtle" style={{ marginTop: 0 }}>Add rooms to schedule them. Subjects that need a lab get a free lab automatically, and two lessons can never share a room at the same time.</p>
        <div className="sm-form-row">
          <input value={room.name} onChange={(e) => setRoom({ ...room, name: e.target.value })} placeholder="Room name, e.g. Science Lab 1" aria-label="Room name" />
          <select value={room.type} onChange={(e) => setRoom({ ...room, type: e.target.value })} aria-label="Room type"><option value="room">Classroom</option><option value="lab">Lab / special room</option></select>
          <button className="sm-btn" type="button" disabled={!room.name.trim()} onClick={() => { save({ rooms: [...rules.rooms, { id: uid("rm"), name: room.name.trim(), type: room.type }] }); setRoom({ name: "", type: "room" }); }}><Plus size={14} /> Add</button>
        </div>
        <div className="sm-chips">
          {rules.rooms.map((r) => (
            <span key={r.id} className="sm-tag">{r.name} · {r.type === "lab" ? "lab" : "room"}
              <button type="button" className="sm-icon-btn" aria-label={`Remove ${r.name}`} onClick={() => save({ rooms: rules.rooms.filter((x) => x.id !== r.id) })}><Trash2 size={12} /></button></span>
          ))}
          {rules.rooms.length === 0 && <span className="sm-subtle">No rooms defined — lessons are scheduled without rooms.</span>}
        </div>
        {subjects.length > 0 && (
          <>
            <strong className="tt-set-label" style={{ marginTop: 14, display: "block" }}>Subjects that need a special room</strong>
            <div className="sm-modal-grid">
              {subjects.map((s) => (
                <label key={s} className="sm-field"><span>{s}</span>
                  <select value={rules.subjectRoomType[s] || ""} onChange={(e) => { const m = { ...rules.subjectRoomType }; if (e.target.value) m[s] = e.target.value; else delete m[s]; save({ subjectRoomType: m }); }}>
                    <option value="">Any (no room needed)</option><option value="lab">Needs a lab</option><option value="room">Needs a classroom</option>
                  </select></label>
              ))}
            </div>
          </>
        )}
      </Card>
    </>
  );
}
