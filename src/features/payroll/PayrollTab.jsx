import { useEffect, useMemo, useState } from "react";
import { AlertCircle, FileText, Plus, Save, Trash2, X } from "lucide-react";
import { useDeleteGuard } from "../../components/DeleteGuard";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { DEFAULT_RATES, SETTINGS_RATES_ID, buildPayrollRun, computePayslip, getRates, validateEmployee } from "../../domain/payroll";
import { moneyIn } from "../../lib/format";
import { uid } from "../../lib/ids";
import { employeesNeedingSetup, syncPayrollEmployees } from "../../domain/payrollSync";
import { PayslipModal } from "./PayslipModal";

const SECTIONS = [["employees", "Employees"], ["run", "Run payroll"], ["history", "History"], ["rates", "Statutory rates"]];
const thisMonth = () => new Date().toISOString().slice(0, 7);
const blankEmployee = () => ({ name: "", position: "", icNo: "", epfNo: "", socsoNo: "", taxNo: "", basicSalary: "", allowances: [], deductions: [], married: false, children: 0, epfApplies: true, socsoApplies: true, eisApplies: true, pcbApplies: true, pcbOverride: "", active: true });

/* Staff payroll (Advanced plan). Manager/Admin only — salary data is never exposed to teachers or parents. */
export function PayrollTab({ data, persist, user }) {
  const [section, setSection] = useState("employees");
  const rates = useMemo(() => getRates(data), [data]);
  const employees = data.payrollEmployees || [];
  const runs = data.payrollRuns || [];
  const pending = employeesNeedingSetup(data);

  // Existing schools (and staff added before Payroll was switched on) get their records on first open.
  useEffect(() => {
    const synced = syncPayrollEmployees(data);
    if (synced !== data) persist(synced);
  }, [data, persist]);

  return (
    <>
      {pending.length > 0 && (
        <div className="sm-auth-error" role="alert" style={{ marginBottom: 14 }}>
          <AlertCircle size={14} /> {pending.length} staff member{pending.length === 1 ? "" : "s"} still need payroll set up: {pending.map((e) => e.name).join(", ")}.
          {section !== "employees" && <button className="sm-link-btn" type="button" onClick={() => setSection("employees")}> Set up now</button>}
        </div>
      )}
      <div className="sm-inline-controls" role="tablist" style={{ marginBottom: 14, flexWrap: "wrap" }}>
        {SECTIONS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={section === id} className={section === id ? "sm-btn" : "sm-btn-ghost"} onClick={() => setSection(id)}>{label}</button>
        ))}
      </div>
      {section === "employees" && <Employees data={data} persist={persist} employees={employees} rates={rates} />}
      {section === "run" && <RunPayroll data={data} persist={persist} employees={employees} rates={rates} runs={runs} onDone={() => setSection("history")} />}
      {section === "history" && <History runs={runs} employees={employees} data={data} persist={persist} user={user} />}
      {section === "rates" && <Rates data={data} persist={persist} rates={rates} />}
    </>
  );
}

function Employees({ data, persist, employees, rates }) {
  const { requestDelete } = useDeleteGuard();
  const [form, setForm] = useState(null);
  const [error, setError] = useState("");
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const save = () => {
    const err = validateEmployee(form);
    if (err) { setError(err); return; }
    const rec = { ...form, needsSetup: false, basicSalary: Number(form.basicSalary), children: Number(form.children) || 0, name: form.name.trim() };
    const list = rec.id ? employees.map((e) => (e.id === rec.id ? rec : e)) : [...employees, { ...rec, id: uid("pe") }];
    persist({ ...data, payrollEmployees: list });
    setForm(null); setError("");
  };
  const remove = (id) => persist({ ...data, payrollEmployees: employees.filter((e) => e.id !== id) });
  const listEdit = (key, i, patch) => set(key, form[key].map((x, j) => (j === i ? { ...x, ...patch } : x)));

  return (
    <>
      <Card title="Payroll employees" eyebrow="Staff payroll" right={<button className="sm-btn" onClick={() => { setForm(blankEmployee()); setError(""); }}><Plus size={15} /> Add employee</button>}>
        <table className="sm-table">
          <thead><tr><th>Name</th><th>Position</th><th>Basic</th><th>Est. net</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {employees.map((e) => {
              const slip = computePayslip(e, rates);
              return (
                <tr key={e.id}>
                  <td><button className="sm-link-btn" onClick={() => { setForm({ ...e, pcbOverride: e.pcbOverride ?? "" }); setError(""); }}>{e.name}</button>{(e.userId || e.staffId) && <span className="sm-subtle"> · linked</span>}</td>
                  <td>{e.position || "—"}</td>
                  <td className="sm-mono">{moneyIn(e.basicSalary)}</td>
                  <td className="sm-mono">{moneyIn(slip.net)}</td>
                  <td>{e.needsSetup ? <span className="sm-tag">Needs setup</span> : e.active === false ? "Inactive" : "Active"}</td>
                  <td>{!(e.userId || e.staffId) && <button className="sm-icon-btn" aria-label={`Delete ${e.name}`} onClick={() => requestDelete({ label: `employee "${e.name}"`, detail: "Past payslips are kept in history.", onConfirm: () => remove(e.id) })}><Trash2 size={15} /></button>}</td>
                </tr>
              );
            })}
            {employees.length === 0 && <tr><td colSpan={6}><EmptyState text="No employees yet. Add the people you pay each month." /></td></tr>}
          </tbody>
        </table>
      </Card>
      {form && (
        <div className="sm-modal-overlay" onClick={() => setForm(null)}>
          <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 560, maxHeight: "90vh", overflowY: "auto" }}>
            <div className="sm-modal-head"><h3>{form.id ? "Edit employee" : "Add employee"}</h3><button className="sm-icon-btn" aria-label="Close" onClick={() => setForm(null)}><X size={16} /></button></div>
            <div className="sm-modal-grid">
              <label className="sm-field"><span>Full name</span><input value={form.name} onChange={(e) => set("name", e.target.value)} /></label>
              <label className="sm-field"><span>Position</span><input value={form.position} onChange={(e) => set("position", e.target.value)} /></label>
              <label className="sm-field"><span>IC / passport no.</span><input value={form.icNo} onChange={(e) => set("icNo", e.target.value)} /></label>
              <label className="sm-field"><span>Basic salary (RM / month)</span><input type="number" min="0" step="0.01" value={form.basicSalary} onChange={(e) => set("basicSalary", e.target.value)} /></label>
              <label className="sm-field"><span>EPF no.</span><input value={form.epfNo} onChange={(e) => set("epfNo", e.target.value)} /></label>
              <label className="sm-field"><span>SOCSO no.</span><input value={form.socsoNo} onChange={(e) => set("socsoNo", e.target.value)} /></label>
              <label className="sm-field"><span>Income tax no.</span><input value={form.taxNo} onChange={(e) => set("taxNo", e.target.value)} /></label>
              <label className="sm-field"><span>Children (for PCB relief)</span><input type="number" min="0" value={form.children} onChange={(e) => set("children", e.target.value)} /></label>
            </div>
            <ItemList title="Allowances" items={form.allowances} onAdd={() => set("allowances", [...form.allowances, { label: "", amount: "" }])} onEdit={(i, p) => listEdit("allowances", i, p)} onDel={(i) => set("allowances", form.allowances.filter((_, j) => j !== i))} />
            <ItemList title="Other deductions" items={form.deductions} onAdd={() => set("deductions", [...form.deductions, { label: "", amount: "" }])} onEdit={(i, p) => listEdit("deductions", i, p)} onDel={(i) => set("deductions", form.deductions.filter((_, j) => j !== i))} />
            <div className="sm-inline-controls" style={{ flexWrap: "wrap", margin: "10px 0" }}>
              {[["epfApplies", "EPF"], ["socsoApplies", "SOCSO"], ["eisApplies", "EIS"], ["pcbApplies", "PCB"], ["married", "Spouse relief"], ["active", "Active"]].map(([k, l]) => (
                <label key={k} className="sm-check"><input type="checkbox" checked={form[k] !== false && !!form[k]} onChange={(e) => set(k, e.target.checked)} /> {l}</label>
              ))}
            </div>
            <label className="sm-field"><span>PCB override (RM, optional — use the figure from your LHDN PCB schedule)</span><input type="number" min="0" step="0.01" value={form.pcbOverride} onChange={(e) => set("pcbOverride", e.target.value)} placeholder="Leave blank to estimate" /></label>
            {error && <div className="sm-auth-error"><AlertCircle size={14} /> {error}</div>}
            <div className="sm-modal-actions"><button className="sm-btn-ghost" onClick={() => setForm(null)}>Cancel</button><button className="sm-btn" onClick={save}><Save size={15} /> Save employee</button></div>
          </div>
        </div>
      )}
    </>
  );
}

function ItemList({ title, items, onAdd, onEdit, onDel }) {
  return (
    <div style={{ marginTop: 10 }}>
      <div className="sm-pending-head"><strong>{title}</strong><button type="button" className="sm-btn-ghost" onClick={onAdd}><Plus size={13} /> Add</button></div>
      {items.map((it, i) => (
        <div key={i} className="sm-inline-controls" style={{ marginTop: 6 }}>
          <input aria-label={`${title} label`} placeholder="Label" value={it.label} onChange={(e) => onEdit(i, { label: e.target.value })} />
          <input aria-label={`${title} amount`} type="number" min="0" step="0.01" placeholder="RM" value={it.amount} onChange={(e) => onEdit(i, { amount: e.target.value })} style={{ maxWidth: 110 }} />
          <button type="button" className="sm-icon-btn" aria-label="Remove" onClick={() => onDel(i)}><X size={14} /></button>
        </div>
      ))}
    </div>
  );
}

function RunPayroll({ data, persist, employees, rates, runs, onDone }) {
  const [month, setMonth] = useState(thisMonth());
  const [extras, setExtras] = useState({});
  const active = employees.filter((e) => e.active !== false);
  const unfinished = active.filter((e) => e.needsSetup);
  const existing = runs.find((r) => r.month === month);
  const setExtra = (id, k, v) => setExtras((x) => ({ ...x, [id]: { ...x[id], [k]: v } }));
  const preview = active.map((e) => computePayslip(e, rates, extras[e.id] || {}));
  const total = (k) => preview.reduce((s, p) => s + p[k], 0);
  const finalise = () => {
    const run = buildPayrollRun(employees, rates, month, extras, uid("pr"));
    persist({ ...data, payrollRuns: [run, ...runs.filter((r) => r.month !== month)] });
    onDone();
  };
  return (
    <Card title="Run monthly payroll" eyebrow="Staff payroll">
      <div className="sm-inline-controls" style={{ marginBottom: 12, flexWrap: "wrap" }}>
        <label className="sm-field" style={{ maxWidth: 200 }}><span>Pay month</span><input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></label>
        {existing && <span className="sm-subtle">A run for this month exists — finalising replaces it.</span>}
      </div>
      <table className="sm-table">
        <thead><tr><th>Employee</th><th>Bonus</th><th>Overtime</th><th>Unpaid leave</th><th>Gross</th><th>Deductions</th><th>Net</th></tr></thead>
        <tbody>
          {active.map((e, i) => (
            <tr key={e.id}>
              <td>{e.name}</td>
              {["bonus", "overtime", "unpaidDeduction"].map((k) => (
                <td key={k}><input aria-label={`${k} for ${e.name}`} type="number" min="0" step="0.01" style={{ maxWidth: 90 }} value={extras[e.id]?.[k] ?? ""} onChange={(ev) => setExtra(e.id, k, ev.target.value)} /></td>
              ))}
              <td className="sm-mono">{moneyIn(preview[i].gross)}</td>
              <td className="sm-mono">{moneyIn(preview[i].totalDeductions)}</td>
              <td className="sm-mono"><strong>{moneyIn(preview[i].net)}</strong></td>
            </tr>
          ))}
          {active.length === 0 && <tr><td colSpan={7}><EmptyState text="Add active employees first." /></td></tr>}
        </tbody>
        {active.length > 0 && <tfoot><tr><td colSpan={4}><strong>Totals</strong></td><td className="sm-mono">{moneyIn(total("gross"))}</td><td className="sm-mono">{moneyIn(total("totalDeductions"))}</td><td className="sm-mono"><strong>{moneyIn(total("net"))}</strong></td></tr></tfoot>}
      </table>
      {unfinished.length > 0 && <div className="sm-auth-error"><AlertCircle size={14} /> Finish payroll setup for {unfinished.map((e) => e.name).join(", ")} before running payroll.</div>}
      <div className="sm-modal-actions"><button className="sm-btn" disabled={active.length === 0 || !month || unfinished.length > 0} onClick={finalise}><Save size={15} /> Finalise payroll</button></div>
    </Card>
  );
}

function History({ runs, employees, data, persist, user }) {
  const [open, setOpen] = useState(runs[0]?.id || "");
  const [slipView, setSlipView] = useState(null);
  const run = runs.find((r) => r.id === open);
  return (
    <>
      <Card title="Payroll history" eyebrow="Staff payroll">
        {runs.length === 0 ? <EmptyState text="No payroll has been run yet." /> : (
          <table className="sm-table">
            <thead><tr><th>Month</th><th>Employees</th><th>Gross</th><th>Net</th><th>EPF (ee+er)</th><th>Employer cost</th><th></th></tr></thead>
            <tbody>
              {runs.map((r) => (
                <tr key={r.id}>
                  <td>{r.month}</td><td>{r.slips.length}</td>
                  <td className="sm-mono">{moneyIn(r.totals.gross)}</td><td className="sm-mono">{moneyIn(r.totals.net)}</td>
                  <td className="sm-mono">{moneyIn(r.totals.epfEmployee + r.totals.epfEmployer)}</td><td className="sm-mono">{moneyIn(r.totals.employerCost)}</td>
                  <td><button className="sm-btn-ghost" onClick={() => setOpen(r.id)}>Payslips</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      {run && (
        <Card title={`Payslips · ${run.month}`} eyebrow="Print or save as PDF">
          <table className="sm-table">
            <thead><tr><th>Employee</th><th>Gross</th><th>Deductions</th><th>Net</th><th></th></tr></thead>
            <tbody>
              {run.slips.map((s) => (
                <tr key={s.employeeId}>
                  <td>{s.name}</td><td className="sm-mono">{moneyIn(s.gross)}</td><td className="sm-mono">{moneyIn(s.totalDeductions)}</td><td className="sm-mono">{moneyIn(s.net)}</td>
                  <td><button className="sm-btn-ghost" onClick={() => setSlipView({ slip: s, month: run.month })}><FileText size={14} /> Payslip</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {slipView && <PayslipModal data={data} persist={persist} user={user} slip={slipView.slip} month={slipView.month} employee={employees.find((e) => e.id === slipView.slip.employeeId)} onClose={() => setSlipView(null)} />}
    </>
  );
}

const RATE_FIELDS = [
  ["epfEmployeePct", "EPF employee %"], ["epfEmployerPctLow", "EPF employer % (wage ≤ threshold)"], ["epfEmployerPctHigh", "EPF employer % (wage > threshold)"], ["epfThreshold", "EPF employer threshold (RM)"],
  ["socsoEmployeePct", "SOCSO employee %"], ["socsoEmployerPct", "SOCSO employer %"], ["socsoWageCeiling", "SOCSO wage ceiling (RM)"],
  ["eisEmployeePct", "EIS employee %"], ["eisEmployerPct", "EIS employer %"], ["eisWageCeiling", "EIS wage ceiling (RM)"],
  ["pcbPersonalRelief", "PCB personal relief (RM / yr)"], ["pcbSpouseRelief", "PCB spouse relief (RM / yr)"], ["pcbChildRelief", "PCB relief per child (RM / yr)"], ["epfReliefCap", "EPF relief cap (RM / yr)"],
];

function Rates({ data, persist, rates }) {
  const [draft, setDraft] = useState(() => Object.fromEntries(RATE_FIELDS.map(([k]) => [k, rates[k]])));
  const [saved, setSaved] = useState(false);
  const save = () => {
    const clean = Object.fromEntries(RATE_FIELDS.map(([k]) => [k, Number(draft[k]) || 0]));
    const rec = { id: SETTINGS_RATES_ID, rates: { ...clean, pcbBrackets: rates.pcbBrackets } };
    persist({ ...data, settings: [...(data.settings || []).filter((s) => s.id !== SETTINGS_RATES_ID), rec] });
    setSaved(true);
  };
  const reset = () => { setDraft(Object.fromEntries(RATE_FIELDS.map(([k]) => [k, DEFAULT_RATES[k]]))); setSaved(false); };
  return (
    <Card title="Statutory rates" eyebrow="Editable — verify against KWSP, PERKESO and LHDN">
      <p className="sm-subtle">Defaults are estimates and may be out of date. EPF is rounded up to the next ringgit. PCB uses a simplified annual-tax estimate; enter an override per employee to use your official PCB figure.</p>
      <div className="sm-modal-grid">
        {RATE_FIELDS.map(([k, label]) => (
          <label key={k} className="sm-field"><span>{label}</span><input type="number" step="0.01" min="0" value={draft[k]} onChange={(e) => { setDraft({ ...draft, [k]: e.target.value }); setSaved(false); }} /></label>
        ))}
      </div>
      <div className="sm-modal-actions">
        {saved && <span className="sm-subtle">Saved.</span>}
        <button className="sm-btn-ghost" onClick={reset}>Restore defaults</button>
        <button className="sm-btn" onClick={save}><Save size={15} /> Save rates</button>
      </div>
    </Card>
  );
}
