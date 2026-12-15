# SKYschool — 55-second marketing video: concept, script, shot list

**Audience:** owners and managers of schools, tuition centers and enrichment centers who juggle spreadsheets,
WhatsApp and paper — and don't want their center listed in a public directory.

**Core message:** *One platform for every center. Private by design.*

**Tone:** calm, practical, a little wry in the hook; confident and concrete after that. Real product UI throughout —
no mock-ups of features that don't exist.

**Format:** 1920×1080, 30 fps, 55 s (1650 frames). Silent master with burned-in subtitles; narration is optional
(`captions/voiceover.txt`, ~115 words ≈ 2.1 words/s — slow enough to read comfortably).

## Timeline

| # | Time | Scene | Headline caption (on screen) | Narration (timed) | Visual direction |
|---|---|---|---|---|---|
| 1 | 0:00–0:06.5 | **Hook** | "Spreadsheets. Chats. Paper." → "One workspace for every center." | 0:00 "Fees in one spreadsheet. Timetables in another. Parents chasing you on WhatsApp." | Nine "files" (`fees_FINAL_v7.xlsx`, `timetable (copy 3).xlsx`, a WhatsApp "who has paid?", a sticky note…) jitter and overlap. At ~3.7 s they are swept into the middle and the SKYschool wordmark resolves. |
| 2 | 0:06.5–0:15.5 | **Private School ID login + separate workspaces** | "Your School ID is the key." / "No public school directory. Every center gets its own separate workspace." | 0:07 "Every center gets a private workspace — no public directory." · 0:11 "Sign in with your School ID — one center, one workspace." | Login card; `SKY-KL-001` types into the School ID field ("Never listed publicly"). Cut to the real failed sign-in — "Same message every time". Then three center cards (`SKY-KL-001` / `SKY-SG-002` / `SKY-PG-003`) with lock icons: one workspace per School ID. |
| 3 | 0:15.5–0:23.5 | **Single-Manager onboarding + team access** | "One Manager. Everyone else by invitation." | 0:16 "Register once, get one Manager account, then invite your team and add parents and students." | Real "Sunrise Learning Centre is registered" card with the generated School ID highlighted → Manager's *Admins* tab ("Invite administrators", "Each new account sets its own password at first sign-in"). Role chips: Manager · Administrators · Teachers · Parents. Line: Manager controls which pages each administrator can open. |
| 4 | 0:23.5–0:31 | **Timetable generator** | "A clash-free timetable in minutes." | 0:24 "Build a clash-free timetable with the guided generator — and see conflicts the moment they happen." | Real 3-step generator result: "375 lessons · 15 classes · no clashes". Cut to the populated class timetable: "No conflicts", "Print · CSV". |
| 5 | 0:31–0:43 | **Search-first billing, fee plans, discounts, locked e-Invoice** | "Search-first billing that runs itself." (4-step tracker) | 0:31 "Billing starts with search, not scrolling." · 0:34 "Set a fee plan once — invoices issue automatically." · 0:37 "Discounts carry a recorded reason." · 0:40 "e-Invoice settings stay locked without Manager approval." | Four 3-second beats on real screens: search "Aisha" → one matching bill · Fee plans tab with "Monthly tuition fee RM 450.00, billed on day 1" · Adjust-bill modal, 10 % "Sibling discount" → RM 405.00 payable · e-Invoice settings showing "Locked since … Read-only". |
| 6 | 0:43–0:49 | **Report card PDF** | "Polished report cards, ready for PDF." | 0:44 "Then turn grades into polished report cards, ready to save as PDF." | Real report-card preview (banner header with School ID, term table, term average / overall grade, attendance, grading key). "Save as PDF" and "Term average" marks. |
| 7 | 0:49–0:55 | **Call to action** | "SKYschool — One platform for every school and center." | 0:50 "SKYschool — one platform for every center. Start your free 14-day trial." | Dark navy slide: wordmark, benefit chips (Private School ID login · Separate workspace per center · Auto recurring fees · 4 role portals · Parent portal in 4 languages), gold button "Start your free 14-day trial". Optional URL line via `CTA_URL` in `src/script.js`. |

## Claims guardrails (what the footage may and may not say)

Everything on screen is from the running app. Before publishing, keep these true:

- **Isolation:** the app keeps one storage document per School ID and stamps every record, but `LOCAL_AUTH_NOTES.md`
  states this is a *structure, not a security boundary* until the Supabase/RLS backend is connected. The video says
  "separate workspace per School ID" — don't upgrade it to "secure/encrypted/tamper-proof" until that ships.
- **Student access:** there are student *records*, not student logins (roles: Manager, Administrator, Teacher, Parent).
  The script says "add parents and students", never "student sign-in".
- **Invoices "issue automatically":** fee plans issue invoices when a Manager/Admin next opens SKYschool on or after the
  billing date (see the note on the Fee plans screen), not from a server cron. Fine for a promo; reword if you add a backend scheduler.
- **e-Invoice (LHDN MyInvois):** sandbox/mock only (`EINVOICE_NOTES.md`). The video shows the *settings lock*, not live
  submission — don't add "submit to LHDN" language until the live adapter exists. Feature is Advanced-plan only.
- **Plans / trial:** Trial 14 days, no card (`src/tenancy/plans.js`). Timetable *auto-generator* and e-Invoice are Advanced;
  report cards and invoices are Pro and up. Say "available on Pro/Advanced" in any plan-specific cut.
- **Languages:** the parent portal is translated to English, 简体中文, 한국어, 日本語 (assistant replies stay English).
