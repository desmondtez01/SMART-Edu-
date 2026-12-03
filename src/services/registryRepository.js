import { REGISTRY_KEY } from "../config/storageKeys";
import { buildDemoSchools, PLATFORM_ADMINS } from "../data/demoSchools";
import { storage } from "./storage";

/* Older stored registries lack newer top-level fields; fill them in on read. */
const normalize = (r) => ({ ...r, schools: r.schools || [], platformAdmins: r.platformAdmins || [], operatorAudit: r.operatorAudit || [] });

/* Platform-level registry: the list of registered schools/centers (with plan & subscription
   state) plus platform admin accounts. In a database this is the `schools` +
   `subscriptions` + `platform_admins` tables, readable only by the platform. */
export const registryRepository = {
  /** Loads the registry, seeding the demo centers on first run. */
  async load() {
    const raw = await storage.get(REGISTRY_KEY, true);
    if (raw == null) {
      const seed = { version: 2, schools: buildDemoSchools(), platformAdmins: PLATFORM_ADMINS, operatorAudit: [] };
      const seeded = JSON.stringify(seed);
      await storage.set(REGISTRY_KEY, seeded, true);
      return { raw: seeded, registry: seed };
    }
    return { raw, registry: normalize(JSON.parse(raw)) };
  },

  async save(registry) {
    const raw = JSON.stringify(registry);
    await storage.set(REGISTRY_KEY, raw, true);
    return raw;
  },

  async poll(lastRaw) {
    const raw = await storage.get(REGISTRY_KEY, true);
    if (raw == null || raw === lastRaw) return null;
    return { raw, registry: normalize(JSON.parse(raw)) };
  },
};
