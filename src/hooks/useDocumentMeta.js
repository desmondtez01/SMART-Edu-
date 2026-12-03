import { useEffect } from "react";
import { TABS_BY_ROLE } from "../config/roles";

const BASE_TITLE = "Greenford School";

/* Keeps the browser-level context in step with the UI:
   - <html lang> follows the active language (correct CJK glyphs, screen-reader voice)
   - <title> names the current section (useful in tab lists and history)
   - changing tab returns to the top of the page instead of keeping the old scroll offset */
export function useDocumentMeta({ lang, role, tab }) {
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const label = role ? TABS_BY_ROLE[role]?.find((item) => item.id === tab)?.label : null;
    document.title = label ? `${label} · ${BASE_TITLE}` : BASE_TITLE;
  }, [role, tab]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);
}
