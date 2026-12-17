import { useCallback, useEffect, useRef, useState } from "react";
import { tenantRepository } from "../services/tenantRepository";
import { withTenant } from "../tenancy/tenantData";
import { pollIntervalMs } from "../services/cloud";

const POLL_MS = pollIntervalMs();

/* Loads ONE school's dataset, keeps it fresh with light polling, and exposes an optimistic
   `persist`. Everything is keyed by School ID:
   - switching school never shows the previous school's data (state carries its own ID),
   - results of in-flight polls/saves for a school we've left are discarded,
   - every write is stamped with the school's ID.

   status: "idle" (no school) | "loading" | "ready" | "error"
   saveError: set when the last write failed (the UI already updated optimistically). */
export function useSchoolData(school) {
  const schoolId = school?.schoolId ?? null;
  const schoolRef = useRef(school);
  schoolRef.current = school;
  const activeId = useRef(schoolId);
  activeId.current = schoolId;

  // `slot` remembers which school its data belongs to.
  const [slot, setSlot] = useState({ schoolId: null, data: null, status: "idle" });
  const [saveError, setSaveError] = useState(null);
  const latestRef = useRef(null);
  const writeVersionRef = useRef(0);
  const pendingWritesRef = useRef(0);

  useEffect(() => {
    latestRef.current = null;
    setSaveError(null);
    if (!schoolId) return undefined;
    let alive = true;
    (async () => {
      try {
        const { raw, data } = await tenantRepository.load(schoolRef.current);
        if (!alive) return;
        latestRef.current = raw;
        setSlot({ schoolId, data, status: "ready" });
      } catch (e) {
        console.error("Failed to load school data", e);
        if (alive) setSlot({ schoolId, data: null, status: "error" });
      }
    })();
    return () => { alive = false; };
  }, [schoolId]);

  useEffect(() => {
    if (!schoolId) return undefined;
    let alive = true;
    const timer = setInterval(async () => {
      try {
        const versionAtStart = writeVersionRef.current;
        const next = await tenantRepository.poll(schoolId, latestRef.current);
        const stale = pendingWritesRef.current > 0 || writeVersionRef.current !== versionAtStart;
        if (alive && next && !stale) {
          latestRef.current = next.raw;
          setSlot({ schoolId, data: next.data, status: "ready" });
        }
      } catch {
        /* ignore transient poll errors */
      }
    }, POLL_MS);
    return () => { alive = false; clearInterval(timer); };
  }, [schoolId]);

  const persist = useCallback(async (next) => {
    if (!schoolId) return;
    const stamped = withTenant(next, schoolId);
    if (activeId.current === schoolId) setSlot({ schoolId, data: stamped, status: "ready" });
    writeVersionRef.current += 1;
    pendingWritesRef.current += 1;
    try {
      const raw = await tenantRepository.save(schoolId, stamped);
      if (activeId.current === schoolId) latestRef.current = raw;
      setSaveError(null);
    } catch (e) {
      console.error("Failed to save school data", e);
      setSaveError("Your last change could not be saved. It may be lost if you refresh.");
    } finally {
      pendingWritesRef.current -= 1;
      writeVersionRef.current += 1;
    }
  }, [schoolId]);

  const dismissSaveError = useCallback(() => setSaveError(null), []);

  const current = slot.schoolId === schoolId;
  const status = !schoolId ? "idle" : current ? slot.status : "loading";
  return { data: current ? slot.data : null, status, persist, saveError, dismissSaveError };
}
