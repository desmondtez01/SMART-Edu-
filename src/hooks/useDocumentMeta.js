import { useEffect } from "react";
import { TABS_BY_ROLE } from "../config/roles";

const BASE_TITLE = "SKYschool";

/* Keeps the browser-level context in step with the UI:
   - <html lang> follows the active language (correct CJK glyphs, screen-reader voice)
   - <title> names the current section (useful in tab lists and history)
   - changing tab returns to the top of the page instead of keeping the old scroll offset */
export function useDocumentMeta({ lang, role, tab, schoolName }) {
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const label = role ? TABS_BY_ROLE[role]?.find((item) => item.id === tab)?.label : null;
    document.title = [label, schoolName, BASE_TITLE].filter(Boolean).join(" · ");
  }, [role, tab, schoolName]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);
}
