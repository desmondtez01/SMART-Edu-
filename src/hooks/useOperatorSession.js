import { useCallback, useEffect, useState } from "react";
import { OPERATOR_SESSION_KEY } from "../config/storageKeys";
import { storage } from "../services/storage";

/* Operator (platform) session: { operatorId }. Kept apart from school sessions on purpose. */
export function useOperatorSession() {
  const [session, setSession] = useState(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await storage.get(OPERATOR_SESSION_KEY, false);
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed?.operatorId) setSession({ operatorId: parsed.operatorId });
      } catch { /* none */ }
      setChecked(true);
    })();
  }, []);

  const start = useCallback(async (next) => {
    setSession(next);
    try { await storage.set(OPERATOR_SESSION_KEY, JSON.stringify(next), false); } catch { /* ignore */ }
  }, []);

  const end = useCallback(async () => {
    setSession(null);
    try { await storage.delete(OPERATOR_SESSION_KEY, false); } catch { /* ignore */ }
  }, []);

  return { session, checked, start, end };
}
