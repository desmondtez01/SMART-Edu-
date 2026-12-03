import { useEffect } from "react";

/* Every modal in the app is an `.sm-modal-overlay` whose backdrop click closes it.
   Pressing Escape triggers that same close path on the topmost open modal, so
   keyboard users aren't forced to hunt for the ✕ button. */
export function useEscapeToCloseModal() {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const overlays = document.querySelectorAll(".sm-modal-overlay");
      const top = overlays[overlays.length - 1];
      if (top) top.click();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
}
