# Live app capture plan & asset checklist

Pair real product footage with the motion graphics. Stills for every scene are already captured by
`npm run capture` (see below) and used by the Remotion composition; this plan is for recording **real screen video** to
replace or supplement them.

## Setup

```bash
# terminal 1 — repo root
npm install && npm run dev          # http://localhost:5173
```

- Browser: Chromium/Chrome, fresh profile (no extensions, no bookmarks bar), window **1440×900** (or 1920×1080), 100 % zoom, DPR 2 for crisp text.
- Start from a clean storage state: DevTools → Application → Clear site data (so the login screen shows **no "recent School IDs" chips**, which would otherwise list IDs from earlier takes).
- Screen recorder at 30 fps (match the composition); hide the cursor or use a highlight cursor.
- Keep takes short (5–10 s each) and leave 1 s of stillness at the start/end for transitions.

## Test School IDs and accounts

| School ID | Center | Plan / state | Use it for |
|---|---|---|---|
| `SKY-KL-001` | Bright Horizon Academy (School) | Advanced · active | **Hero school.** Timetable generator, billing, e-Invoice, report card, all tabs |
| `SKY-SG-002` | Orchard Tuition Centre | Pro · active, renews in 9 days | Optional: renewal-window banner; "other center" for the isolation shot |
| `SKY-PG-003` | Little Sparks Enrichment Hub | Basic · active | Optional: seat limit + locked Pro features (upsell b-roll) |
| `SKY-JB-004` | Maple Grove Learning Centre | Trial · 9 days left | Optional: trial banner |
| `SKY-IP-005` / `SKY-MK-006` / `SKY-BK-007` | Riverside / Summit Prep / Cedar Hill | Expired / suspended / past due | Not for the promo (gate screens) |

Logins (same in every demo school): **manager** `grace.okoro` / `admin123` · **admin** `priya.nair` / `admin123` ·
**teacher** `james.carter` / `teach123` · **parent** `fatima.khan` / `parent123`.
New-center demo: register on screen (any name; e.g. "Sunrise Learning Centre", manager `mia.mgr`, password `Sunrise2026`) —
the School ID is auto-generated (e.g. `SKY-KL-008`).
**Never show** the operator console (`/#/operator`, `platform.admin`) in public footage.

## Shot list (maps 1:1 to scenes in `SCRIPT.md`)

| Shot | Scene | Account / School ID | Exact action to record | Still already captured |
|---|---|---|---|---|
| A1 | 2 | none | Empty login. Click School ID, type `SKY-KL-001` slowly. Pause on the field (shows "no directory": nothing to pick from). | `01-login-empty.png` |
| A2 | 2 | none | Enter School ID `SKY-SG-002`, username `mia.mgr`, any password → press Sign in. Hold on the red generic error 2 s. | `02-login-denied.png` |
| A3 | 2 | `SKY-KL-001` then `SKY-SG-002` | (b-roll) Sign in as `priya.nair` to KL, sign out, sign in to SG: different school name chip in the top bar each time. | `07-admin-overview.png` |
| B1 | 3 | new center | Login → "Register a new school or center" → fill form (center type, region, plan = Trial, manager details) → submit. | `03-register.png` |
| B2 | 3 | new center | Success card with the generated School ID; click Copy; "Open my workspace". | `04-registered.png` |
| B3 | 3 | new center (manager) | Manager overview of an empty workspace (offers *Load Demo Sample Data*). | `05-manager-empty.png` |
| B4 | 3 | new center (manager) | Admins tab → "Add administrator" → show temporary password step; then open an admin's **page access** (department picker). | `06-manager-admins.png` |
| C1 | 4 | `SKY-KL-001` / admin | Timetable → **Auto-generate** → Next → Next → Generate (3 s) → "375 lessons … no clashes" → Apply. | `10-generator-step1.png`, `10b-generator-result.png` |
| C2 | 4 | same | Class view (Year 7 – 7A) full week; then **Teacher** view; drag one lesson to a new slot, show conflict badge, undo. | `08-timetable.png` |
| C3 | 4 | same | **Rules** tab (days, periods, teacher time-off) and **Conflicts** tab. Print preview + CSV button. | `09-timetable-rules.png`, `09b-timetable-conflicts.png` |
| D1 | 5 | `SKY-KL-001` / admin | Billing: the four totals, then type "Aisha" in the search box → one result. | `11-billing-search.png`, `12-billing-results.png` |
| D2 | 5 | same | **Fee plans** tab → New fee plan (Monthly tuition fee, 450, day 1, pick classes 7A + 7B) → Save. | `13a-fee-plan-form.png`, `13-fee-plans.png` |
| D3 | 5 | same | Open the bill's adjust icon → 10 % discount, reason "Sibling discount" → payable RM 405.00 → Apply. | `12b-bill-discount.png` |
| D4 | 5 | same (Advanced) | **e-Invoice settings** → fill supplier details → Save & Close → reopen: "Locked … Read-only" and "Request change". Then (manager) Approvals tab showing the change request. | `14-einvoice-locked.png` |
| E1 | 6 | `SKY-KL-001` / admin | Grades → search "Aisha" → open record → **Report card** → switch A4/Letter → "Print / Save as PDF". | `15-grades.png`, `16-report-card.png` |
| F1 | 7 | none | Clean login screen as the end-card background (optional). | `01-login-empty.png` |

Optional b-roll for longer cuts: parent portal in 中文 / 한국어 / 日本語 (`fatima.khan`), teacher attendance (`james.carter`),
Subscription page / plan picker (manager), operator-free plan-gate banners on `SKY-JB-004` / `SKY-SG-002`.

## Asset checklist

- [ ] Real-footage clips A1–F1 (MP4/MOV, 30 fps, ≥1440×900) in `promo/public/footage/` (create the folder; swap `<Img>` for `<OffthreadVideo>` in a scene when ready)
- [ ] Stills refreshed: `npm run capture` (app on :5173, set `CHROMIUM_PATH` if Playwright's browser isn't installed)
- [ ] Brand: wordmark is live text in `src/components/Wordmark.jsx` (Lora, gold "SKY" + navy "school"); app icon at `../public/icons/icon.svg` for an end-card badge
- [ ] Fonts: promo uses Lora / IBM Plex Sans if installed on the render machine, otherwise Georgia / Helvetica. Install both for a pixel-match with the app
- [ ] Narration track (optional): record from `captions/voiceover.txt`, export `public/audio/vo.mp3`, set `VO_FILE = "audio/vo.mp3"` in `src/script.js`
- [ ] Music bed (optional, royalty-free, −20 dB under VO): `public/audio/bed.mp3` + an `<Audio volume={0.2}>` in `src/Root.jsx`
- [ ] CTA website: set `CTA_URL` in `src/script.js` once the public site address is final
- [ ] Captions: `npm run srt` → `captions/skyschool-promo.srt` for social uploads
- [ ] Legal: privacy/terms are at `public/privacy.html` / `public/terms.html` — link in the video description
- [ ] Final review against the **claims guardrails** at the bottom of `SCRIPT.md`
