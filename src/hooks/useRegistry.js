import { useCallback, useEffect, useRef, useState } from "react";
import { registryRepository } from "../services/registryRepository";
import { pollIntervalMs } from "../services/cloud";

const POLL_MS = pollIntervalMs();

/* Loads the platform registry (schools + subscription state) and exposes the few writes the
   app needs. Polled like tenant data, so a renewal made in the platform console shows up
   in an open school workspace without a refresh. */
export function useRegistry() {
  const [registry, setRegistry] = useState(null);
  const [status, setStatus] = useState("loading");
  const latestRaw = useRef(null);
  const current = useRef(null);
  const writes = useRef({ version: 0, pending: 0 });

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { raw, registry: loaded } = await registryRepository.load();
        if (!alive) return;
        latestRaw.current = raw;
        current.current = loaded;
        setRegistry(loaded);
        setStatus("ready");
      } catch (e) {
        console.error("Failed to load registry", e);
        if (alive) setStatus("error");
      }
    })();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    let alive = true;
    const timer = setInterval(async () => {
      try {
        const versionAtStart = writes.current.version;
        const next = await registryRepository.poll(latestRaw.current);
        const stale = writes.current.pending > 0 || writes.current.version !== versionAtStart;
        if (alive && next && !stale) {
          latestRaw.current = next.raw;
          current.current = next.registry;
          setRegistry(next.registry);
        }
      } catch { /* transient */ }
    }, POLL_MS);
    return () => { alive = false; clearInterval(timer); };
  }, []);

  /** Applies `fn(registry) → registry` optimistically, then persists it. */
  const commit = useCallback(async (fn) => {
    const next = fn(current.current);
    current.current = next;
    setRegistry(next);
    writes.current.version += 1;
    writes.current.pending += 1;
    try {
      latestRaw.current = await registryRepository.save(next);
    } catch (e) {
      console.error("Failed to save registry", e);
    } finally {
      writes.current.pending -= 1;
      writes.current.version += 1;
    }
  }, []);

  const updateSchool = useCallback(
    (schoolId, patch) => commit((r) => ({
      ...r,
      schools: r.schools.map((s) => (s.schoolId === schoolId ? { ...s, ...(typeof patch === "function" ? patch(s) : patch) } : s)),
    })),
    [commit]
  );

  const addSchool = useCallback((school) => commit((r) => ({ ...r, schools: [...r.schools, school] })), [commit]);

  return { registry, status, updateSchool, addSchool, mutate: commit };
}
