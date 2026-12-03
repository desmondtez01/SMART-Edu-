/* Hash a password with SHA-256 (Web Crypto). Client-side hashing keeps
   plaintext passwords out of storage, but this is still not a substitute
   for a real server-side auth system — see note in chat. */
export async function hashPassword(pw) {
  // crypto.subtle only exists on secure origins (https or localhost).
  if (!globalThis.crypto?.subtle) throw new Error("INSECURE_CONTEXT");
  const enc = new TextEncoder().encode(pw);
  const buf = await crypto.subtle.digest("SHA-256", enc);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
