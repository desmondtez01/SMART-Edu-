import { useSyncExternalStore } from "react";
import { Cloud, CloudOff, HardDrive } from "lucide-react";
import { getSyncStatus, subscribeSyncStatus } from "../../services/cloud";

/* Where this school's data is being saved: the cloud database, only this device, or temporarily offline. */
export function SyncBadge() {
  const s = useSyncExternalStore(subscribeSyncStatus, getSyncStatus);
  if (s.mode === "local") return <span className="sm-sync is-local" title="Saved in this browser only. Add Supabase keys (see SUPABASE_SETUP.md) to sync across computers."><HardDrive size={12} /> Local mode</span>;
  if (s.state === "offline") return <span className="sm-sync is-off" title={s.error}><CloudOff size={12} /> Offline · device only</span>;
  return <span className="sm-sync is-ok" title={s.at ? `Last synced ${new Date(s.at).toLocaleTimeString()}` : "Connecting…"}><Cloud size={12} /> {s.state === "ok" ? "Cloud synced" : "Connecting…"}</span>;
}
