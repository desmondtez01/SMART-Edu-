// Self-service account deletion (required by Apple and Google). The caller can only delete THEMSELVES.
import { admin, cors, getCaller, json } from "../_shared/common.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const caller = await getCaller(req);
  if (!caller) return json({ error: "unauthorized" }, 401);
  const db = admin();

  if (caller.role === "manager" && caller.schoolId) {
    const { count } = await db.from("memberships").select("user_id", { count: "exact", head: true }).eq("school_id", caller.schoolId).eq("role", "manager");
    if ((count ?? 0) < 2) return json({ error: "last_manager" }, 409); // closing a whole school is a separate, deliberate process
  }
  const { error } = await db.auth.admin.deleteUser(caller.id); // memberships row cascades
  return error ? json({ error: "failed" }, 500) : json({ ok: true });
});
