import { Check } from "lucide-react";

/* Multi-select year levels shown as tappable chips — tidier than a grid of
   raw checkboxes. A "Select all / Clear all" link sits inline with the label. */
export function YearPicker({ label, options, selected, onChange, allLabel }) {
  const allChecked = selected.length === options.length;
  return (
    <div>
      <div className="sm-modal-section-label" style={{ marginTop: 14, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span>{label}</span>
        <button type="button" className="sm-link-btn" onClick={() => onChange(allChecked ? [] : [...options])}>
          {allChecked ? "Clear all" : allLabel}
        </button>
      </div>
      <div className="sm-chips">
        {options.map((opt) => {
          const on = selected.includes(opt);
          return (
            <button
              type="button"
              key={opt}
              className={`sm-chip-toggle${on ? " is-on" : ""}`}
              onClick={() => onChange(on ? selected.filter((x) => x !== opt) : [...selected, opt].sort((a, b) => a - b))}
            >
              {on && <Check size={13} />} Year {opt}
            </button>
          );
        })}
      </div>
    </div>
  );
}
