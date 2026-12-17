import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, PenLine } from "lucide-react";
import { MIN_READ_MS, canSignSlot, fingerprintOf, isValidSignature, signDocument, signatureFor } from "../../domain/signatures";
import { fmtDate } from "../../lib/dates";

/* True once the reader has scrolled the end of the document into view AND had it open for a few seconds,
   so a document can't be signed unread. Attach `endRef` to an element placed after the last line. */
export function useReadGate() {
  const endRef = useRef(null);
  const [seenEnd, setSeenEnd] = useState(false);
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setWaited(true), MIN_READ_MS);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    const node = endRef.current;
    if (!node || typeof IntersectionObserver === "undefined") { setSeenEnd(true); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) setSeenEnd(true); }, { threshold: 0.9 });
    io.observe(node);
    return () => io.disconnect();
  }, []);
  return { endRef, seenEnd, waited, read: seenEnd && waited };
}

/* The fingerprint of the document content, computed once. */
export function useFingerprint(content) {
  const [fp, setFp] = useState("");
  const key = JSON.stringify(content);
  useEffect(() => {
    let alive = true;
    fingerprintOf(JSON.parse(key)).then((h) => { if (alive) setFp(h); }).catch(() => {});
    return () => { alive = false; };
  }, [key]);
  return fp;
}

/* A signature line inside the printable document: image + name/date, or an empty line to sign by hand. */
export function SignatureLine({ sig, fingerprint, label }) {
  const valid = isValidSignature(sig, fingerprint);
  return (
    <div>
      {valid ? (
        <div style={{ minHeight: 44, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
          <img src={sig.image} alt={`Signature of ${sig.signerName}`} style={{ maxHeight: 44, maxWidth: "100%" }} />
        </div>
      ) : <div style={{ minHeight: 44 }} />}
      <div className="sm-report-line" />
      {label}
      {valid && <div style={{ fontSize: 10, marginTop: 2 }}>{sig.signerName} · {fmtDate(sig.signedAt.slice(0, 10))}</div>}
      {sig && !valid && <div style={{ fontSize: 10, marginTop: 2, color: "var(--rust)" }}>Signature void — document changed</div>}
    </div>
  );
}

/* On-screen (never printed) status of every signature slot on a document, for every viewer including parents:
   who signed, when, in what role, and whether it still matches the document. */
export function SignatureSummary({ data, docKey, fingerprint, slots }) {
  return (
    <div className="sm-sign-panel sm-sign-summary" aria-label="Signature status">
      <strong><PenLine size={14} /> Signatures</strong>
      <ul>
        {slots.map(([slot, label]) => {
          const sig = signatureFor(data, docKey, slot);
          const valid = isValidSignature(sig, fingerprint);
          return (
            <li key={slot}>
              <span className="sm-subtle">{label}</span>
              {valid ? <span className="sm-sign-ok"><CheckCircle2 size={13} /> Signed by <strong>{sig.signerName}</strong> ({sig.signerRole}) · {new Date(sig.signedAt).toLocaleString()}</span>
                : sig ? <span className="sm-sign-void"><AlertCircle size={13} /> Void — the document changed after {sig.signerName} signed</span>
                  : <span className="sm-subtle">Awaiting signature</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* On-screen (never printed) control to e-sign one slot of a document. Disabled until the document has been read. */
export function SignaturePanel({ data, persist, user, docType, docKey, slot, slotLabel, fingerprint, read }) {
  const [agree, setAgree] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!persist || !user || !canSignSlot(user, slot)) return null;
  const existing = signatureFor(data, docKey, slot);
  const valid = isValidSignature(existing, fingerprint);

  if (valid) {
    return <div className="sm-sign-panel"><CheckCircle2 size={15} /> Signed as {slotLabel} by {existing.signerName} on {fmtDate(existing.signedAt.slice(0, 10))}.</div>;
  }
  if (!user.signature?.image) {
    return <div className="sm-sign-panel"><PenLine size={15} /> To sign as {slotLabel}, first save your e-signature in your Profile.</div>;
  }
  const ready = read && agree && password && fingerprint;
  const sign = async () => {
    setBusy(true); setError("");
    try {
      const res = await signDocument({ data, user, docType, docKey, slot, fingerprint, password });
      if (res.error) setError(res.error); else { await persist(res.data); setPassword(""); setAgree(false); }
    } catch { setError("Couldn't sign — please try again."); } finally { setBusy(false); }
  };
  return (
    <div className="sm-sign-panel">
      <strong><PenLine size={14} /> Sign as {slotLabel}</strong>
      {existing && <div className="sm-auth-error"><AlertCircle size={13} /> The document changed since it was last signed. Please review and sign again.</div>}
      {!read && <p className="sm-subtle" style={{ margin: "6px 0" }}>Scroll to the end of the document and review it to enable signing.</p>}
      <label className="sm-check"><input type="checkbox" checked={agree} disabled={!read} onChange={(e) => setAgree(e.target.checked)} /> I have read this document and confirm it is correct.</label>
      <div className="sm-inline-controls" style={{ marginTop: 8, flexWrap: "wrap" }}>
        <input type="password" aria-label="Confirm your password to sign" placeholder="Confirm your password" value={password} disabled={!read} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        <button type="button" className="sm-btn" disabled={!ready || busy} onClick={sign}><PenLine size={14} /> Sign</button>
      </div>
      {error && <div className="sm-auth-error" role="alert"><AlertCircle size={13} /> {error}</div>}
    </div>
  );
}
