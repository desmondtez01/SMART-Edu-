import { useCallback, useEffect, useState } from "react";
import { LANG_KEY } from "../config/storageKeys";
import { LANGUAGES } from "../i18n/languages";
import { storage } from "../services/storage";

/* Per-device language preference for the parent portal. */
export function useParentLang() {
  const [lang, setLang] = useState("en");

  useEffect(() => {
    (async () => {
      try {
        const saved = await storage.get(LANG_KEY, false);
        if (saved && LANGUAGES[saved]) setLang(saved);
      } catch { /* none yet */ }
    })();
  }, []);

  const changeLang = useCallback(async (next) => {
    setLang(next);
    try { await storage.set(LANG_KEY, next, false); } catch { /* preference just won't persist */ }
  }, []);

  return [lang, changeLang];
}
