# Connect SKYschool to Supabase (cross-device sync)

With these steps, logging in with the same **School ID** on another computer loads the same saved data.
Without them the app still runs exactly as before (data stays in that browser — the top bar shows **Local mode**).

## 1. Create the database
1. Create a free project at <https://supabase.com> and wait for it to finish starting.
2. Open **SQL Editor → New query**, paste the whole of
   `supabase/migrations/20260201000000_skyschool_sync_store.sql`, and click **Run**.
   It creates:
   - `sync_documents` — one row per school (`skyschool:tenant:<SCHOOL-ID>:data`), one platform registry row and optional restore points, each carrying `school_id`. Row-level security is **on with no policies**, so the public key cannot read the table directly.
   - Three functions the browser may call: `sync_head`, `sync_get`, `sync_put`.
   - Read-only reporting views (private to you): `school_users`, `school_students`, `school_classes`, `school_timetable`, `school_bills`, `school_settings` (e-invoice profile + lock state), `school_signatures`, `school_report_remarks`, `school_report_releases`, `school_audit_log`, `platform_schools`, `platform_operator_audit`. Every view has a `school_id` column.

## 2. Point the app at it
1. In Supabase: **Project Settings → API**. Copy the **Project URL** and the **anon public** key.
2. In the project folder:
   ```bash
   cp .env.example .env.local
   ```
   Edit `.env.local`:
   ```
   VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...your anon key...
   ```
   Use the **anon** key only — never `service_role`.
3. Restart the dev server (Vite only reads env files at start):
   ```bash
   npm run dev
   ```
   The top bar chip changes from **Local mode** to **Cloud synced**.

## 3. Test on two computers
1. **Computer A** (the one that already has your data): start the app with the `.env.local` above. The first time it connects, anything saved in that browser (your registered schools and their data) is uploaded once.
2. Make a change — e.g. add a student, or set a report-card release date.
3. **Computer B**: use the same two `.env.local` values (or the deployed site built with them), open the app and sign in with the same School ID, username and password. You should see the same data. Changes appear on the other computer within about 6 seconds.
4. Check in Supabase **Table Editor → sync_documents** (rows by `doc_key`) or run `select * from school_students;` in the SQL editor.

For a deployed site, set the same two variables in your host's environment settings (Vercel / Netlify / etc.) **before** building — they are baked in at build time.

## How it behaves
- The cloud copy is the source of truth. Each computer checks a small version number every ~6 s and downloads only when it changed.
- If the cloud can't be reached, the app keeps working from the device's last copy, the chip shows **Offline · device only**, and saves report a warning. Reconnect and make the change again if the warning appeared.
- Writes are **last-write-wins**. Two people editing the same school at the exact same moment can overwrite each other's most recent change; normal use (polling every few seconds) makes that rare.
- Personal items (who is signed in on this computer, language choice) stay on that computer on purpose.
- If a second computer already holds *different local-only data* when you first connect it, the cloud copy wins. Connect the computer with your real data first.

## Security — please read
This is a **sync mode for testing and a private pilot**. The app still checks usernames/passwords itself (hashes live inside the synced data), and the anon key ships in the browser. Anyone who has your Supabase URL + anon key and knows a School ID can call `sync_get` for that school. Do **not** put real students' personal data in it for a public launch. The production design — Supabase Auth, per-school row-level security and per-collection tables — is in `supabase/migrations/20260101000000_skyschool_init.sql` and `STORE_LAUNCH.md`.

Report-card release times, the e-invoice lock, page access and e-signature rules are enforced in the browser until that stage.
