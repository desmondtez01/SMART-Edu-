import { uid } from "../lib/ids";

/* Keeps payroll in step with the staff list so nobody is missed. Every teacher, administrator and manager
   account, and every office-staff record, gets a linked payroll record the moment it exists. New ones start as
   a draft (`needsSetup`, salary 0) that must be completed before a payroll run can be finalised.
   Returns the SAME object when nothing changed, so callers can cheaply skip a write. */
export function syncPayrollEmployees(data) {
  const current = data.payrollEmployees || [];
  const sources = [
    ...(data.users || []).filter((u) => ["teacher", "admin", "manager"].includes(u.role)).map((u) => ({ key: `u:${u.id}`, link: { userId: u.id }, name: u.name, position: u.title || "" })),
    ...(data.staff || []).map((s) => ({ key: `s:${s.id}`, link: { staffId: s.id }, name: s.name, position: s.role || s.title || s.position || "" })),
  ];
  const keyOf = (e) => (e.userId ? `u:${e.userId}` : e.staffId ? `s:${e.staffId}` : null);
  const byKey = new Map(current.filter((e) => keyOf(e)).map((e) => [keyOf(e), e]));
  let changed = false;
  const added = [];
  const seen = new Set();
  for (const src of sources) {
    seen.add(src.key);
    if (!byKey.has(src.key)) {
      added.push({
        id: uid("pe"), ...src.link, name: src.name, position: src.position, icNo: "", epfNo: "", socsoNo: "", taxNo: "",
        basicSalary: 0, allowances: [], deductions: [], married: false, children: 0,
        epfApplies: true, socsoApplies: true, eisApplies: true, pcbApplies: true, pcbOverride: "", active: true, needsSetup: true,
      });
      changed = true;
    }
  }
  const updated = current.map((e) => {
    const key = keyOf(e);
    if (!key) return e;
    const src = sources.find((s) => s.key === key);
    if (!src) {
      if (e.active === false && e.staffRemoved) return e;
      changed = true; // account removed → stop paying, but keep history
      return { ...e, active: false, staffRemoved: true };
    }
    if (e.name !== src.name) { changed = true; return { ...e, name: src.name }; }
    return e;
  });
  return changed ? { ...data, payrollEmployees: [...updated, ...added] } : data;
}

export const employeesNeedingSetup = (data) => (data.payrollEmployees || []).filter((e) => e.active !== false && e.needsSetup);
