import { useCallback, useEffect, useState } from "react";
import { SESSION_KEY } from "../config/storageKeys";
import { storage } from "../services/storage";

/* Personal (per-browser) session so a refresh keeps you signed in. */
export function useSession(users) {
  const [userId, setUserId] = useState(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const id = await storage.get(SESSION_KEY, false);
        if (id) setUserId(id);
      } catch {
        /* no session yet */
      }
      setChecked(true);
    })();
  }, []);

  const signIn = useCallback(async (id) => {
    setUserId(id);
    try { await storage.set(SESSION_KEY, id, false); } catch { /* session just won't survive a refresh */ }
  }, []);

  const signOut = useCallback(async () => {
    setUserId(null);
    try { await storage.delete(SESSION_KEY, false); } catch { /* ignore */ }
  }, []);

  const user = users?.find((u) => u.id === userId) || null;
  return { user, checked, signIn, signOut };
}
