# SKYschool promo video (Remotion)

A 55-second, 1920×1080 / 30 fps marketing video built from **real SKYschool screenshots** plus motion graphics.
It lives in its own folder with its own `package.json`, so it never touches the main app's `npm run build` / `npm run lint`
(Vite builds from `index.html`; ESLint only lints `src/`).

- Concept, timed narration, captions and visual direction → [`SCRIPT.md`](SCRIPT.md)
- Screens, School IDs, accounts, shots and asset checklist → [`CAPTURE_PLAN.md`](CAPTURE_PLAN.md)

## Versions

`remotion` / `@remotion/cli` **4.0.550** (pinned), React 18.3.1 (same as the main app), `playwright` only for `npm run capture`.

## Preview and render

```bash
cd promo
npm install
npm run preview          # Remotion Studio — scrub the timeline, tune any scene (Scene-hook, Scene-billing, …)
npm run render           # → out/skyschool-promo.mp4  (≈3 min on 2 cores)
npm run still            # → out/poster.png (frame 1000)
npm run srt              # → captions/skyschool-promo.srt + captions/voiceover.txt
```

Remotion downloads its own headless Chrome the first time. On an offline/locked-down machine point it at an installed
Chromium instead:

```bash
REMOTION_BROWSER=/path/to/chromium npm run render
```

## Where things are

| Path | What |
|---|---|
| `src/script.js` | **Single source of truth**: scene timing, headline captions, voice-over/subtitle text, `VO_FILE`, `CTA_URL` |
| `src/Root.jsx` | `SkySchoolPromo` (full video) + one `Scene-<id>` composition per scene |
| `src/scenes/*.jsx` | Hook, PrivateId, Onboard, Timetable, Billing, Report, Cta |
| `src/components/` | `ScreenFrame` (screenshot in a window + highlight marks), `Headline`, `Steps`, `Subtitles`, `Wordmark`, `Backdrop` |
| `src/theme.js` | Brand tokens copied from the app's `theme.css` |
| `public/shots/*.png` | Real UI stills (1440×900) captured from the running app |
| `capture/capture.cjs` | Playwright script that regenerates those stills (`npm run dev` in the repo root first, then `npm run capture`) |
| `scripts/make-srt.mjs` | SRT + narration text from `src/script.js` |

## Changing things

- **Retime / reword**: edit `src/script.js` only (scene `start`/`dur` in frames via seconds, `vo` lines). Keep VO ≤ ~2.5 words per second.
- **New screenshot**: add a step to `capture/capture.cjs`, run `npm run capture`, reference `shots/<name>.png` in a scene.
  Highlight rectangles are in screenshot pixels (1440×900), see `marks` in `ScreenFrame`.
- **Real video instead of stills**: put clips in `public/footage/` and swap `<Img>` for `<OffthreadVideo>` in `ScreenFrame`.
- **Narration / music**: set `VO_FILE` in `src/script.js`; see the asset checklist.

## Notes

- The stills were captured with Chromium at 1440×900 from the app at `origin/main` (SKYschool). If the UI changes, re-run `npm run capture`
  and re-check the highlight rectangles.
- Fonts: Lora and IBM Plex Sans if installed on the render machine, otherwise Georgia / Helvetica.
- Review the *claims guardrails* in `SCRIPT.md` before publishing (isolation wording, no student logins, sandbox e-Invoice).
