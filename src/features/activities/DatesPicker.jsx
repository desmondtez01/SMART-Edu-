import { useState } from "react";
import { Calendar, X } from "lucide-react";
import { fmtDate } from "../../lib/dates";

/* Lets admin add one or more session/trip dates. Each added date shows as a
   removable chip below the picker. */
export function DatesPicker({ dates, onChange }) {
  const [draft, setDraft] = useState("");
  const addDate = () => {
    if (!draft) return;
    if (!dates.includes(draft)) onChange([...dates, draft].sort());
    setDraft("");
  };
  const removeDate = (d) => onChange(dates.filter((x) => x !== d));
  return (
    <label className="sm-field">
      <span>Date(s)</span>
      <div style={{ display: "flex", gap: 8 }}>
        <div className="sm-input-icon" style={{ flex: 1 }}>
          <Calendar size={15} />
          <input type="date" value={draft} onChange={(e) => setDraft(e.target.value)} />
        </div>
        <button type="button" className="sm-btn-ghost" onClick={addDate}>Add date</button>
      </div>
      {dates.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
          {dates.map((d) => (
            <span key={d} className="sm-date-chip">
              {fmtDate(d)}
              <button type="button" onClick={() => removeDate(d)} title="Remove date"><X size={11} /></button>
            </span>
          ))}
        </div>
      )}
    </label>
  );
}
