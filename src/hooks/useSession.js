import { useCallback, useEffect, useState } from "react";
import { LAST_SCHOOL_KEY, SESSION_KEY } from "../config/storageKeys";
import { storage } from "../services/storage";

/* Personal (per-browser) session: { schoolId, userId, support? }.
   A refresh keeps you signed in to the same school. */
export function useSession() {
  const [session, setSession] = useState(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await storage.get(SESSION_KEY, false);
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed?.schoolId && parsed?.userId) setSession(parsed);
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
      if (!next.support) await storage.set(LAST_SCHOOL_KEY, next.schoolId, false);
    } catch { /* session just won't survive a refresh */ }
  }, []);

  const endSession = useCallback(async () => {
    setSession(null);
    try { await storage.delete(SESSION_KEY, false); } catch { /* ignore */ }
  }, []);

  return { session, checked, startSession, endSession };
}
