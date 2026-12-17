/* Storage adapter — the ONLY file that touches browser/host storage.
 *
 * - Personal keys (session, language, recent schools) always stay on this device.
 * - Shared keys (the school registry and each school's dataset, keyed by School ID) go to the cloud database when
 *   Supabase is configured (see cloud.js), and are mirrored to this device as an offline copy. Without Supabase
 *   they live in localStorage exactly like before, so `npm run dev` works with no setup.
 *
 * Cloud rules:
 *  - The cloud copy is the source of truth. Reads compare the cheap version number first and only download the
 *    document when it changed.
 *  - If the cloud has no copy yet but this device does (you just connected a database), the device copy is uploaded
 *    once so existing data isn't lost.
 *  - If the cloud can't be reached, reads fall back to the device copy and writes are kept on the device and reported
 *    as failed so the UI warns the user.
 *
 * The prototype was written for the Claude artifact sandbox, which injects `window.storage.{get,set,delete}`; it is
 * used when present.
 */
import { cloud, cloudConfigured, setSyncStatus } from "./cloud";

const hostStorage = () =>
  typeof window !== "undefined" && window.storage && typeof window.storage.get === "function"
    ? window.storage
    : null;

const scoped = (key, shared) => `${shared ? "shared" : "local"}|${key}`;

const localGet = async (key, shared) => {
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
};
const localSet = async (key, value, shared) => {
  const host = hostStorage();
  if (host) return host.set(key, value, shared);
  window.localStorage.setItem(scoped(key, shared), value);
};

const cache = new Map(); // key -> { version, body } last seen in the cloud
const viaCloud = (shared) => shared && cloudConfigured && !hostStorage();
const online = () => setSyncStatus({ state: "ok", at: new Date().toISOString(), error: "" });
const offline = (e) => setSyncStatus({ state: "offline", error: e?.message || "Can't reach the cloud database" });

export const storage = {
  /** Resolves the stored string, or null when the key doesn't exist. */
  async get(key, shared = false) {
    if (!viaCloud(shared)) return localGet(key, shared);
    try {
      const head = await cloud.head(key);
      if (!head) {
        const local = await localGet(key, true);
        if (local != null) {
          const version = await cloud.put(key, local); // first connection: promote this device's data
          cache.set(key, { version, body: local });
        }
        online();
        return local;
      }
      const hit = cache.get(key);
      if (hit && hit.version === head.version) { online(); return hit.body; }
      const doc = await cloud.get(key);
      if (!doc) { online(); return null; }
      cache.set(key, doc);
      await localSet(key, doc.body, true).catch(() => {});
      online();
      return doc.body;
    } catch (e) {
      offline(e);
      return localGet(key, true);
    }
  },

  /** Rejects if the write fails (quota, offline, host error) so callers can surface it. */
  async set(key, value, shared = false) {
    if (!viaCloud(shared)) return localSet(key, value, shared);
    try {
      const version = await cloud.put(key, value);
      cache.set(key, { version, body: value });
      await localSet(key, value, true).catch(() => {});
      online();
    } catch (e) {
      offline(e);
      await localSet(key, value, true).catch(() => {});
      throw new Error("Cloud sync is unavailable — this change is only saved on this device for now.");
    }
  },

  async delete(key, shared = false) {
    const host = hostStorage();
    if (host) return host.delete(key, shared);
    cache.delete(key);
    window.localStorage.removeItem(scoped(key, shared));
  },
};
