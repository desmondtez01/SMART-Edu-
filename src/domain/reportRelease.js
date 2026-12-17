/* Report-card / results release schedule, per school (the dataset itself is the school scope).
   A record exists per academic year + term: { id, year, term, mode, releaseAt, setBy, setAt }.
   - no record            → released (how schools worked before this setting existed)
   - mode "now"           → released
   - mode "scheduled"     → hidden from parents until `releaseAt` (an ISO instant) has passed
   - mode "hold"          → hidden until staff change it
   Staff (Teacher / Admin / Manager) always see everything and get a "not released" badge.
   The clock is the viewer's device clock — a browser-side rule until the backend enforces it. */

export const RELEASE_MODES = {
  now: "Release now",
  scheduled: "Schedule a release date",
  hold: "Hold (don't release yet)",
};

export const releaseId = (year, term) => `${year ?? ""}:${term}`;
export const getRelease = (data, year, term) => (data.reportReleases || []).find((r) => r.id === releaseId(year, term)) || null;

export function releaseState(data, year, term, now = Date.now()) {
  const rec = getRelease(data, year, term);
  if (!rec || rec.mode === "now") return { released: true, status: rec ? "released" : "unset", rec, releaseAt: null };
  if (rec.mode === "hold") return { released: false, status: "held", rec, releaseAt: null };
  const at = rec.releaseAt ? new Date(rec.releaseAt).getTime() : NaN;
  if (Number.isNaN(at)) return { released: false, status: "held", rec, releaseAt: null };
  return at <= now ? { released: true, status: "released", rec, releaseAt: rec.releaseAt } : { released: false, status: "scheduled", rec, releaseAt: rec.releaseAt };
}
export const isReleased = (data, year, term, now) => releaseState(data, year, term, now).released;

export function setRelease(data, { year, term, mode, releaseAt }, user) {
  const id = releaseId(year, term);
  const rec = { id, year, term, mode, releaseAt: mode === "scheduled" ? releaseAt : "", setBy: user.id, setByName: user.name, setAt: new Date().toISOString() };
  return { ...data, reportReleases: [...(data.reportReleases || []).filter((r) => r.id !== id), rec] };
}
export const clearRelease = (data, year, term) => ({ ...data, reportReleases: (data.reportReleases || []).filter((r) => r.id !== releaseId(year, term)) });

export function releaseNotice(state) {
  if (state.released) return "";
  if (state.status === "scheduled") return `Scheduled for release on ${new Date(state.releaseAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}`;
  return "Results are not released yet — the school will release them soon.";
}

/** ISO instant ⇄ the "YYYY-MM-DDTHH:mm" string a datetime-local input uses (device-local time). */
export const toLocalInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : "");
