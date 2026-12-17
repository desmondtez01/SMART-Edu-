# SKYschool — multi-school / multi-center management platform (prototype)

One app, many registered schools and centers. Each has its own **School ID**, its own data and its own
subscription. Four role portals per school (Manager, Admin, Teacher, Parent) plus a platform console for
the operator. React 18 + Vite.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production bundle in dist/
npm run lint
```

## Trying it

There is **no public school directory**. Type your School ID on the login screen; the only shortcuts shown are
School IDs *this browser has already signed in to* (removable via ✕ or "Clear all"). Every failed sign-in shows the
same message, so the form never reveals whether a School ID or user exists. `/?school=SKY-KL-001` prefills the ID.

Seeded demo schools (not shown in the app — listed here for testing):

| School ID | Center | Plan / state | What it shows |
|---|---|---|---|
| `SKY-KL-001` | Bright Horizon Academy (School) | Advanced · active | Full-featured baseline |
| `SKY-SG-002` | Orchard Tuition Centre | Pro · active, renews in 9 days | Renewal-window banner |
| `SKY-PG-003` | Little Sparks Enrichment Hub | Basic · active | Seat limit reached (3/3), Pro+ features locked |
| `SKY-JB-004` | Maple Grove Learning Centre | Trial · 9 days left | Trial banner |
| `SKY-IP-005` | Riverside College | Pro · **expired** | Renewal gate |
| `SKY-MK-006` | Summit Prep Centre | Basic · **suspended** | Suspended gate |
| `SKY-BK-007` | Cedar Hill Language Centre | Pro · past due | Payment-overdue banner |

Demo schools share these logins: `priya.nair`/`admin123` (admin), `grace.okoro`/`admin123` (manager),
`james.carter`/`teach123` (teacher), `fatima.khan`/`parent123` (parent).

- **Membership:** accounts belong to one school. `mia.mgr` of school B signing in with School ID A gets
  *"Invalid credentials or this account is not registered under this School ID."*
- **Register a center:** *Register a new school or center* on the login screen. You get **one Manager account**
  and an empty workspace — no admin/teacher/parent/student accounts exist yet.
- **Build your school as Manager:** Admins tab (invite administrators), Teachers, Parents, Students, Classes. New
  accounts get a temporary password and must choose their own at first sign-in. Admins can do the same for
  teachers/parents/students. Everything is written to your School ID only.
- **Demo data (opt-in):** on an *empty* school's Manager overview, **Load Demo Sample Data** adds classes, students,
  timetable, grades, bills and demo admin/teacher/parent logins (shown before you confirm).
- **Operator console:** open **`/#/operator`** (not linked anywhere in the school UI) and sign in with
  `platform.admin` / `skyadmin123`. Sections:
  - *Schools & controls* — status (`trialing`/`active`/`past_due`/`suspended`/`expired`), plan, billing cycle, valid-until,
    student/teacher limits, per-school feature overrides (Activities, Timetable, Billing, Messages), renew/suspend/reactivate, register a center.
  - *Data migration* — export a school as JSON (or one collection as CSV); import JSON/CSV into a target school with
    schema + `schoolId` validation, optional field-rename mapping, merge/replace modes, conflict policy, a
    preview of adds/updates/skips/removes **before** anything is written, an automatic restore point, and "copy from another school" with re-assignment.
  - *Password resets* — pick a School ID, pick any account (incl. the manager), issue a temporary password (they must
    change it at next sign-in).
  - *Audit trail* — every operator action (never the passwords).
- **Gates:** `SKY-IP-005` / `SKY-MK-006` as admin show the renewal screen; "Activate plan" is a demo checkout.

**Launching on the web / App Store / Google Play: see [`STORE_LAUNCH.md`](STORE_LAUNCH.md)** (Capacitor setup, Supabase schema + RLS, store checklist, and what is still to do).

**Cross-device sync (Supabase):** add your keys and run one SQL script — see [`SUPABASE_SETUP.md`](SUPABASE_SETUP.md). Without keys the app runs in local mode.

**Server-side requirements are in [`LOCAL_AUTH_NOTES.md`](LOCAL_AUTH_NOTES.md)** — everything here is client-side
and is not a security boundary yet.

## Multi-tenant architecture

| Concern | Where |
|---|---|
| Plans, limits, features, statuses | `src/tenancy/plans.js` |
| School ID format, generation, validation | `src/tenancy/schoolId.js` |
| Subscription evaluation (expired by date, banners, seat/feature checks, renewal patch) | `src/tenancy/subscription.js` (pure) |
| Tenant guards (`withTenant`, `assertTenant`) | `src/tenancy/tenantData.js` |
| Current tenant for components (`useTenant()`) | `src/tenancy/TenantContext.jsx` |
| Storage keys (single source) | `src/config/storageKeys.js` |
| Persistence boundaries | `src/services/registryRepository.js` (schools), `tenantRepository.js` (one school's data) |
| Auth boundary (membership check, generic errors, operator sign-in) | `src/services/authService.js` |
| Recent School IDs (per device) | `src/services/recentSchools.js` |
| Operator tools | `src/features/operator/`, `src/services/operatorService.js`, `src/services/migrationService.js` |
| Registration | `src/services/onboardingService.js` |

Data is partitioned **per School ID** (`skyschool:tenant:<schoolId>:data`), every record is stamped with
`schoolId`, loads assert the stamp, and hooks drop in-flight results for a school you have left. The registry
(`skyschool:registry`) holds schools and subscription state separately from tenant data.

**Moving to Supabase:** `schools` table ← registry; add `school_id` to every tenant table and enable RLS with
`school_id = (auth.jwt() ->> 'school_id')::text`; implement `tenantRepository`/`registryRepository`/`authService`
against it (signatures are the boundary); evaluate subscriptions server-side (`evaluateSubscription` ports 1:1).
Demo-only pieces to drop: `data/demoSchools.js`, `tenantSeed.js`, the demo checkout and the operator seed login.

## Layout

| Path | Responsibility |
|---|---|
| `src/App.jsx`, `src/app/TabRouter.jsx` | Root composition and role/tab routing. Each portal is a lazy-loaded chunk |
| `src/features/<area>/` | One component per file: auth, profile, manager, admin, teacher, parent, grades, messages, billing, activities, timetable, announcements |
| `src/components/` | Shared UI (`ui/`), page chrome (`layout/`), `DeleteGuard`, `ErrorBoundary` |
| `src/domain/` | Pure business logic, no React: audit diffing, change requests, assessment/term rules, messaging + unread, rules-based assistant bot, activity enrolment, timetable generator |
| `src/features/admin/tabs/` | One component per admin tab, each owning its own state; `AdminViews.jsx` is a thin dispatcher and `useFixedAssessmentSync` keeps the per-term assessment slots in step |
| `src/hooks/` | `useSchoolData(school)`, `useRegistry`, `useSession`, `useParentLang`, `useAuditedPersist`, `useDocumentMeta`, `useEscapeToCloseModal` |
| `src/services/` | `storage.js` (only file touching storage) and `schoolRepository.js` (load / save / poll) |
| `src/data/` | `seed.js` sample dataset, `demoSchools.js`, `tenantSeed.js` — delete when a real backend exists |
| `src/i18n/` | `LangContext`, languages, one locale file per language |
| `src/config/` | Roles, tabs, academic constants, storage keys |
| `src/styles/` | `theme.css` design tokens and base styles, `tenancy.css` SKYschool/subscription UI |

## Behaviour changes vs. the original single file

Everything else is a verbatim move. Deliberate differences:

1. **Storage adapter.** The prototype required the Claude-artifact `window.storage`. `services/storage.js` uses it when present and falls back to `localStorage`, so the app runs anywhere. Outside the artifact host, "shared" data is per-browser.
2. **Error screen** when the dataset can't be loaded (previously an endless "Opening the register…").
3. **Corrupt stored JSON is no longer overwritten by the seed**; it shows the error screen and leaves the data untouched.
4. **Failed saves show a dismissible banner** (previously silent).
5. **`ErrorBoundary`**: a render error shows a recoverable screen instead of a white page.
6. `AdminScoreModal` / `ActivityRosterModal`: the `if (!x) return null` guard moved into a wrapper so the body calls hooks unconditionally (Rules of Hooks).

### Second pass (UX, i18n, structure)

7. **`AdminViews` split** (1,150 lines → 28-line dispatcher + 7 tab components + a hook). Per-tab form drafts and filters now reset when you leave a tab, as they already did when navigating to Billing/Messages/etc.
8. **Responsive fixes.** Wide tables and timetable grids scroll inside their card, the top bar wraps, long `<select>` options no longer widen the page. Verified: no horizontal page scroll at 390 px or 320 px on any role/tab.
9. **Navigation.** Tab bar is sticky, scrolls the active tab into view, tab changes return to the top, `aria-current` on the active tab.
10. **Keyboard / a11y.** Escape closes the topmost modal (including the delete-password prompt without deleting); visible focus rings; disabled buttons look disabled; reduced-motion respected; `<html lang>` follows the parent's language; `<title>` names the section.
11. **Parent i18n.** Timetable, "new conversation" dialog, trips table and every confirm dialog are now translated (46 new keys × 4 languages); dates follow the selected language. Remaining English is school-entered content (names, titles, descriptions) and the rule-based assistant's replies.
12. **Data-layer hardening.** A poll that began before a local save can no longer overwrite the optimistic UI with stale data; `useDeleteGuard` fails closed outside its provider; login shows a clear message when Web Crypto is unavailable (plain-http, non-localhost origin).
13. **Performance.** Portals are code-split: first-load JS 436 kB → 201 kB (126 → ~70 kB gzip), icons in one shared chunk.
14. Lint is at 0 errors / 0 warnings.

## Known gaps — not a production system yet

These are inherent to a client-only prototype and need a backend, not more refactoring:

- **Tenant isolation is a storage partition, not a security boundary.** Every client can read every school's storage key; real isolation needs server-side RLS.
- **Subscription enforcement is client-side**, and the demo checkout takes no payment.
- **Auth is client-side.** Passwords are unsalted SHA-256 compared in the browser; the full `users` list (with hashes) is delivered to every client; no rate limiting; the session is just a user id in storage.
- **Authorisation is UI-only.** Role checks decide what renders, but every client holds all data (billing, messages, other families' records).
- **The "append-only" audit log and the delete-password prompt are enforced client-side only.** `useDeleteGuard` fails open outside its provider.
- **One JSON document, last-write-wins**, polled every 3.5 s. Concurrent writers can overwrite each other.
- Large components remain (`TeacherViews`, `MessagesTab`, `ParentViews`, `AdminGradesTab`, ~300-400 lines); the same per-tab split used for admin would apply.
- Login has no rate limiting or lockout (it can't be enforced client-side); "Term 1/2/3" labels and the assistant's replies are not translated.
- Demo schools and credentials are displayed on the login screen; remove with the seed data.

Suggested backend path (e.g. Supabase/Postgres): normalise `SEED` into tables (users, students, classes, grades, bills, conversations/messages, audit_log …), use real auth + row-level security per role, implement `schoolRepository` against it, and make the audit log an insert-only table written by triggers.

## Plans and feature locks (Basic / Pro / Advanced)

Stored plan ids are unchanged (`starter`, `growth`, `enterprise`); only labels changed. The trial behaves as Pro.
The single source of truth is `src/tenancy/plans.js`; per-school operator overrides still win.

| Feature | Basic | Pro | Advanced |
| --- | :-: | :-: | :-: |
| Simple billing (bills, paid/unpaid) | ✓ | ✓ | ✓ |
| Invoices (numbered, printable, parent view) | – | ✓ | ✓ |
| e-Invoice for LHDN MyInvois (sandbox mock; see `EINVOICE_NOTES.md`) | – | – | ✓ |
| Report card generator | – | ✓ | ✓ |
| Timetable auto-generator (manual timetable on all plans) | – | – | ✓ |
| Staff payroll (EPF, SOCSO, EIS, PCB, payslips) | – | – | ✓ |
| Activities, clubs & trips | – | ✓ | ✓ |

Payroll rates are editable estimates — verify against KWSP, PERKESO and LHDN before paying staff.

## Page access, e-signatures and payroll links

- **Page access:** the Manager opens *Admins → Page access* to give an administrator a department (Front desk, Finance, Academic office, Custom) and tick which pages they may open. The Subscription page is Manager-only unless granted (view-only) to an admin or a teacher.
- **Payroll links to staff:** with the Advanced plan, every teacher, administrator, manager and office-staff record automatically gets a payroll record (flagged *Needs setup*). A payroll run can't be finalised until all are set up, so nobody is missed.
- **E-signatures:** staff save a drawn/typed signature in *Profile*. To sign a report card, payslip or invoice they must scroll to the end, wait a few seconds, tick "I have read this document" and confirm their password. A signature is bound to the document's content; if it changes afterwards the signature shows as void.
- These rules run in the browser. Server-side enforcement and certified digital signatures come with the Supabase stage (`STORE_LAUNCH.md`).
