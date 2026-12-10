export const todayISO = () => new Date().toISOString().slice(0, 10);

/* Locale used for display dates. Set once per render by App from the active
   language (parents can switch language; everyone else keeps the browser default). */
let dateLocale;
export const setDateLocale = (locale) => { dateLocale = locale; };

export const fmtDate = (iso) =>
  new Date(iso + "T00:00:00").toLocaleDateString(dateLocale, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

export function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return fmtDate(iso.slice(0, 10));
}

/** Local clock time ("09:42") from an ISO timestamp; "—" for records made before times were captured. */
export const fmtTime = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};
