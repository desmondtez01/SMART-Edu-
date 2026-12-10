-- SKYschool backend foundation (stage 1: document-per-school + real auth + RLS).
-- NOT applied anywhere yet. Run with `supabase db push` against YOUR project.
-- See STORE_LAUNCH.md for the order of steps (including enabling the access-token hook).

create extension if not exists pgcrypto;

create type public.app_role as enum ('manager', 'admin', 'teacher', 'parent');

/* ------------------------------------------------------------------ tables */

create table public.schools (
  school_id          text primary key check (school_id ~ '^[A-Z0-9][A-Z0-9-]{3,23}$' and school_id <> 'SKY-HQ'),
  school_name        text not null check (char_length(school_name) between 2 and 120),
  center_type        text not null default 'School' check (center_type in ('School', 'Tuition Center', 'Enrichment Center')),
  region             text,
  plan               text not null default 'trial' check (plan in ('trial', 'starter', 'growth', 'enterprise')),
  subscription_status text not null default 'trialing' check (subscription_status in ('active', 'trialing', 'past_due', 'suspended', 'expired')),
  billing_cycle      text not null default 'monthly' check (billing_cycle in ('monthly', 'yearly')),
  seats_limit        integer not null default 25 check (seats_limit > 0),
  staff_limit        integer not null default 10 check (staff_limit > 0),
  valid_until        date not null default (current_date + 14),
  next_billing_date  date,
  feature_overrides  jsonb not null default '{}'::jsonb,
  created_at         timestamptz not null default now()
);

-- One row per person. A user belongs to exactly ONE school (the membership rule).
create table public.memberships (
  user_id              uuid primary key references auth.users (id) on delete cascade,
  school_id            text not null references public.schools (school_id) on delete cascade,
  role                 public.app_role not null,
  username             text not null check (username ~ '^[a-z0-9._-]{3,30}$'),
  display_name         text,
  must_change_password boolean not null default false,
  created_at           timestamptz not null default now()
);
create unique index memberships_school_username_key on public.memberships (school_id, lower(username));
create index memberships_school_idx on public.memberships (school_id);

-- Stage 1 keeps each school's records in one JSON document (same shape the app uses today).
-- Stage 2 splits it into one table per collection, each with school_id + per-role policies.
create table public.school_documents (
  school_id  text primary key references public.schools (school_id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

create table public.platform_operators (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name    text not null
);

create table public.operator_audit (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  operator_id uuid references auth.users (id) on delete set null,
  action      text not null,
  school_id   text,
  detail      text
);

/* --------------------------------------------------------- helper functions */

-- Claims are injected by the access-token hook below, so they come from the database, not the client.
create function public.auth_school_id() returns text language sql stable as
  $$ select nullif(auth.jwt() ->> 'school_id', '') $$;

create function public.auth_role() returns text language sql stable as
  $$ select nullif(auth.jwt() ->> 'app_role', '') $$;

create function public.is_operator() returns boolean language sql stable as
  $$ select coalesce((auth.jwt() ->> 'is_operator')::boolean, false) $$;

-- Server-side subscription gate: writes to a school's data stop when it is suspended/expired.
create function public.school_is_active(sid text) returns boolean language sql stable security definer set search_path = public as
  $$ select exists (
       select 1 from public.schools s
       where s.school_id = sid
         and s.subscription_status in ('active', 'trialing', 'past_due')
         and s.valid_until >= current_date) $$;

/* --------------------------------------------------- access-token (JWT) hook */
-- Enable in Dashboard → Authentication → Hooks → "Customize Access Token" → public.custom_access_token_hook

create function public.custom_access_token_hook(event jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  claims jsonb := event -> 'claims';
  uid uuid := (event ->> 'user_id')::uuid;
  m record;
begin
  select school_id, role into m from public.memberships where user_id = uid;
  if found then
    claims := jsonb_set(claims, '{school_id}', to_jsonb(m.school_id));
    claims := jsonb_set(claims, '{app_role}', to_jsonb(m.role::text));
  end if;
  claims := jsonb_set(claims, '{is_operator}', to_jsonb(exists (select 1 from public.platform_operators where user_id = uid)));
  return jsonb_set(event, '{claims}', claims);
end $$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.custom_access_token_hook to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook from authenticated, anon, public;
grant select on public.memberships, public.platform_operators to supabase_auth_admin;
create policy "auth admin reads memberships" on public.memberships as permissive for select to supabase_auth_admin using (true);
create policy "auth admin reads operators" on public.platform_operators as permissive for select to supabase_auth_admin using (true);

/* ----------------------------------------------------------------------- RLS */

alter table public.schools            enable row level security;
alter table public.memberships        enable row level security;
alter table public.school_documents   enable row level security;
alter table public.platform_operators enable row level security;
alter table public.operator_audit     enable row level security;

-- schools: members read their own school; only operators change subscription fields.
create policy schools_select on public.schools for select to authenticated
  using (school_id = public.auth_school_id() or public.is_operator());
create policy schools_operator_write on public.schools for all to authenticated
  using (public.is_operator()) with check (public.is_operator());

-- memberships: you see yourself; managers/admins see their own school's people. Writes go through edge functions.
create policy memberships_select on public.memberships for select to authenticated
  using (
    user_id = auth.uid()
    or (school_id = public.auth_school_id() and public.auth_role() in ('manager', 'admin'))
    or public.is_operator()
  );

-- school data: members of THAT school only. Reads always; writes only while the subscription is live.
create policy documents_select on public.school_documents for select to authenticated
  using (school_id = public.auth_school_id() or public.is_operator());
create policy documents_update on public.school_documents for update to authenticated
  using ((school_id = public.auth_school_id() and public.school_is_active(school_id)) or public.is_operator())
  with check ((school_id = public.auth_school_id() and public.school_is_active(school_id)) or public.is_operator());
create policy documents_insert on public.school_documents for insert to authenticated
  with check (school_id = public.auth_school_id() and public.auth_role() = 'manager');
-- (no delete policy: nobody deletes a school's data from the client)

create policy operators_self on public.platform_operators for select to authenticated using (user_id = auth.uid());

-- audit trail: operators append and read; no update/delete policy exists, so it is append-only.
create policy audit_select on public.operator_audit for select to authenticated using (public.is_operator());
create policy audit_insert on public.operator_audit for insert to authenticated
  with check (public.is_operator() and operator_id = auth.uid());

-- Creating/removing auth users and memberships is done ONLY by the edge functions (service role).
-- Create the first operator by hand after creating a user in the Dashboard:
--   insert into public.platform_operators (user_id, name) values ('<auth user uuid>', 'Your name');
