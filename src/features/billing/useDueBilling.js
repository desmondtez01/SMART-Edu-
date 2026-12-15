import { useEffect, useRef } from "react";
import { runDueSchedules } from "../../domain/billing";
import { todayISO } from "../../lib/dates";

/* Issues any fee-plan invoices that have come due. Runs when staff open the app, when the tab becomes visible again
   and every 30 minutes, so a schedule fires even if nobody opens the Billing page. Duplicate-proof (see runDueSchedules).
   Real unattended scheduling (nobody logged in) needs a server cron — see STORE_LAUNCH.md. */
export function useDueBilling({ data, persist, user, enabled, issueInvoices }) {
  const latest = useRef({ data, persist, issueInvoices });
  latest.current = { data, persist, issueInvoices };
  const canRun = enabled && !!data && (user?.role === "admin" || user?.role === "manager");

  useEffect(() => {
    if (!canRun) return undefined;
    const check = () => {
      const { data: d, persist: save, issueInvoices: issue } = latest.current;
      if (!d || !(d.feePlans || []).some((p) => p.active)) return;
      const res = runDueSchedules(d, todayISO(), { issueInvoices: issue, actor: user });
      if (res.created > 0) save(res.data);
    };
    check();
    const id = setInterval(check, 30 * 60 * 1000);
    const onVis = () => { if (document.visibilityState === "visible") check(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", onVis); };
  }, [canRun, data?.schoolId, data?.feePlans, user]);
}
