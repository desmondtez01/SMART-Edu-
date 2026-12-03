# SMART-Edu — Greenford School management prototype

Four role portals (Manager, Admin, Teacher, Parent) behind a single login. React 18 + Vite.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production bundle in dist/
npm run lint
```

Demo logins (from `src/config/roles.js`): `grace.okoro`/`admin123` (manager), `priya.nair`/`admin123` (admin),
`james.carter`/`teach123` (teacher), `fatima.khan`/`parent123` (parent).

## Layout

| Path | Responsibility |
|---|---|
| `src/App.jsx`, `src/app/TabRouter.jsx` | Root composition and role/tab routing. Each portal is a lazy-loaded chunk |
| `src/features/<area>/` | One component per file: auth, profile, manager, admin, teacher, parent, grades, messages, billing, activities, timetable, announcements |
| `src/components/` | Shared UI (`ui/`), page chrome (`layout/`), `DeleteGuard`, `ErrorBoundary` |
| `src/domain/` | Pure business logic, no React: audit diffing, change requests, assessment/term rules, messaging + unread, rules-based assistant bot, activity enrolment, timetable generator |
| `src/features/admin/tabs/` | One component per admin tab, each owning its own state; `AdminViews.jsx` is a thin dispatcher and `useFixedAssessmentSync` keeps the per-term assessment slots in step |
| `src/hooks/` | `useSchoolData`, `useSession`, `useParentLang`, `useAuditedPersist`, `useDocumentMeta`, `useEscapeToCloseModal` |
| `src/services/` | `storage.js` (only file touching storage) and `schoolRepository.js` (load / save / poll) |
| `src/data/seed.js` | Demo data — delete when a real backend exists |
| `src/i18n/` | `LangContext`, languages, one locale file per language |
| `src/config/` | Roles, tabs, academic constants, storage keys |
| `src/styles/theme.css` | Design tokens and all styles |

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

- **Auth is client-side.** Passwords are unsalted SHA-256 compared in the browser; the full `users` list (with hashes) is delivered to every client; no rate limiting; the session is just a user id in storage.
- **Authorisation is UI-only.** Role checks decide what renders, but every client holds all data (billing, messages, other families' records).
- **The "append-only" audit log and the delete-password prompt are enforced client-side only.** `useDeleteGuard` fails open outside its provider.
- **One JSON document, last-write-wins**, polled every 3.5 s. Concurrent writers can overwrite each other.
- Large components remain (`TeacherViews`, `MessagesTab`, `ParentViews`, `AdminGradesTab`, ~300-400 lines); the same per-tab split used for admin would apply.
- Login has no rate limiting or lockout (it can't be enforced client-side); "Term 1/2/3" labels and the assistant's replies are not translated.
- Demo credentials are displayed on the login screen; remove with the seed data.

Suggested backend path (e.g. Supabase/Postgres): normalise `SEED` into tables (users, students, classes, grades, bills, conversations/messages, audit_log …), use real auth + row-level security per role, implement `schoolRepository` against it, and make the audit log an insert-only table written by triggers.
