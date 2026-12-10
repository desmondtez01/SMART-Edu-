// Managers create admins/teachers/parents; admins create teachers/parents — always inside the caller's OWN school.
import { admin, cors, getCaller, json, loginEmail, tempPassword, USERNAME } from "../_shared/common.ts";

const CAN_CREATE: Record<string, string[]> = { manager: ["admin", "teacher", "parent"], admin: ["teacher", "parent"] };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const caller = await getCaller(req);
  if (!caller?.schoolId || !caller.role) return json({ error: "unauthorized" }, 401);

  const b = await req.json().catch(() => ({}));
  const role = String(b.role ?? "");
  const username = String(b.username ?? "").trim().toLowerCase();
  const name = String(b.name ?? "").trim();
  if (!CAN_CREATE[caller.role]?.includes(role)) return json({ error: "forbidden" }, 403);
  if (!USERNAME.test(username) || !name) return json({ error: "invalid" }, 400);

  const db = admin();
  const { data: school } = await db.from("schools").select("staff_limit, subscription_status, valid_until").eq("school_id", caller.schoolId).single();
  if (!school || !["active", "trialing", "past_due"].includes(school.subscription_status) || school.valid_until < new Date().toISOString().slice(0, 10)) {
    return json({ error: "subscription_inactive" }, 402);
  }
  if (role === "teacher") {
    const { count } = await db.from("memberships").select("user_id", { count: "exact", head: true }).eq("school_id", caller.schoolId).eq("role", "teacher");
    if ((count ?? 0) >= school.staff_limit) return json({ error: "seat_limit" }, 402);
  }

  const password = typeof b.tempPassword === "string" && b.tempPassword.length >= 6 ? b.tempPassword : tempPassword();
  const { data: created, error } = await db.auth.admin.createUser({ email: loginEmail(caller.schoolId, username), password, email_confirm: true, user_metadata: { name } });
  if (error || !created.user) return json({ error: "username_taken" }, 409);
  const { error: mErr } = await db.from("memberships").insert({
    user_id: created.user.id, school_id: caller.schoolId, role, username, display_name: name, must_change_password: true,
  });
  if (mErr) { await db.auth.admin.deleteUser(created.user.id); return json({ error: "username_taken" }, 409); }
  // The client stores the person's profile record in the school document using this id.
  return json({ userId: created.user.id, tempPassword: password });
});
