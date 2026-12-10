// Public sign-up: creates the school, its ONE Manager account and an empty document in one go.
// Paid plans are NOT bought here (store billing rules) — schools start on the 14-day trial; upgrades
// come from your payment provider's webhook updating public.schools.
import { admin, cors, json, loginEmail, USERNAME } from "../_shared/common.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  // TODO before launch: add CAPTCHA / rate limiting (e.g. Cloudflare Turnstile + an IP limiter).

  const b = await req.json().catch(() => ({}));
  const schoolName = String(b.schoolName ?? "").trim();
  const username = String(b.username ?? "").trim().toLowerCase();
  const password = String(b.password ?? "");
  const ownerName = String(b.ownerName ?? "").trim();
  const centerType = ["School", "Tuition Center", "Enrichment Center"].includes(b.centerType) ? b.centerType : "School";
  const region = /^[A-Z]{2,3}$/.test(b.region ?? "") ? b.region : "XX";
  if (schoolName.length < 2 || !ownerName || !USERNAME.test(username)) return json({ error: "invalid" }, 400);
  if (password.length < 8 || !/[a-z]/i.test(password) || !/\d/.test(password)) return json({ error: "weak_password" }, 400);

  const db = admin();
  // Next sequential id SKY-<REGION>-NNN (retry on the rare race).
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: rows } = await db.from("schools").select("school_id");
    const max = (rows ?? []).reduce((m, r) => Math.max(m, Number(/^SKY-[A-Z]+-(\d+)$/.exec(r.school_id)?.[1] ?? 0)), 0);
    const schoolId = `SKY-${region}-${String(max + 1).padStart(3, "0")}`;

    const { error: schoolErr } = await db.from("schools").insert({ school_id: schoolId, school_name: schoolName, center_type: centerType, region });
    if (schoolErr) { if (schoolErr.code === "23505") continue; return json({ error: "school" }, 500); }

    const { data: created, error: userErr } = await db.auth.admin.createUser({
      email: loginEmail(schoolId, username), password, email_confirm: true,
      user_metadata: { name: ownerName },
    });
    if (userErr || !created.user) { await db.from("schools").delete().eq("school_id", schoolId); return json({ error: "user" }, 500); }

    const { error: mErr } = await db.from("memberships").insert({
      user_id: created.user.id, school_id: schoolId, role: "manager", username, display_name: ownerName,
    });
    const { error: dErr } = await db.from("school_documents").insert({ school_id: schoolId, data: {} });
    if (mErr || dErr) {
      await db.auth.admin.deleteUser(created.user.id);
      await db.from("schools").delete().eq("school_id", schoolId);
      return json({ error: "provision" }, 500);
    }
    return json({ schoolId, userId: created.user.id });
  }
  return json({ error: "id_conflict" }, 409);
});
