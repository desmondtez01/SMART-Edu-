/* Malaysian payroll maths — pure functions, no UI. All statutory rates live in `DEFAULT_RATES`
   and are editable per school (settings record "payroll-rates"), because EPF / SOCSO / EIS / PCB
   rules change. The defaults are an ESTIMATE for convenience: the school remains responsible for
   verifying them against current KWSP, PERKESO and LHDN (PCB) schedules. */

export const DEFAULT_RATES = {
  epfEmployeePct: 11,
  epfEmployerPctLow: 13,      // monthly wage up to epfThreshold
  epfEmployerPctHigh: 12,     // monthly wage above epfThreshold
  epfThreshold: 5000,
  socsoEmployeePct: 0.5,
  socsoEmployerPct: 1.75,
  socsoWageCeiling: 6000,
  eisEmployeePct: 0.2,
  eisEmployerPct: 0.2,
  eisWageCeiling: 6000,
  pcbPersonalRelief: 9000,    // annual, individual
  pcbSpouseRelief: 4000,
  pcbChildRelief: 2000,       // per child
  epfReliefCap: 4000,         // annual EPF relief cap
  // Annual chargeable income brackets: income above `from` is taxed at `rate` % (cumulative base `base`).
  pcbBrackets: [
    { from: 0, rate: 0, base: 0 },
    { from: 5000, rate: 1, base: 0 },
    { from: 20000, rate: 3, base: 150 },
    { from: 35000, rate: 6, base: 600 },
    { from: 50000, rate: 11, base: 1500 },
    { from: 70000, rate: 19, base: 3700 },
    { from: 100000, rate: 25, base: 9400 },
    { from: 400000, rate: 26, base: 84400 },
    { from: 600000, rate: 28, base: 136400 },
    { from: 2000000, rate: 30, base: 528400 },
  ],
};

export const SETTINGS_RATES_ID = "payroll-rates";

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
export const round2 = (n) => Math.round((num(n) + Number.EPSILON) * 100) / 100;

export function getRates(data) {
  const saved = (data.settings || []).find((s) => s.id === SETTINGS_RATES_ID);
  return { ...DEFAULT_RATES, ...(saved?.rates || {}), pcbBrackets: saved?.rates?.pcbBrackets || DEFAULT_RATES.pcbBrackets };
}

export const sumItems = (items) => round2((items || []).reduce((s, i) => s + num(i.amount), 0));

/** Annual tax on chargeable income using the bracket table. */
export function annualTax(chargeable, brackets) {
  const income = Math.max(0, num(chargeable));
  const band = [...brackets].sort((a, b) => a.from - b.from).filter((b) => income > b.from).pop();
  if (!band) return 0;
  return round2(num(band.base) + ((income - band.from) * num(band.rate)) / 100);
}

/** Estimated monthly PCB: annualise the month, deduct reliefs, tax it, divide by 12. */
export function estimatePcb(employee, epfEmployee, socsoEmployee, grossMonthly, rates) {
  if (employee.pcbOverride !== undefined && employee.pcbOverride !== "" && employee.pcbOverride !== null) return round2(employee.pcbOverride);
  if (employee.pcbApplies === false) return 0;
  const annualGross = grossMonthly * 12;
  const epfRelief = Math.min(epfEmployee * 12, rates.epfReliefCap);
  const reliefs =
    rates.pcbPersonalRelief +
    (employee.married ? num(rates.pcbSpouseRelief) : 0) +
    num(employee.children) * num(rates.pcbChildRelief) +
    epfRelief +
    Math.min(socsoEmployee * 12, 350);
  const chargeable = Math.max(0, annualGross - reliefs);
  return round2(annualTax(chargeable, rates.pcbBrackets) / 12);
}

/** Full payslip for one employee for one month. `extra` = one-off { bonus, overtime, unpaidDeduction }. */
export function computePayslip(employee, rates, extra = {}) {
  const basic = num(employee.basicSalary);
  const allowances = (employee.allowances || []).map((a) => ({ label: a.label, amount: round2(a.amount) }));
  const bonus = round2(extra.bonus);
  const overtime = round2(extra.overtime);
  const gross = round2(basic + sumItems(allowances) + bonus + overtime);
  const wage = gross; // statutory base = total gross wages

  const epfOn = employee.epfApplies !== false;
  const socsoOn = employee.socsoApplies !== false;
  const eisOn = employee.eisApplies !== false;

  const epfEmployee = epfOn ? Math.ceil((wage * rates.epfEmployeePct) / 100) : 0; // KWSP rounds up to the next ringgit
  const epfEmployerPct = wage <= rates.epfThreshold ? rates.epfEmployerPctLow : rates.epfEmployerPctHigh;
  const epfEmployer = epfOn ? Math.ceil((wage * epfEmployerPct) / 100) : 0;
  const socsoBase = Math.min(wage, rates.socsoWageCeiling);
  const socsoEmployee = socsoOn ? round2((socsoBase * rates.socsoEmployeePct) / 100) : 0;
  const socsoEmployer = socsoOn ? round2((socsoBase * rates.socsoEmployerPct) / 100) : 0;
  const eisBase = Math.min(wage, rates.eisWageCeiling);
  const eisEmployee = eisOn ? round2((eisBase * rates.eisEmployeePct) / 100) : 0;
  const eisEmployer = eisOn ? round2((eisBase * rates.eisEmployerPct) / 100) : 0;
  const pcb = estimatePcb(employee, epfEmployee, socsoEmployee, gross, rates);

  const otherDeductions = (employee.deductions || []).map((d) => ({ label: d.label, amount: round2(d.amount) }));
  const unpaid = round2(extra.unpaidDeduction);
  const totalDeductions = round2(epfEmployee + socsoEmployee + eisEmployee + pcb + sumItems(otherDeductions) + unpaid);
  const net = round2(gross - totalDeductions);
  const employerCost = round2(gross + epfEmployer + socsoEmployer + eisEmployer);

  return {
    employeeId: employee.id, name: employee.name, position: employee.position || "",
    basic, allowances, bonus, overtime, gross,
    epfEmployee, epfEmployer, socsoEmployee, socsoEmployer, eisEmployee, eisEmployer, pcb,
    otherDeductions, unpaid, totalDeductions, net, employerCost,
  };
}

/** A payroll run for "YYYY-MM": one payslip per active employee. */
export function buildPayrollRun(employees, rates, month, extras = {}, uid) {
  const slips = employees
    .filter((e) => e.active !== false)
    .map((e) => computePayslip(e, rates, extras[e.id] || {}));
  const total = (k) => round2(slips.reduce((s, p) => s + p[k], 0));
  return {
    id: uid,
    month,
    createdAt: new Date().toISOString(),
    status: "finalised",
    slips,
    totals: {
      gross: total("gross"), net: total("net"), epfEmployee: total("epfEmployee"), epfEmployer: total("epfEmployer"),
      socso: round2(total("socsoEmployee") + total("socsoEmployer")), eis: round2(total("eisEmployee") + total("eisEmployer")),
      pcb: total("pcb"), employerCost: total("employerCost"),
    },
  };
}

export function validateEmployee(e) {
  if (!e.name?.trim()) return "Enter the employee's name.";
  if (!(num(e.basicSalary) > 0)) return "Enter a basic salary above zero.";
  return "";
}
