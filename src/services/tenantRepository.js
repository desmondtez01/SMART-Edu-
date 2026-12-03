import { tenantBackupKey, tenantDataKey } from "../config/storageKeys";
import { buildEmptyTenantData, buildSampleTenantData } from "../data/tenantSeed";
import { assertTenant, withTenant } from "../tenancy/tenantData";
import { storage } from "./storage";

/* Persistence boundary for ONE school's dataset. Every method takes the School ID, builds
   the storage key from it, and verifies the data really belongs to that school.
   Swap this file for API calls (…/schools/:schoolId/data) to move to a real backend. */
export const tenantRepository = {
  /** Loads a school's dataset, seeding it on first access. Throws on unreadable/foreign data. */
  async load(school) {
    const key = tenantDataKey(school.schoolId);
    const raw = await storage.get(key, true);
    if (raw == null) {
      // Only the built-in demo schools self-seed. A real school's dataset is created at
      // registration; if it is somehow missing, start empty (nobody can sign in) rather than invent accounts.
      const seed = school.demo ? buildSampleTenantData(school) : buildEmptyTenantData(school, null);
      const stamped = withTenant(seed, school.schoolId);
      const seeded = JSON.stringify(stamped);
      await storage.set(key, seeded, true);
      return { raw: seeded, data: stamped };
    }
    // Parse/tenant errors propagate (error screen) instead of silently replacing stored data.
    const data = assertTenant(JSON.parse(raw), school.schoolId);
    return { raw, data };
  },

  /** Creates a dataset for a newly registered school. */
  async create(schoolId, data) {
    const stamped = withTenant(data, schoolId);
    await storage.set(tenantDataKey(schoolId), JSON.stringify(stamped), true);
    return stamped;
  },

  /** Writes the dataset (stamped with the tenant) and resolves the serialized string. */
  async save(schoolId, data) {
    const raw = JSON.stringify(assertTenant(data, schoolId));
    await storage.set(tenantDataKey(schoolId), raw, true);
    return raw;
  },

  /** Resolves { raw, data } only if storage differs from `lastRaw`; otherwise null. */
  async poll(schoolId, lastRaw) {
    const raw = await storage.get(tenantDataKey(schoolId), true);
    if (raw == null || raw === lastRaw) return null;
    return { raw, data: assertTenant(JSON.parse(raw), schoolId) };
  },

  /** Cheap read-only usage counts for the platform console (never seeds). */
  async peekCounts(schoolId) {
    const raw = await storage.get(tenantDataKey(schoolId), true);
    if (raw == null) return null;
    try {
      const d = JSON.parse(raw);
      return { students: (d.students || []).length, staff: (d.users || []).filter((u) => u.role === "teacher").length };
    } catch {
      return null;
    }
  },

  /** Operator tools: keep the current dataset as the school's single restore point. */
  async backup(schoolId) {
    const raw = await storage.get(tenantDataKey(schoolId), true);
    if (raw != null) await storage.set(tenantBackupKey(schoolId), JSON.stringify({ at: new Date().toISOString(), raw }), true);
  },

  async backupInfo(schoolId) {
    const raw = await storage.get(tenantBackupKey(schoolId), true);
    try { return raw ? { at: JSON.parse(raw).at } : null; } catch { return null; }
  },

  /** Puts the restore point back (still checked against the school's ID). */
  async restoreBackup(schoolId) {
    const stored = await storage.get(tenantBackupKey(schoolId), true);
    if (!stored) throw new Error("No backup to restore.");
    const { raw } = JSON.parse(stored);
    assertTenant(JSON.parse(raw), schoolId);
    await storage.set(tenantDataKey(schoolId), raw, true);
  },
};
