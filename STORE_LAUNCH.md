# Launching SKYschool on the web, App Store and Google Play

One React codebase → website (Vite build) + iOS and Android apps (Capacitor wraps `dist/`).

## Status — what is done, what is not

| Area | State |
|---|---|
| Responsive web app, safe-area insets, PWA manifest, icons | ✅ done, tested |
| Capacitor config + scripts (`capacitor.config.json`, `npm run cap:*`) | ✅ done. Native projects are **not generated** yet (needs your Mac/Xcode) |
| Store-safe behaviour inside the native shell | ✅ done, tested: no operator console, no school registration, no plan purchase (points to the website) |
| In-app **account deletion** (Profile → Delete my account, 4 languages) | ✅ done for local mode; server side is `delete-account` edge function |
| Privacy / Terms / Support links in login + profile | ✅ links done; **`public/privacy.html` and `terms.html` are templates a lawyer must complete** |
| Database schema, RLS, JWT claims hook, subscription write-gate | ✅ written **and tested on a local Postgres 16** (cross-school reads/writes blocked, expired school can't write, operators/audit rules) |
| Edge functions (`register-school`, `create-user`, `reset-password`, `delete-account`) | ⚠️ written, **not run** (no Supabase project / Deno here). Review and test before relying on them |
| **Wiring the React app to Supabase** | ❌ **not done** — see "Stage 2" below. Until then the app still uses browser storage and is a demo |
| Push notifications, payments webhook, CAPTCHA/rate-limiting | ❌ not done |

## Stage 2: connect the app to Supabase (the blocker for launch)

The app's data layer is already behind small interfaces: `services/authService.js`, `tenantRepository.js`,
`registryRepository.js`, `onboardingService.js`, `operatorService.js`. Implement them against Supabase:

1. **Project setup** (you): create a Supabase project → run `supabase/migrations/*.sql` → Dashboard →
   Authentication → Hooks → enable `public.custom_access_token_hook` → turn **off** email confirmation →
   `supabase functions deploy register-school create-user reset-password delete-account` → create your operator
   user and add it to `platform_operators` (comment at the end of the migration).
2. **Sign-in:** School ID + username → `supabase.auth.signInWithPassword({ email: "<schoolid>.<username>@users.skyschool.app", password })`.
   Map every failure to the existing generic `INVALID_LOGIN` message.
3. **Data:** `tenantRepository` reads/writes `school_documents.data` for the JWT's `school_id` (RLS enforces it).
4. **Accounts:** the add-teacher / add-parent / add-admin screens currently hash a typed temporary password in the
   browser and store it in the data. Replace that with a call to `create-user` (it returns the new `userId` and
   a temporary password); store only the profile record in the document, with `id = userId`. Same for
   password reset (`reset-password`), first-login password change (`supabase.auth.updateUser`) and deletion (`delete-account`).
5. **Remove** `passwordHash` from the stored data model, `lib/crypto.js`, `data/seed.js`, `data/demoSchools.js`, the demo checkout.
6. **Stage 2b (recommended before real student data at scale):** split the JSON document into one table per
   collection (`students`, `grades`, …), each with `school_id` and per-role policies. The document model cannot
   stop a *parent* from writing to another family's grades — RLS only knows "member of this school".
7. **Payments:** sell plans on the **website** (Stripe). A webhook updates `schools.plan/subscription_status/valid_until`.

## Build the mobile apps (on your Mac; Android works on any OS)

```bash
npm install
npx cap add ios        # once  (needs Xcode + CocoaPods)
npx cap add android    # once  (needs Android Studio)
npm run cap:ios        # builds the web app, syncs, opens Xcode
npm run cap:android
```
App id is `com.skyschool.app` (change in `capacitor.config.json` *before* the first store submission).
Icons: `public/icons/icon-1024.png` is the master; use `@capacitor/assets` to generate all native sizes.

## Store review checklist

**Apple**
- Developer Program ($99/yr). Create the app, bundle id, and TestFlight first.
- **4.2 Minimum functionality:** add push notifications (messages/announcements) and test offline/slow-network states so it doesn't read as a website in a frame.
- **3.1.1 / 3.1.3(c):** the iOS app must not sell or link to purchasing plans. The native build already hides plan purchase and registration; keep it that way (confirm current wording of the guideline with Apple).
- **5.1.1(v) Account deletion:** in-app deletion exists (needs the server function in Stage 2).
- **Demo account for reviewers:** create a real school (e.g. "App Review School") with logins for each role and put them in App Review notes. Reviewers cannot register schools in the app.
- Privacy "nutrition labels", age rating (not the Kids category), support URL, privacy URL.

**Google Play**
- Developer account ($25 one-time). Target the current required API level.
- **Data safety form** (children's/students' data!), privacy policy URL, and a **web page for account-deletion requests**.
- Play billing rules mirror Apple's for in-app digital goods; same approach (sell on the website).
- Closed testing (the 12-testers rule for new personal accounts may apply) before production.

**Both:** the privacy policy must truthfully describe student/parent data, hosting region and retention; get legal review for the countries you serve (GDPR, PDPA, COPPA…).

## Operator console

Web only: `https://<your-site>/#/operator`. It is hidden in the native apps. Before production, put it behind real operator
auth (the `platform_operators` table + MFA) — the `#/operator` path is not a security control.
