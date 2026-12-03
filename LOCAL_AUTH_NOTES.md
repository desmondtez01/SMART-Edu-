# Local auth & tenancy notes — what must move server-side

SKYschool currently runs entirely in the browser (localStorage / `window.storage`). That is fine for a
prototype and demos, but **none of the access rules below are security boundaries yet**. They are written so
each one has a single place in the code to swap for a real backend (e.g. Supabase Auth + Postgres + RLS).

## What is enforced where today

| Rule | Where it lives now | What it needs in production |
|---|---|---|
| Sign in with School ID + username + password | `services/authService.js` → `signIn` | Server-side auth (Supabase Auth / custom). Passwords hashed with bcrypt/argon2 **on the server**; never ship hashes to clients. Rate-limit + lockout |
| One generic failure message (no school/user enumeration) | `INVALID_LOGIN` in `authService.js` | Keep identical responses *and timing* server-side |
| User belongs to a school (`user.schoolId === school.schoolId`) | `isMember` in `authService.js`; `App.jsx` re-checks the session user | `school_id` on `profiles`/`memberships`; session JWT carries `school_id`; check on every request |
| Data scoping per school | One storage document per School ID (`config/storageKeys.js`), records stamped by `tenancy/tenantData.js` | `school_id` column on **every** table + Row-Level Security: `using (school_id = (auth.jwt() ->> 'school_id'))` for select/insert/update/delete |
| Roles (manager / admin / teacher / parent) decide what renders and who may create accounts | `config/roles.js`, `app/TabRouter.jsx`, feature components | RLS policies / server functions by role (e.g. only `manager`/`admin` may insert `users` rows for their own `school_id`). UI checks are cosmetic |
| New school registration → one Manager only | `services/onboardingService.js`, `data/tenantSeed.js` | A signup edge function creating `schools`, the owner `auth.user`, `memberships(role='manager')` and a `subscriptions` row in one transaction |
| Subscription status / plan / seat limits / feature flags | `tenancy/subscription.js` (pure) evaluated in the browser | Evaluate on the server (RLS/trigger/edge function) so a client can't bypass seat limits or gates; webhook from the payment provider updates status |
| Recent School IDs on the login screen | `services/recentSchools.js` (per device, IDs only) | Stays client-side — it is only a convenience. Never store passwords/usernames |
| Operator console at `/#/operator` | `features/operator/*`, `services/operatorService.js`, `migrationService.js` | A separate operator app or route behind real operator auth (SSO + MFA, `platform_operators` table), using the **service role** only on the server. Never expose the service key to the browser. The `#/operator` URL is obscurity, not protection |
| Password reset by operator | `operatorService.resetAccountPassword` | Server endpoint: issues a one-time reset link/code (or sets a temp password), forces change at next login, sends it out-of-band |
| Operator audit trail | `registry.operatorAudit` | Append-only `operator_audit` table written by the same transaction as the action; no update/delete grants |
| Data import/export/restore | `services/migrationService.js` + `tenantRepository.backup/restore` | Server-side jobs: validate, stage to a scratch schema, diff, apply in a transaction, keep point-in-time recovery |

## Things that are deliberately insecure in the prototype

- The operator login (`platform.admin` / `skyadmin123`) and the demo school logins are seeded in source
  (`data/demoSchools.js`, `data/seed.js`). Remove them with the demo data.
- Every browser can read every key in storage, so a determined user can open DevTools and read another
  school's data or change a plan. Tenant isolation is a *structure* here, not a guarantee.
- Password hashes are unsalted SHA-256 compared in the browser (`lib/crypto.js`).
- "Operator" and "school" sessions are separate (`hooks/useOperatorSession.js`), but both are just ids in storage.

## Migration checklist (Supabase-shaped)

1. Tables: `schools`, `subscriptions`, `memberships(user_id, school_id, role)`, one table per collection in
   `services/migrationService.js#COLLECTIONS`, each with `school_id not null` + index; `operator_audit`;
   `platform_operators`.
2. Enable RLS everywhere; policies keyed on the JWT `school_id` claim (set via an auth hook from `memberships`).
3. Replace `authService`, `registryRepository`, `tenantRepository`, `onboardingService`, `operatorService`
   with API calls — their function signatures are the boundary the UI already uses.
4. Move `evaluateSubscription`/`checkSeat` to the server; keep the pure functions for display only.
5. Delete `data/demoSchools.js`, `data/seed.js`, `tenantSeed.js#mergeSampleData`, the demo checkout and `lib/crypto.js`.
