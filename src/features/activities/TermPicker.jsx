import { Check } from "lucide-react";

/* Single-select term — only one term can run per activity, since the fee
   entered is the rate for that one term. Rendered as chips that behave like
   radio buttons (picking one clears the rest). */
export function TermPicker({ label, hint, options, value, onChange }) {
  return (
    <div>
      <div className="sm-modal-section-label" style={{ marginTop: 14 }}>{label} {hint && <span className="sm-subtle" style={{ textTransform: "none", letterSpacing: 0 }}>{hint}</span>}</div>
      <div className="sm-chips">
        {options.map((opt) => (
          <button
            type="button"
            key={opt}
            className={`sm-chip-toggle${value === opt ? " is-on" : ""}`}
            onClick={() => onChange(opt)}
          >
            {value === opt && <Check size={13} />} {opt}
          </button>
        ))}
      </div>
    </div>
  );
}
