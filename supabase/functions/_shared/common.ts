// Shared helpers for SKYschool edge functions (Deno).
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

export const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*", // set ALLOWED_ORIGIN to your site + capacitor://localhost
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

/** Service-role client: bypasses RLS. Only ever used inside these functions, never sent to browsers. */
export const admin = (): SupabaseClient =>
  createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

export type Caller = { id: string; schoolId: string | null; role: string | null; isOperator: boolean };

/** Resolves who is calling from their JWT, then reads their membership from the DB (never trusts body fields). */
export async function getCaller(req: Request): Promise<Caller | null> {
  const token = req.headers.get("Authorization")?.replace("Bearer ", "");
  if (!token) return null;
  const db = admin();
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return null;
  const [{ data: m }, { data: op }] = await Promise.all([
    db.from("memberships").select("school_id, role").eq("user_id", user.id).maybeSingle(),
    db.from("platform_operators").select("user_id").eq("user_id", user.id).maybeSingle(),
  ]);
  return { id: user.id, schoolId: m?.school_id ?? null, role: m?.role ?? null, isOperator: !!op };
}

/** Synthetic, non-deliverable email: Supabase Auth wants an email, our users sign in with School ID + username. */
export const loginEmail = (schoolId: string, username: string) =>
  `${schoolId.toLowerCase()}.${username.toLowerCase()}@${Deno.env.get("AUTH_EMAIL_DOMAIN") ?? "users.skyschool.app"}`;

const ALPHA = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ";
const DIGITS = "23456789";
const pick = (set: string, n: number) =>
  Array.from(crypto.getRandomValues(new Uint32Array(n)), (v) => set[v % set.length]).join("");
export const tempPassword = () => `${pick(ALPHA, 3)}${pick(DIGITS, 1)}-${pick(ALPHA, 4)}-${pick(ALPHA, 2)}${pick(DIGITS, 2)}`;

export const USERNAME = /^[a-z0-9._-]{3,30}$/;
