import { useCallback, useEffect, useState } from "react";
import { SESSION_KEY } from "../config/storageKeys";
import { recentSchools } from "../services/recentSchools";
import { storage } from "../services/storage";

/* Personal (per-browser) school session: { schoolId, userId }. A refresh keeps you signed
   in to the same school. Successful sign-ins are added to this device's recent School IDs.
   Operators use a separate session (useOperatorSession) so the two never mix. */
export function useSession() {
  const [session, setSession] = useState(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await storage.get(SESSION_KEY, false);
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed?.schoolId && parsed?.userId) setSession({ schoolId: parsed.schoolId, userId: parsed.userId });
      } catch {
        /* no usable session */
      }
      setChecked(true);
    })();
  }, []);

  const startSession = useCallback(async (next) => {
    setSession(next);
    try {
      await storage.set(SESSION_KEY, JSON.stringify(next), false);
      await recentSchools.remember(next.schoolId);
    } catch { /* session just won't survive a refresh */ }
  }, []);

  const endSession = useCallback(async () => {
    setSession(null);
    try { await storage.delete(SESSION_KEY, false); } catch { /* ignore */ }
  }, []);

  return { session, checked, startSession, endSession };
}
