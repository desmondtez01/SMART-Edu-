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
| `src/App.jsx`, `src/app/TabRouter.jsx` | Root composition and role/tab routing only |
| `src/features/<area>/` | One component per file: auth, profile, manager, admin, teacher, parent, grades, messages, billing, activities, timetable, announcements |
| `src/components/` | Shared UI (`ui/`), page chrome (`layout/`), `DeleteGuard`, `ErrorBoundary` |
| `src/domain/` | Pure business logic, no React: audit diffing, change requests, assessment/term rules, messaging + unread, rules-based assistant bot, activity enrolment, timetable generator |
| `src/hooks/` | `useSchoolData`, `useSession`, `useParentLang`, `useAuditedPersist` |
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

## Known gaps — not a production system yet

These are inherent to a client-only prototype and need a backend, not more refactoring:

- **Auth is client-side.** Passwords are unsalted SHA-256 compared in the browser; the full `users` list (with hashes) is delivered to every client; no rate limiting; the session is just a user id in storage.
- **Authorisation is UI-only.** Role checks decide what renders, but every client holds all data (billing, messages, other families' records).
- **The "append-only" audit log and the delete-password prompt are enforced client-side only.** `useDeleteGuard` fails open outside its provider.
- **One JSON document, last-write-wins**, polled every 3.5 s. Concurrent writers can overwrite each other.
- **`AdminViews` (≈1,100 lines, 36 `useState`s)** is moved intact; splitting it per tab with colocated state is the next refactor.
- Demo credentials are displayed on the login screen; remove with the seed data.

Suggested backend path (e.g. Supabase/Postgres): normalise `SEED` into tables (users, students, classes, grades, bills, conversations/messages, audit_log …), use real auth + row-level security per role, implement `schoolRepository` against it, and make the audit log an insert-only table written by triggers.
