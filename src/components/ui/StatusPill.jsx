export function StatusPill({ status, label }) {
  return <span className={`sm-pill sm-pill-${status}`}>{label || status}</span>;
}
