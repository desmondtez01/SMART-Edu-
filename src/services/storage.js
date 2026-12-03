/* Storage adapter — the ONLY file that touches browser/host storage.
 *
 * The prototype was written for the Claude artifact sandbox, which injects
 * `window.storage.{get,set,delete}(key, shared)`. That API doesn't exist in a
 * normal browser, so we use it when present and fall back to localStorage.
 *
 * `shared` mirrors the host API: shared keys are meant to be visible to every
 * user of the app, personal keys only to this browser. localStorage can't
 * actually share anything between users, so outside the sandbox "shared" data is
 * per-browser. Replacing this adapter (or schoolRepository.js) with real API
 * calls is the intended path to a multi-user backend.
 */
const hostStorage = () =>
  typeof window !== "undefined" && window.storage && typeof window.storage.get === "function"
    ? window.storage
    : null;

const scoped = (key, shared) => `smart-edu:${shared ? "shared" : "local"}:${key}`;

export const storage = {
  /** Resolves the stored string, or null when the key doesn't exist. */
  async get(key, shared = false) {
    const host = hostStorage();
    if (host) {
      try {
        const res = await host.get(key, shared);
        return res && res.value != null ? res.value : null;
      } catch {
        return null; // the host API throws for a missing key
      }
    }
    return window.localStorage.getItem(scoped(key, shared));
  },

  /** Rejects if the write fails (quota, private mode, host error) so callers can surface it. */
  async set(key, value, shared = false) {
    const host = hostStorage();
    if (host) return host.set(key, value, shared);
    window.localStorage.setItem(scoped(key, shared), value);
  },

  async delete(key, shared = false) {
    const host = hostStorage();
    if (host) return host.delete(key, shared);
    window.localStorage.removeItem(scoped(key, shared));
  },
};
