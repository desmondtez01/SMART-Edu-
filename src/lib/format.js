export function money(n) {
  return `$${Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Money in a given currency; MYR is shown as "RM". Used by invoices, e-invoices and payroll. */
export function moneyIn(n, currency = "MYR") {
  const sym = currency === "MYR" ? "RM " : currency === "USD" ? "$" : `${currency} `;
  return `${sym}${Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
