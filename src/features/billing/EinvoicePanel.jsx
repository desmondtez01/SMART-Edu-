import { useState } from "react";
import { AlertCircle, Clock3, Code2, Lock, RefreshCw, Save, Send, ShieldCheck, Unlock, X } from "lucide-react";
import { timeAgo } from "../../lib/dates";
import { uid } from "../../lib/ids";
import { ENVIRONMENTS, EINVOICE_STATUS_TONE, GENERAL_PUBLIC_TIN, TAX_TYPES, adapterFor, buildEinvoiceDocument, buyerFor, canCancel, einvoiceLock, getProfile, grantUnlock, relockEinvoice, saveEinvoiceProfile, validateEinvoice } from "../../domain/einvoice";

const REQUIRED = [["supplierName", "legal name"], ["tin", "TIN"], ["brn", "BRN"], ["address", "address"], ["city", "city"], ["postcode", "postcode"]];
const PROFILE_FIELDS = [
  ["supplierName", "Legal name (as registered)"], ["tin", "Supplier TIN"], ["brn", "Business registration no. (BRN)"], ["sstNo", "SST registration no. (optional)"],
  ["msic", "MSIC code"], ["msicDescription", "MSIC description"], ["address", "Street address"], ["city", "City"], ["postcode", "Postcode"], ["state", "State code (e.g. 14 = KL)"],
  ["phone", "Phone"], ["email", "Email"], ["classificationCode", "Item classification code (verify with LHDN list)"],
];

/* Supplier profile + environment for LHDN MyInvois (Advanced plan), shown in a dialog.
   First save locks it. Later changes need Manager approval (request → approve → one edit window → re-lock).
   No credentials are stored here: production needs a server-side proxy that holds the client id/secret. */
export function EinvoiceSettingsModal({ data, persist, user, onClose }) {
  const lock = einvoiceLock(data);
  const isManager = user.role === "manager";
  const readOnly = lock.configured && lock.locked;
  const [draft, setDraft] = useState(() => getProfile(data));
  const [reason, setReason] = useState("");
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }));

  const save = () => {
    setError("");
    const missing = REQUIRED.filter(([k]) => !String(draft[k] || "").trim()).map(([, l]) => l);
    if (missing.length) return setError(`Fill in: ${missing.join(", ")}. These lock after saving.`);
    const res = saveEinvoiceProfile(data, draft, user);
    if (res.error) return setError(res.error);
    persist(res.data);
    onClose();
  };
  const request = () => {
    if (reason.trim().length < 5) return setError("Tell the Manager why the settings need to change.");
    const req = { id: uid("cr"), type: "einvoice", studentId: null, fromValue: "locked", toValue: "unlock", reason: reason.trim(), requestedBy: user.id, requestedAt: new Date().toISOString(), status: "pending", decidedBy: null, decidedAt: null, decisionNote: "" };
    persist({ ...data, changeRequests: [req, ...(data.changeRequests || [])] });
    setAsking(false); setReason("");
  };

  return (
    <div className="sm-modal-overlay" onClick={onClose}>
      <div className="sm-modal bl-einv-modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 700 }}>
        <div className="sm-modal-head">
          <h3>e-Invoice settings {readOnly && <Lock size={15} style={{ verticalAlign: "-2px", color: "var(--ink-soft)" }} />}</h3>
          <button className="sm-icon-btn" type="button" aria-label="Close" onClick={onClose}><X size={16} /></button>
        </div>
        {!lock.configured && <div className="tt-banner"><ShieldCheck size={14} /> First-time setup. After you save, these registration and tax details lock; changing them later needs Manager approval.</div>}
        {readOnly && <div className="tt-banner"><Lock size={14} /> Locked since {new Date(lock.rec.lockedAt).toLocaleDateString()} by {lock.rec.lockedByName || "staff"}. Read-only.</div>}
        {lock.unlock && <div className="tt-banner"><Unlock size={14} /> Edit window approved by {lock.unlock.approvedByName}{lock.unlock.direct ? " (direct unlock)" : ""}. Saving re-locks these settings.</div>}
        <p className="sm-subtle">Runs in <strong>sandbox</strong> by default: documents are built and validated here and “submitted” to a local mock. Switch to Production only after connecting your MyInvois credentials through your server proxy — see EINVOICE_NOTES.md. Never type a client secret here.</p>
        <fieldset className="bl-fieldset" disabled={readOnly}>
          <div className="sm-modal-grid">
            {PROFILE_FIELDS.map(([k, label]) => (
              <label key={k} className="sm-field"><span>{label}</span><input value={draft[k] || ""} onChange={(e) => set(k, e.target.value)} readOnly={readOnly} /></label>
            ))}
            <label className="sm-field"><span>Tax type</span>
              <select value={draft.taxCode} onChange={(e) => set("taxCode", e.target.value)}>{TAX_TYPES.map((t) => <option key={t.code} value={t.code}>{t.code} · {t.label}</option>)}</select>
            </label>
            <label className="sm-field"><span>Tax rate % (service/sales tax only)</span><input type="number" min="0" step="0.01" value={draft.taxRate} onChange={(e) => set("taxRate", e.target.value)} /></label>
            <label className="sm-field"><span>Environment</span>
              <select value={draft.environment} onChange={(e) => set("environment", e.target.value)}>{ENVIRONMENTS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select>
            </label>
          </div>
        </fieldset>

        {lock.pending && !isManager && <div className="tt-banner"><Clock3 size={14} /> Change request sent {timeAgo(lock.pending.requestedAt)} — waiting for a Manager to approve. “{lock.pending.reason}”</div>}
        {lock.pending && isManager && <div className="tt-banner"><Clock3 size={14} /> An Administrator asked for a change: “{lock.pending.reason}”. Approve it under <strong>Approvals</strong>, or unlock directly below.</div>}
        {asking && (
          <label className="sm-field" style={{ marginTop: 8 }}><span>Why does this need to change?</span>
            <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Our SST registration number was issued last week" />
          </label>
        )}
        {error && <div className="sm-auth-error" role="alert"><AlertCircle size={14} /> {error}</div>}

        <div className="sm-modal-actions">
          {readOnly && !isManager && !lock.pending && !asking && <button className="sm-btn-ghost" type="button" onClick={() => setAsking(true)}><Send size={14} /> Request change</button>}
          {readOnly && !isManager && asking && <><button className="sm-btn-ghost" type="button" onClick={() => setAsking(false)}>Back</button><button className="sm-btn" type="button" onClick={request}><Send size={14} /> Send to Manager</button></>}
          {readOnly && isManager && <button className="sm-btn-ghost" type="button" onClick={() => persist(grantUnlock(data, { manager: user, direct: true }))}><Unlock size={14} /> Unlock to edit</button>}
          {lock.unlock && isManager && <button className="sm-btn-ghost" type="button" onClick={() => persist(relockEinvoice(data))}><Lock size={14} /> Re-lock without changes</button>}
          {!asking && <button className="sm-btn-ghost" type="button" onClick={onClose}>{readOnly ? "Close" : "Cancel"}</button>}
          {!readOnly && <button className="sm-btn" type="button" onClick={save}><Save size={15} /> Save &amp; Close</button>}
        </div>
      </div>
    </div>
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
