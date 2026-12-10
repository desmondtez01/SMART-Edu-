// Issues a temporary password. Operators: any account. Managers: admins/teachers/parents of their own school.
// Admins: teachers/parents of their own school. Forces a change at next sign-in. Operator resets are audited.
import { admin, cors, getCaller, json, tempPassword } from "../_shared/common.ts";

const CAN_RESET: Record<string, string[]> = { manager: ["admin", "teacher", "parent"], admin: ["teacher", "parent"] };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const caller = await getCaller(req);
  if (!caller) return json({ error: "unauthorized" }, 401);
  const { userId } = await req.json().catch(() => ({}));
  if (!userId) return json({ error: "invalid" }, 400);

  const db = admin();
  const { data: target } = await db.from("memberships").select("school_id, role, username").eq("user_id", userId).maybeSingle();
  if (!target) return json({ error: "not_found" }, 404);

  const allowed = caller.isOperator ||
    (caller.schoolId === target.school_id && !!caller.role && CAN_RESET[caller.role]?.includes(target.role));
  if (!allowed) return json({ error: "forbidden" }, 403);

  const password = tempPassword();
  const { error } = await db.auth.admin.updateUserById(userId, { password });
  if (error) return json({ error: "failed" }, 500);
  await db.from("memberships").update({ must_change_password: true }).eq("user_id", userId);
  if (caller.isOperator) {
    await db.from("operator_audit").insert({ operator_id: caller.id, action: "reset-password", school_id: target.school_id, detail: `Temporary password issued for ${target.role} “${target.username}”` });
  }
  return json({ tempPassword: password }); // shown once; never logged
});
