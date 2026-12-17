-- SKYschool cloud sync store ("sync mode") — makes the app's data follow a School ID across computers.
-- Run this once in Supabase: Dashboard → SQL Editor → paste → Run.  (Or `supabase db push`.)
--
-- How it fits: the app keeps each school's records as one JSON document (users, students, classes, timetable,
-- bills, e-invoice settings, e-signatures, report cards + release dates, audit log …) plus one platform registry
-- document (schools, subscriptions, operator audit log). This script stores those documents in `sync_documents`,
-- keyed and scoped by school_id, and exposes read-only per-collection views (school_students, school_bills …)
-- for reporting from the SQL editor.
--
-- SECURITY — read this: the table is locked down (RLS on, no policies, no grants), and the browser's public
-- anon key can only call three functions: sync_head / sync_get / sync_put. Because the app still signs people in
-- with its own School ID + username + password check (not Supabase Auth), anyone who knows the keys AND a School ID
-- can fetch that school's document. That is fine for testing and a private pilot; for real student data move to the
-- Supabase-Auth + row-level-security design in 20260101000000_skyschool_init.sql (see STORE_LAUNCH.md).

create table if not exists public.sync_documents (
  doc_key    text primary key,
  kind       text not null check (kind in ('registry', 'school_data', 'school_backup')),
  school_id  text,                                   -- null only for the platform registry
  body       text not null,                          -- the exact JSON string the app saved
  data       jsonb,                                  -- same JSON, queryable (filled by trigger)
  version    bigint not null default 1,
  updated_at timestamptz not null default now(),
  check ((kind = 'registry') = (school_id is null))
);
create index if not exists sync_documents_school_idx on public.sync_documents (school_id);

alter table public.sync_documents enable row level security;   -- no policies on purpose
revoke all on public.sync_documents from anon, authenticated, public;

-- Keep the queryable copy in step with the text body.
create or replace function public.sync_documents_fill() returns trigger language plpgsql as $$
begin
  begin new.data := new.body::jsonb; exception when others then new.data := null; end;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists sync_documents_fill on public.sync_documents;
create trigger sync_documents_fill before insert or update on public.sync_documents
  for each row execute function public.sync_documents_fill();

/* Only these keys are valid:  skyschool:registry | skyschool:tenant:<SCHOOL-ID>:data | …:backup */
create or replace function public.sync_parse_key(p_key text, out kind text, out school_id text) language plpgsql immutable as $$
declare m text[];
begin
  if p_key = 'skyschool:registry' then kind := 'registry'; school_id := null; return; end if;
  m := regexp_match(p_key, '^skyschool:tenant:([A-Za-z0-9][A-Za-z0-9-]{3,23}):(data|backup)$');
  if m is null then raise exception 'invalid document key' using errcode = '22023'; end if;
  school_id := m[1];
  kind := case m[2] when 'data' then 'school_data' else 'school_backup' end;
end $$;

create or replace function public.sync_head(p_key text) returns table (version bigint, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.sync_parse_key(p_key);
  return query select d.version, d.updated_at from public.sync_documents d where d.doc_key = p_key;
end $$;

create or replace function public.sync_get(p_key text) returns table (body text, version bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.sync_parse_key(p_key);
  return query select d.body, d.version from public.sync_documents d where d.doc_key = p_key;
end $$;

-- Last write wins; every write bumps `version`, which the app polls to notice other computers' changes.
create or replace function public.sync_put(p_key text, p_body text) returns bigint
language plpgsql security definer set search_path = public as $$
declare k record; v bigint;
begin
  select * into k from public.sync_parse_key(p_key);
  if p_body is null or length(p_body) > 8000000 then raise exception 'document too large' using errcode = '54000'; end if;
  insert into public.sync_documents as d (doc_key, kind, school_id, body)
  values (p_key, k.kind, k.school_id, p_body)
  on conflict (doc_key) do update set body = excluded.body, version = d.version + 1
  returning d.version into v;
  return v;
end $$;

revoke all on function public.sync_head(text), public.sync_get(text), public.sync_put(text, text), public.sync_parse_key(text) from public;
grant execute on function public.sync_head(text), public.sync_get(text), public.sync_put(text, text) to anon, authenticated;

/* ------------------------------------------------------------------------------------------------
   Reporting views — one row per record, always carrying school_id. Not granted to anon/authenticated:
   they are for you in the SQL editor / service role only.
------------------------------------------------------------------------------------------------ */
create or replace function public.sync_collection(p_name text) returns table (school_id text, record jsonb)
language sql stable as $$
  select d.school_id, e.value
  from public.sync_documents d
  cross join lateral jsonb_array_elements(case when jsonb_typeof(d.data -> p_name) = 'array' then d.data -> p_name else '[]'::jsonb end) e
  where d.kind = 'school_data'
$$;

create or replace view public.school_users as select school_id, record ->> 'id' as id, record ->> 'username' as username, record ->> 'name' as name, record ->> 'role' as role, record from public.sync_collection('users');
create or replace view public.school_students as select school_id, record ->> 'id' as id, record ->> 'name' as name, record ->> 'gender' as gender, record from public.sync_collection('students');
create or replace view public.school_classes as select school_id, record ->> 'id' as id, record ->> 'name' as name, record from public.sync_collection('classes');
create or replace view public.school_timetable as select school_id, record ->> 'id' as id, record ->> 'classId' as class_id, record ->> 'day' as day, record ->> 'subject' as subject, record from public.sync_collection('timetable');
create or replace view public.school_bills as select school_id, record ->> 'id' as id, record ->> 'studentId' as student_id, record ->> 'description' as description, (record ->> 'amount')::numeric as amount, record ->> 'status' as status, record ->> 'invoiceNo' as invoice_no, record from public.sync_collection('bills');
create or replace view public.school_settings as select school_id, record ->> 'id' as id, record from public.sync_collection('settings');          -- includes the e-invoice profile + lock state
create or replace view public.school_signatures as select school_id, record ->> 'id' as id, record ->> 'docType' as doc_type, record ->> 'signerName' as signer_name, record ->> 'signedAt' as signed_at, record from public.sync_collection('signatures');
create or replace view public.school_report_remarks as select school_id, record ->> 'id' as id, record from public.sync_collection('reportRemarks');
create or replace view public.school_report_releases as select school_id, record ->> 'id' as id, record ->> 'mode' as mode, record ->> 'releaseAt' as release_at, record from public.sync_collection('reportReleases');
create or replace view public.school_audit_log as select school_id, record ->> 'at' as at, record ->> 'actorName' as actor, record ->> 'action' as action, record from public.sync_collection('auditLog');

create or replace view public.platform_schools as
  select s.value ->> 'schoolId' as school_id, s.value ->> 'schoolName' as school_name, s.value ->> 'plan' as plan, s.value
  from public.sync_documents d cross join lateral jsonb_array_elements(coalesce(d.data -> 'schools', '[]'::jsonb)) s
  where d.kind = 'registry';
create or replace view public.platform_operator_audit as
  select a.value ->> 'at' as at, a.value ->> 'action' as action, a.value ->> 'schoolId' as school_id, a.value
  from public.sync_documents d cross join lateral jsonb_array_elements(coalesce(d.data -> 'operatorAudit', '[]'::jsonb)) a
  where d.kind = 'registry';

-- Supabase grants new objects to anon/authenticated by default; take that away from ours only (views stay private to you).
do $$ declare v text; begin
  foreach v in array array['school_users','school_students','school_classes','school_timetable','school_bills','school_settings',
                           'school_signatures','school_report_remarks','school_report_releases','school_audit_log','platform_schools','platform_operator_audit']
  loop execute format('revoke all on public.%I from anon, authenticated, public', v); end loop;
end $$;
revoke execute on function public.sync_collection(text) from public, anon, authenticated;
