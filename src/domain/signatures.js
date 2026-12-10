import { hashPassword } from "../lib/crypto";
import { uid } from "../lib/ids";

/* E-signatures. A signature is bound to a fingerprint (SHA-256) of the exact document content, so if the
   content changes afterwards the signature is shown as void instead of silently carrying over.
   Browser-side only: this is a simple electronic signature with an audit trail, not a certified digital
   signature (e.g. MSC Trustgate) — say so to anyone who needs legal-grade signing. */

export const MIN_READ_MS = 3000;

export const fingerprintOf = (content) => hashPassword(JSON.stringify(content));

export const signatureFor = (data, docKey, slot) =>
  (data.signatures || []).find((s) => s.docKey === docKey && s.slot === slot) || null;

export const isValidSignature = (sig, fingerprint) => !!sig && !!fingerprint && sig.fingerprint === fingerprint;

/** Who may fill which slot. Teachers sign as class teacher; admins/managers sign everything else. */
export const canSignSlot = (user, slot) => (slot === "teacher" ? user.role === "teacher" : user.role === "admin" || user.role === "manager");

export async function signDocument({ data, user, docType, docKey, slot, fingerprint, password }) {
  if (!user.signature?.image) return { error: "Save your e-signature in your Profile first." };
  if (!canSignSlot(user, slot)) return { error: "Your role can't sign this part of the document." };
  if ((await hashPassword(password)) !== user.passwordHash) return { error: "That password isn't right." };
  const record = {
    id: uid("sig"), docType, docKey, slot, fingerprint,
    signerId: user.id, signerName: user.name, signerRole: user.role,
    image: user.signature.image, signedAt: new Date().toISOString(),
  };
  const others = (data.signatures || []).filter((s) => !(s.docKey === docKey && s.slot === slot));
  return { data: { ...data, signatures: [...others, record] } };
}
