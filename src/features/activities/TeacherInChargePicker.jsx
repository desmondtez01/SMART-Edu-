import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search, X } from "lucide-react";
import { teacherEcaAssignment } from "../../domain/activities";

/* Up to 3 teachers can run an ASA club, but a teacher can only be in charge
   of one club at all, so anyone already assigned elsewhere shows as taken
   and can't be picked here too. */
export function TeacherInChargePicker({ teachers, activities, excludeActivityId, selected, onChange }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const boxRef = useRef(null);
  const listRef = useRef(null);
  const atMax = selected.length >= 3;

  const withConflict = (t) => ({ t, conflict: teacherEcaAssignment(activities, t.id, excludeActivityId) });

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return teachers
      .filter((t) => !selected.includes(t.id))
      .map(withConflict)
      .filter(({ t }) => !needle || t.name.toLowerCase().includes(needle))
      .sort((a, b) => (!!a.conflict === !!b.conflict ? a.t.name.localeCompare(b.t.name) : a.conflict ? 1 : -1));
    // eslint-disable-next-line
  }, [q, teachers, selected, activities, excludeActivityId]);

  useEffect(() => {
    const onDoc = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) { setOpen(false); setQ(""); } };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const el = listRef.current.children[hi];
    if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
  }, [hi, open]);

  const pick = (t, conflict) => {
    if (conflict || atMax) return;
    onChange([...selected, t.id]);
    setQ("");
    setHi(0);
  };
  const remove = (id) => onChange(selected.filter((x) => x !== id));

  const onKey = (e) => {
    if (atMax) return;
    if (e.key === "ArrowDown") { e.preventDefault(); if (!open) setOpen(true); setHi((h) => Math.min(h + 1, filtered.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); const row = filtered[hi]; if (open && row) pick(row.t, row.conflict); else setOpen(true); }
    else if (e.key === "Escape") { setOpen(false); setQ(""); }
    else if (e.key === "Backspace" && !q && selected.length > 0) { remove(selected[selected.length - 1]); }
  };

  return (
    <div>
      <div className="sm-modal-section-label" style={{ marginTop: 14 }}>
        Teacher(s) in charge <span className="sm-subtle" style={{ textTransform: "none", letterSpacing: 0 }}>(up to 3 — a teacher can only run one club)</span>
      </div>

      {selected.length > 0 && (
        <div className="sm-chip-list" style={{ marginBottom: 8 }}>
          {selected.map((id) => {
            const t = teachers.find((x) => x.id === id);
            return (
              <span key={id} className="sm-selection-chip">
                {t?.name || "Unknown"}
                <button type="button" onClick={() => remove(id)}><X size={12} /></button>
              </span>
            );
          })}
        </div>
      )}

      <div className="sm-combo" ref={boxRef}>
        <div className={`sm-input-icon${open ? " is-open" : ""}`}>
          <Search size={15} />
          <input
            value={q}
            placeholder={atMax ? "Maximum 3 reached — remove one to add another" : "Search teachers by name…"}
            disabled={atMax}
            onChange={(e) => { setQ(e.target.value); setOpen(true); setHi(0); }}
            onFocus={() => !atMax && setOpen(true)}
            onKeyDown={onKey}
            autoComplete="off"
          />
          <ChevronDown size={14} className="sm-combo-caret" style={{ transform: open ? "rotate(180deg)" : "none" }} />
        </div>
        {open && !atMax && (
          <ul className="sm-combo-list" ref={listRef}>
            {filtered.map(({ t, conflict }, i) => (
              <li
                key={t.id}
                className={`${i === hi ? "is-hi" : ""}${conflict ? " sm-combo-disabled" : ""}`}
                onMouseDown={(e) => { e.preventDefault(); pick(t, conflict); }}
                onMouseEnter={() => setHi(i)}
              >
                <span className="sm-combo-label">{t.name}</span>
                {conflict && <span className="sm-subtle sm-combo-sub">already running "{conflict.title}"</span>}
              </li>
            ))}
            {filtered.length === 0 && <li className="sm-combo-empty">{teachers.length === 0 ? "No teacher accounts yet." : "No matches"}</li>}
          </ul>
        )}
      </div>
    </div>
  );
}
