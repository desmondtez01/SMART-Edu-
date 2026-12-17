/* Cloud sync client (Supabase). Entirely optional: with no VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY the app runs in
   local mode exactly as before and the Supabase library is never even downloaded.

   The database is only reachable through three SQL functions (sync_head / sync_get / sync_put, see
   supabase/migrations/20260201000000_skyschool_sync_store.sql). The table itself has row-level security with no
   policies, so the public anon key cannot read or list rows directly. */

const URL = (import.meta.env.VITE_SUPABASE_URL || "").trim();
const KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim();

export const cloudConfigured = !!(URL && KEY);

let clientPromise = null;
const client = () => {
  if (!clientPromise) {
    clientPromise = import("@supabase/supabase-js").then(({ createClient }) =>
      createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }));
  }
  return clientPromise;
};

async function rpc(fn, args) {
  const sb = await client();
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(error.message || "Cloud request failed");
  return data;
}

export const cloud = {
  /** { version } or null when the document doesn't exist yet. */
  async head(key) {
    const rows = await rpc("sync_head", { p_key: key });
    const row = Array.isArray(rows) ? rows[0] : rows;
    return row ? { version: Number(row.version) } : null;
  },
  /** { body, version } or null. */
  async get(key) {
    const rows = await rpc("sync_get", { p_key: key });
    const row = Array.isArray(rows) ? rows[0] : rows;
    return row ? { body: row.body, version: Number(row.version) } : null;
  },
  /** Writes the document (last write wins) and resolves the new version. */
  async put(key, body) {
    return Number(await rpc("sync_put", { p_key: key, p_body: body }));
  },
};

/* ---- tiny status store so the UI can show "Cloud synced / Offline / Local only" ---- */
let status = { mode: cloudConfigured ? "cloud" : "local", state: cloudConfigured ? "idle" : "local", at: null, error: "" };
const listeners = new Set();
export const getSyncStatus = () => status;
export const setSyncStatus = (patch) => { status = { ...status, ...patch }; listeners.forEach((l) => l()); };
export const subscribeSyncStatus = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const pollIntervalMs = () => (cloudConfigured ? 6000 : 3500);
