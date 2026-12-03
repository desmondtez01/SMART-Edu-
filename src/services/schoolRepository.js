import { STORAGE_KEY } from "../config/storageKeys";
import { SEED } from "../data/seed";
import { storage } from "./storage";

/* Persistence boundary for the whole-school dataset.
 *
 * Today the dataset is one JSON document with last-write-wins semantics. Every
 * method returns the raw string alongside the parsed data so callers can cheaply
 * detect "has anything changed?" by comparing strings.
 *
 * To move to a real backend, keep this interface (load / save / poll) and swap
 * the implementation for API calls — hooks and components don't need to change.
 */
export const schoolRepository = {
  /** Loads the dataset, seeding demo data on first run. Throws if stored data is unreadable. */
  async load() {
    const raw = await storage.get(STORAGE_KEY, true);
    if (raw == null) {
      const seeded = JSON.stringify(SEED);
      await storage.set(STORAGE_KEY, seeded, true);
      return { raw: seeded, data: SEED };
    }
    // A parse error propagates (shown as an error screen) rather than silently
    // replacing the stored data with the demo seed.
    return { raw, data: JSON.parse(raw) };
  },

  /** Writes the dataset and resolves the serialized string that was stored. */
  async save(data) {
    const raw = JSON.stringify(data);
    await storage.set(STORAGE_KEY, raw, true);
    return raw;
  },

  /** Resolves { raw, data } only if storage differs from `lastRaw`; otherwise null. */
  async poll(lastRaw) {
    const raw = await storage.get(STORAGE_KEY, true);
    if (raw == null || raw === lastRaw) return null;
    return { raw, data: JSON.parse(raw) };
  },
};
