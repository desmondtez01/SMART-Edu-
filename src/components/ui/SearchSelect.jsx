import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";

/* A dropdown you can type into. Built because a plain <select> is unusable once
   a school has hundreds of guardians — you'd be scrolling forever. Filters as
   you type, supports arrow keys / Enter / Escape, and closes on outside click.
   `options` is [{ value, label, sub }]; `sub` is secondary text used for
   matching too (e.g. a guardian's email), so searching "fatima@" finds them. */
export function SearchSelect({ value, onChange, options, placeholder, emptyText = "No matches", allowClear = true, id }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hi, setHi] = useState(0);
  const boxRef = useRef(null);
  const listRef = useRef(null);

  const selected = options.find((o) => o.value === value) || null;

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((o) => `${o.label} ${o.sub || ""}`.toLowerCase().includes(needle));
  }, [q, options]);

  // Close when clicking anywhere else on the page.
  useEffect(() => {
    const onDoc = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) { setOpen(false); setQ(""); }
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  // Keep the highlighted row in view while arrowing through a long list.
  useEffect(() => {
    if (!open || !listRef.current) return;
    const el = listRef.current.children[hi];
    if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest" });
  }, [hi, open]);

  const pick = (o) => { onChange(o.value); setOpen(false); setQ(""); };

  const onKey = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); if (!open) { setOpen(true); setQ(""); } setHi((h) => Math.min(h + 1, filtered.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); if (open && filtered[hi]) pick(filtered[hi]); else setOpen(true); }
    else if (e.key === "Escape") { setOpen(false); setQ(""); }
  };

  return (
    <div className="sm-combo" ref={boxRef}>
      <div className={`sm-input-icon${open ? " is-open" : ""}`}>
        <Search size={15} />
        <input
          id={id}
          value={open ? q : (selected ? selected.label : "")}
          placeholder={selected && !open ? selected.label : placeholder}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setHi(0); }}
          onFocus={() => { setOpen(true); setQ(""); setHi(0); }}
          onKeyDown={onKey}
          autoComplete="off"
        />
        {selected && allowClear && !open && (
          <button type="button" className="sm-pw-toggle" tabIndex={-1} title="Clear" onClick={() => onChange("")}>
            <X size={14} />
          </button>
        )}
        <ChevronDown size={14} className="sm-combo-caret" style={{ transform: open ? "rotate(180deg)" : "none" }} />
      </div>
      {open && (
        <ul className="sm-combo-list" ref={listRef}>
          {filtered.map((o, i) => (
            <li
              key={o.value}
              className={`${i === hi ? "is-hi" : ""}${o.value === value ? " is-picked" : ""}`}
              onMouseDown={(e) => { e.preventDefault(); pick(o); }}
              onMouseEnter={() => setHi(i)}
            >
              <span className="sm-combo-label">{o.label}</span>
              {o.sub && <span className="sm-subtle sm-combo-sub">{o.sub}</span>}
              {o.value === value && <Check size={14} style={{ marginLeft: "auto", color: "var(--sage)" }} />}
            </li>
          ))}
          {filtered.length === 0 && <li className="sm-combo-empty">{emptyText}</li>}
        </ul>
      )}
    </div>
  );
}
