import { useState } from "react";
import { AlertCircle, Code2, RefreshCw, Save, Send, X } from "lucide-react";
import { Card } from "../../components/ui/Card";
import { ENVIRONMENTS, EINVOICE_STATUS_TONE, GENERAL_PUBLIC_TIN, SETTINGS_EINVOICE_ID, TAX_TYPES, adapterFor, buildEinvoiceDocument, buyerFor, canCancel, getProfile, validateEinvoice } from "../../domain/einvoice";

const PROFILE_FIELDS = [
  ["supplierName", "Legal name (as registered)"], ["tin", "Supplier TIN"], ["brn", "Business registration no. (BRN)"], ["sstNo", "SST registration no. (optional)"],
  ["msic", "MSIC code"], ["msicDescription", "MSIC description"], ["address", "Street address"], ["city", "City"], ["postcode", "Postcode"], ["state", "State code (e.g. 14 = KL)"],
  ["phone", "Phone"], ["email", "Email"], ["classificationCode", "Item classification code (verify with LHDN list)"],
];

/* Supplier profile + environment for LHDN MyInvois (Advanced plan). No credentials are stored here:
   production needs a server-side proxy that holds the client id/secret. */
export function EinvoiceSettings({ data, persist }) {
  const [draft, setDraft] = useState(() => getProfile(data));
  const [saved, setSaved] = useState(false);
  const set = (k, v) => { setDraft((d) => ({ ...d, [k]: v })); setSaved(false); };
  const save = () => {
    const rec = { id: SETTINGS_EINVOICE_ID, profile: { ...draft, taxRate: Number(draft.taxRate) || 0 } };
    persist({ ...data, settings: [...(data.settings || []).filter((s) => s.id !== SETTINGS_EINVOICE_ID), rec] });
    setSaved(true);
  };
  return (
    <Card title="e-Invoice settings" eyebrow="LHDN MyInvois · Advanced">
      <p className="sm-subtle">Runs in <strong>sandbox</strong> by default: documents are built and validated here and “submitted” to a local mock. Switch to Production only after connecting your MyInvois credentials through your server proxy — see EINVOICE_NOTES.md. Never type a client secret here.</p>
      <div className="sm-modal-grid">
        {PROFILE_FIELDS.map(([k, label]) => (
          <label key={k} className="sm-field"><span>{label}</span><input value={draft[k] || ""} onChange={(e) => set(k, e.target.value)} /></label>
        ))}
        <label className="sm-field"><span>Tax type</span>
          <select value={draft.taxCode} onChange={(e) => set("taxCode", e.target.value)}>{TAX_TYPES.map((t) => <option key={t.code} value={t.code}>{t.code} · {t.label}</option>)}</select>
        </label>
        <label className="sm-field"><span>Tax rate % (service/sales tax only)</span><input type="number" min="0" step="0.01" value={draft.taxRate} onChange={(e) => set("taxRate", e.target.value)} /></label>
        <label className="sm-field"><span>Environment</span>
          <select value={draft.environment} onChange={(e) => set("environment", e.target.value)}>{ENVIRONMENTS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select>
        </label>
      </div>
      <div className="sm-modal-actions">{saved && <span className="sm-subtle">Saved.</span>}<button className="sm-btn" onClick={save}><Save size={15} /> Save e-Invoice settings</button></div>
    </Card>
  );
}

/* One bill's e-invoice status and actions. `onChange(patch)` writes onto the bill. */
export function EinvoiceCell({ data, bill, onChange }) {
  const profile = getProfile(data);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showJson, setShowJson] = useState(false);
  const ei = bill.einvoice;
  const buyer = buyerFor(data, bill);
  const adapter = adapterFor(profile);

  const run = async (fn) => {
    setBusy(true); setError("");
    try { await fn(); } catch (e) { setError(e.message || "Something went wrong."); } finally { setBusy(false); }
  };
  const submit = () => run(async () => {
    const problems = validateEinvoice(bill, profile, buyer);
    if (problems.length) { setError(problems[0] + (problems.length > 1 ? ` (+${problems.length - 1} more)` : "")); return; }
    const doc = buildEinvoiceDocument(bill, profile, buyer);
    const res = await adapter.submit(doc, bill);
    onChange({ einvoice: { ...res, environment: adapter.name } });
  });
  const refresh = () => run(async () => onChange({ einvoice: await adapter.getStatus(ei) }));
  const cancel = () => run(async () => onChange({ einvoice: await adapter.cancel(ei, "Cancelled by school") }));

  return (
    <div>
      {ei ? <span className={`sm-status-badge sm-tone-${EINVOICE_STATUS_TONE[ei.status] || "info"}`}>{ei.status}{ei.environment === "mock" ? " · sandbox" : ""}</span> : <span className="sm-subtle">Not submitted</span>}
      <div className="sm-inline-controls" style={{ marginTop: 4, flexWrap: "wrap" }}>
        {!ei && <button className="sm-btn-ghost" disabled={busy || !bill.invoiceNo} title={bill.invoiceNo ? "" : "Issue the invoice first"} onClick={submit}><Send size={13} /> Submit</button>}
        {ei?.status === "Submitted" && <button className="sm-btn-ghost" disabled={busy} onClick={refresh}><RefreshCw size={13} /> Check status</button>}
        {canCancel(ei) && <button className="sm-btn-ghost" disabled={busy} onClick={cancel}>Cancel</button>}
        <button className="sm-icon-btn" aria-label="View e-invoice JSON" onClick={() => setShowJson(true)}><Code2 size={14} /></button>
      </div>
      {error && <div className="sm-auth-error" role="alert"><AlertCircle size={13} /> {error}</div>}
      {showJson && (
        <div className="sm-modal-overlay" onClick={() => setShowJson(false)}>
          <div className="sm-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 640 }}>
            <div className="sm-modal-head"><h3>e-Invoice document</h3><button className="sm-icon-btn" aria-label="Close" onClick={() => setShowJson(false)}><X size={16} /></button></div>
            {validateEinvoice(bill, profile, buyer).map((p) => <div key={p} className="sm-auth-error"><AlertCircle size={13} /> {p}</div>)}
            <p className="sm-subtle">Buyer TIN {buyer.tin}{buyer.tin === GENERAL_PUBLIC_TIN ? " (general public)" : ""}</p>
            <pre style={{ maxHeight: 360, overflow: "auto", fontSize: 11 }}>{JSON.stringify(buildEinvoiceDocument(bill, profile, buyer), null, 2)}</pre>
          </div>
        </div>
      )}
    </div>
  );
}
