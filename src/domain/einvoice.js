/* e-Invoice for LHDN MyInvois — data model, validation and a submit adapter.

   Ready-to-connect SANDBOX: the document builder and validator are real; the default adapter is a
   local MOCK that mimics MyInvois' submit → validate lifecycle so the whole flow can be exercised
   offline. Going live needs the school's own MyInvois credentials and a server-side proxy (the
   client secret must never ship in a browser/app) — implement `liveAdapter` below to call it.
   The field layout follows MyInvois' UBL 2.1 JSON v1.0 but is NOT certified: validate against LHDN's
   SDK and the sandbox before real submission. */

export const GENERAL_PUBLIC_TIN = "EI00000000010"; // consolidated buyer without a TIN (individual, Malaysian)
export const FOREIGN_BUYER_TIN = "EI00000000020";
export const SETTINGS_EINVOICE_ID = "einvoice-profile";

export const TAX_TYPES = [
  { code: "06", label: "Not applicable" },
  { code: "E", label: "Tax exemption" },
  { code: "02", label: "Service tax" },
  { code: "01", label: "Sales tax" },
];
export const INVOICE_TYPE_CODES = { invoice: "01", creditNote: "02", debitNote: "03", refundNote: "04" };
export const ENVIRONMENTS = [{ id: "sandbox", label: "Sandbox (mock, no real submission)" }, { id: "production", label: "Production (needs credentials)" }];

export const DEFAULT_PROFILE = {
  environment: "sandbox",
  supplierName: "", tin: "", brn: "", sstNo: "", msic: "85100", msicDescription: "Pre-primary and primary / general education",
  address: "", city: "", postcode: "", state: "", country: "MYS", phone: "", email: "",
  taxCode: "06", taxRate: 0, classificationCode: "010", currency: "MYR",
};

export function getProfile(data) {
  const saved = (data.settings || []).find((s) => s.id === SETTINGS_EINVOICE_ID);
  return { ...DEFAULT_PROFILE, ...(saved?.profile || {}) };
}

/** Buyer for a bill = the student's first guardian; the TIN falls back to the general-public TIN. */
export function buyerFor(data, bill) {
  const student = (data.students || []).find((s) => s.id === bill.studentId);
  const guardian = (data.users || []).find((u) => student?.parentIds?.includes(u.id));
  const b = bill.einvoiceBuyer || {};
  return {
    name: b.name || guardian?.name || student?.name || "",
    tin: b.tin || GENERAL_PUBLIC_TIN,
    idNo: b.idNo || "",
    email: b.email || guardian?.email || "",
    address: b.address || "",
  };
}

const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export function invoiceNumber(n, year = new Date().getFullYear()) {
  return `INV-${year}-${String(n).padStart(4, "0")}`;
}
export function nextInvoiceNo(bills, year = new Date().getFullYear()) {
  const max = bills.reduce((m, b) => {
    const hit = /^INV-(\d{4})-(\d+)$/.exec(b.invoiceNo || "");
    return hit && Number(hit[1]) === year ? Math.max(m, Number(hit[2])) : m;
  }, 0);
  return invoiceNumber(max + 1, year);
}

export function taxFor(bill, profile) {
  const rate = profile.taxCode === "06" || profile.taxCode === "E" ? 0 : Number(profile.taxRate) || 0;
  const taxable = r2(bill.amount);
  const tax = r2((taxable * rate) / 100);
  return { rate, taxable, tax, total: r2(taxable + tax) };
}

/** Blocking problems that LHDN would reject — shown to the user before anything is submitted. */
export function validateEinvoice(bill, profile, buyer) {
  const errs = [];
  if (!profile.supplierName?.trim()) errs.push("Supplier name is missing (e-Invoice settings).");
  if (!profile.tin?.trim()) errs.push("Supplier TIN is missing (e-Invoice settings).");
  if (!profile.brn?.trim()) errs.push("Supplier business registration number is missing.");
  if (!profile.msic?.trim()) errs.push("MSIC code is missing.");
  if (!profile.address?.trim() || !profile.city?.trim() || !profile.postcode?.trim()) errs.push("Supplier address (street, city, postcode) is incomplete.");
  if (!bill.invoiceNo) errs.push("Issue the invoice first so it has an invoice number.");
  if (!(Number(bill.amount) > 0)) errs.push("The bill amount must be above zero.");
  if (!buyer.name?.trim()) errs.push("Buyer name is missing.");
  if (!buyer.tin?.trim()) errs.push("Buyer TIN is missing (use the general-public TIN if the buyer has none).");
  if (buyer.tin && buyer.tin !== GENERAL_PUBLIC_TIN && buyer.tin !== FOREIGN_BUYER_TIN && !buyer.idNo?.trim()) errs.push("Buyer ID number (NRIC/passport/BRN) is required when a buyer TIN is given.");
  return errs;
}

/** MyInvois-style UBL JSON for one invoice. */
export function buildEinvoiceDocument(bill, profile, buyer, now = new Date()) {
  const { rate, taxable, tax, total } = taxFor(bill, profile);
  const iso = now.toISOString();
  const addr = (a) => ({ AddressLine: [{ Line: a.address || "" }], CityName: a.city || "", PostalZone: a.postcode || "", CountrySubentityCode: a.state || "", Country: { IdentificationCode: a.country || "MYS" } });
  return {
    _D: "urn:oasis:names:specification:ubl:schema:xsd:Invoice-2",
    Invoice: [{
      ID: bill.invoiceNo,
      IssueDate: bill.issuedDate || iso.slice(0, 10),
      IssueTime: `${iso.slice(11, 19)}Z`,
      InvoiceTypeCode: { _: INVOICE_TYPE_CODES.invoice, listVersionID: "1.0" },
      DocumentCurrencyCode: profile.currency || "MYR",
      AccountingSupplierParty: {
        Party: [{
          PartyIdentification: [{ ID: { _: profile.tin, schemeID: "TIN" } }, { ID: { _: profile.brn, schemeID: "BRN" } }, ...(profile.sstNo ? [{ ID: { _: profile.sstNo, schemeID: "SST" } }] : [])],
          IndustryClassificationCode: { _: profile.msic, name: profile.msicDescription },
          PartyLegalEntity: [{ RegistrationName: profile.supplierName }],
          PostalAddress: addr(profile),
          Contact: { Telephone: profile.phone || "", ElectronicMail: profile.email || "" },
        }],
      },
      AccountingCustomerParty: {
        Party: [{
          PartyIdentification: [{ ID: { _: buyer.tin, schemeID: "TIN" } }, ...(buyer.idNo ? [{ ID: { _: buyer.idNo, schemeID: "NRIC" } }] : [])],
          PartyLegalEntity: [{ RegistrationName: buyer.name }],
          PostalAddress: addr({ address: buyer.address, country: "MYS" }),
          Contact: { ElectronicMail: buyer.email || "" },
        }],
      },
      TaxTotal: [{ TaxAmount: { _: tax, currencyID: profile.currency }, TaxSubtotal: [{ TaxableAmount: taxable, TaxAmount: tax, TaxCategory: { ID: profile.taxCode, Percent: rate, TaxScheme: { ID: "OTH" } } }] }],
      LegalMonetaryTotal: { LineExtensionAmount: taxable, TaxExclusiveAmount: taxable, TaxInclusiveAmount: total, PayableAmount: total },
      InvoiceLine: [{
        ID: "1",
        InvoicedQuantity: { _: 1, unitCode: "C62" },
        LineExtensionAmount: taxable,
        Item: { Description: bill.description, CommodityClassification: [{ ItemClassificationCode: { _: profile.classificationCode, listID: "CLASS" } }] },
        Price: { PriceAmount: taxable },
        ItemPriceExtension: { Amount: taxable },
      }],
    }],
  };
}

/* ----------------------------- adapters ----------------------------- */

let mockSeq = 0;
const hex = (n) => n.toString(16).padStart(8, "0");

/** Local stand-in for MyInvois: submit → "Submitted"; getStatus → "Valid" with a UUID and long id. */
export const mockAdapter = {
  name: "mock",
  async submit(document, bill) {
    mockSeq += 1;
    const seed = hex(Date.now() % 0xffffffff) + hex(mockSeq * 2654435761 % 0xffffffff);
    return { status: "Submitted", submissionUid: `SUB-${seed}`, uuid: `MOCK-${seed}-${bill.invoiceNo}`, submittedAt: new Date().toISOString(), message: "Accepted by the sandbox mock — not sent to LHDN." };
  },
  async getStatus(einvoice) {
    if (einvoice.status === "Cancelled") return einvoice;
    return { ...einvoice, status: "Valid", validatedAt: new Date().toISOString(), longId: `MOCKLONG${einvoice.uuid.replace(/\W/g, "").toUpperCase()}`, message: "Validated by the sandbox mock." };
  },
  async cancel(einvoice, reason) {
    return { ...einvoice, status: "Cancelled", cancelledAt: new Date().toISOString(), cancelReason: reason, message: "Cancelled in the sandbox mock." };
  },
};

/** Placeholder for the real MyInvois call. Implement through YOUR backend: it holds the client id/secret,
    fetches the OAuth token and POSTs to /api/v1.0/documentsubmissions. Never call LHDN from the browser. */
export const liveAdapter = {
  name: "live",
  async submit() { throw new Error("Production e-Invoice is not connected yet. Add your MyInvois credentials to the server proxy (see EINVOICE_NOTES.md), then implement liveAdapter."); },
  async getStatus() { throw new Error("Production e-Invoice is not connected yet."); },
  async cancel() { throw new Error("Production e-Invoice is not connected yet."); },
};

export const adapterFor = (profile) => (profile.environment === "production" ? liveAdapter : mockAdapter);

export const EINVOICE_STATUS_TONE = { Submitted: "info", Valid: "ok", Invalid: "bad", Cancelled: "warn" };

/** LHDN allows cancelling a valid e-invoice within 72 hours of validation. */
export function canCancel(einvoice, now = Date.now()) {
  return einvoice?.status === "Valid" && now - new Date(einvoice.validatedAt).getTime() <= 72 * 3600 * 1000;
}

/* ---------- settings lock ----------
   The supplier profile is saved once, then locked. Changing it again needs a Manager: an Administrator raises an
   "einvoice" change request; approving it opens ONE edit window, and saving re-locks. A Manager can also unlock directly.
   Browser-side rule — server enforcement comes with the backend stage. */
export const getEinvoiceRecord = (data) => (data.settings || []).find((s) => s.id === SETTINGS_EINVOICE_ID) || null;

export function einvoiceLock(data) {
  const rec = getEinvoiceRecord(data);
  const pending = (data.changeRequests || []).find((r) => r.type === "einvoice" && r.status === "pending") || null;
  return { configured: !!rec, locked: !!rec && !rec.unlock, unlock: rec?.unlock || null, rec, pending };
}

const writeRecord = (data, rec) => ({ ...data, settings: [...(data.settings || []).filter((s) => s.id !== SETTINGS_EINVOICE_ID), rec] });

/** First save, or a save inside an approved edit window. Locks again afterwards. */
export function saveEinvoiceProfile(data, draft, user) {
  const lock = einvoiceLock(data);
  if (lock.configured && lock.locked) return { error: "e-Invoice settings are locked. A Manager must approve a change first." };
  const now = new Date().toISOString();
  const rec = {
    id: SETTINGS_EINVOICE_ID,
    profile: { ...draft, taxRate: Number(draft.taxRate) || 0 },
    lockedAt: now, lockedBy: user.id, lockedByName: user.name,
    version: (lock.rec?.version || 0) + 1,
  };
  return { data: writeRecord(data, rec) };
}

export function grantUnlock(data, { requestId = null, manager, direct = false }) {
  const rec = getEinvoiceRecord(data);
  if (!rec) return data;
  return writeRecord(data, { ...rec, unlock: { requestId, direct, approvedBy: manager.id, approvedByName: manager.name, approvedAt: new Date().toISOString() } });
}
export function relockEinvoice(data) {
  const rec = getEinvoiceRecord(data);
  if (!rec?.unlock) return data;
  const { unlock, ...rest } = rec; // eslint-disable-line no-unused-vars
  return writeRecord(data, rest);
}
