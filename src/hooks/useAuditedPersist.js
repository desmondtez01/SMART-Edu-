import { useCallback } from "react";
import { diffForAudit } from "../domain/audit";
import { uid } from "../lib/ids";

/* Wraps `persist` so every write is diffed against the current data and appended
   to the audit log as immutable entries describing who changed what. Entries are
   only ever added — nothing in this path removes or rewrites existing log rows. */
export function useAuditedPersist(data, currentUser, persist) {
  return useCallback(async (next) => {
    if (!data || !currentUser) return persist(next);
    const changes = diffForAudit(data, next);
    if (changes.length === 0) return persist(next);
    const now = new Date().toISOString();
    const newEntries = changes.map((c) => ({
      id: uid("log"),
      at: now,
      actorId: currentUser.id,
      actorName: currentUser.name,
      actorRole: currentUser.role,
      action: c.action,
      entity: c.entity,
      detail: c.detail,
      fields: c.fields || null,
    }));
    // Append-only: preserve every existing entry, add the new ones on top.
    const auditLog = [...newEntries, ...(next.auditLog || data.auditLog || [])];
    return persist({ ...next, auditLog });
  }, [data, currentUser, persist]);
}
