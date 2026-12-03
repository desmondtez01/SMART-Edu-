/* Readable temporary passwords (no look-alike characters), e.g. "Kb7-Tm4q-Xp9". Always contains
   letters and digits so it also satisfies the password-strength rule. */
const ALPHA = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ";
const DIGITS = "23456789";

const pick = (set, n) => {
  const buf = new Uint32Array(n);
  crypto.getRandomValues(buf);
  return Array.from(buf, (v) => set[v % set.length]).join("");
};

export function generateTempPassword() {
  return `${pick(ALPHA, 3)}${pick(DIGITS, 1)}-${pick(ALPHA, 4)}-${pick(ALPHA, 2)}${pick(DIGITS, 2)}`;
}
