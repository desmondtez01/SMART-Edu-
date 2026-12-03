import { RECENT_SCHOOLS_KEY } from "../config/storageKeys";
import { storage } from "./storage";

/* School IDs this browser has SUCCESSFULLY signed in to — and nothing else. There is no
   public directory of schools; this per-device list is only a convenience for returning
   users. It holds IDs, never names, usernames or passwords. */
const MAX = 6;

async function read() {
  try {
    const raw = await storage.get(RECENT_SCHOOLS_KEY, false);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

const write = (list) => storage.set(RECENT_SCHOOLS_KEY, JSON.stringify(list), false).catch(() => {});

export const recentSchools = {
  list: read,
  async remember(schoolId) {
    const list = await read();
    await write([schoolId, ...list.filter((id) => id !== schoolId)].slice(0, MAX));
  },
  async forget(schoolId) {
    const list = await read();
    const next = list.filter((id) => id !== schoolId);
    await write(next);
    return next;
  },
  async clear() {
    try { await storage.delete(RECENT_SCHOOLS_KEY, false); } catch { /* ignore */ }
    return [];
  },
};
