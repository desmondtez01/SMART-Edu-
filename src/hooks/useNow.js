import { useEffect, useState } from "react";

/* Re-renders every `ms` so time-based rules (a report card's release time) flip without a page reload. */
export function useNow(ms = 30000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}
