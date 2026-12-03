import { useCallback, useEffect, useRef, useState } from "react";
import { schoolRepository } from "../services/schoolRepository";

const POLL_MS = 3500;

/* Loads the shared school dataset, keeps it fresh with light polling (so messages
   and other shared changes appear without a manual refresh), and exposes an
   optimistic `persist`.

   status: "loading" | "ready" | "error"
   saveError: set when the last write failed (the UI has already updated
              optimistically, so this is the only signal that it didn't stick). */
export function useSchoolData() {
  const [data, setData] = useState(null);
  const [status, setStatus] = useState("loading");
  const [saveError, setSaveError] = useState(null);
  const latestRef = useRef(null);
  // Guards against a poll that started before a local write finishing afterwards and
  // overwriting the optimistic UI with the older stored copy.
  const writeVersionRef = useRef(0);
  const pendingWritesRef = useRef(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { raw, data: loaded } = await schoolRepository.load();
        if (!alive) return;
        latestRef.current = raw;
        setData(loaded);
        setStatus("ready");
      } catch (e) {
        console.error("Failed to load school data", e);
        if (alive) setStatus("error");
      }
    })();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const versionAtStart = writeVersionRef.current;
        const next = await schoolRepository.poll(latestRef.current);
        const staleBecauseOfLocalWrite = pendingWritesRef.current > 0 || writeVersionRef.current !== versionAtStart;
        if (next && !staleBecauseOfLocalWrite) {
          latestRef.current = next.raw;
          setData(next.data);
        }
      } catch {
        /* ignore transient poll errors */
      }
    }, POLL_MS);
    return () => clearInterval(timer);
  }, []);

  const persist = useCallback(async (next) => {
    setData(next);
    writeVersionRef.current += 1;
    pendingWritesRef.current += 1;
    try {
      latestRef.current = await schoolRepository.save(next);
      setSaveError(null);
    } catch (e) {
      console.error("Failed to save school data", e);
      setSaveError("Your last change could not be saved. It may be lost if you refresh.");
    } finally {
      pendingWritesRef.current -= 1;
      writeVersionRef.current += 1;
    }
  }, []);

  const dismissSaveError = useCallback(() => setSaveError(null), []);

  return { data, status, persist, saveError, dismissSaveError };
}
