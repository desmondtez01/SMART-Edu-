/* Single source of truth for the promo: timeline, headline captions and voice-over.
   Pure data (no JSX) so scripts/make-srt.mjs can read it too. Frames are at FPS. */
export const FPS = 30;
export const WIDTH = 1920;
export const HEIGHT = 1080;

/* Optional: drop a narration track in promo/public/audio/ and set e.g. "audio/vo.mp3". null = silent. */
export const VO_FILE = null;
/* Shown on the CTA slide. Leave "" to hide the line until the public website address is final. */
export const CTA_URL = "";

const s = (sec) => Math.round(sec * FPS);

/* `vo` times are seconds from the start of the scene; `text` doubles as the on-screen subtitle. */
export const SCENES = [
  {
    id: "hook", start: 0, dur: s(6.5),
    eyebrow: "The problem", headline: "Spreadsheets. Chats. Paper.", headline2: "One workspace for every center.",
    vo: [{ at: 0.3, to: 5.8, text: "Fees in one spreadsheet. Timetables in another. Parents chasing you on WhatsApp." }],
  },
  {
    id: "private", start: s(6.5), dur: s(9),
    eyebrow: "Private by design", headline: "Your School ID is the key.", sub: "No public school directory. Every center gets its own separate workspace.",
    vo: [
      { at: 0.3, to: 4.4, text: "Every center gets a private workspace — no public directory." },
      { at: 4.6, to: 8.7, text: "Sign in with your School ID — one center, one workspace." },
    ],
  },
  {
    id: "onboard", start: s(15.5), dur: s(8),
    eyebrow: "Onboarding", headline: "One Manager. Everyone else by invitation.", sub: "Register once, then build your team from the workspace.",
    vo: [{ at: 0.3, to: 7.6, text: "Register once, get one Manager account, then invite your team and add parents and students." }],
  },
  {
    id: "timetable", start: s(23.5), dur: s(7.5),
    eyebrow: "Timetable generator", headline: "A clash-free timetable in minutes.", sub: "Guided generator, live conflict checks, print and CSV.",
    vo: [{ at: 0.3, to: 7.2, text: "Build a clash-free timetable with the guided generator — and see conflicts the moment they happen." }],
  },
  {
    id: "billing", start: s(31), dur: s(12),
    eyebrow: "Billing", headline: "Search-first billing that runs itself.",
    vo: [
      { at: 0.3, to: 3.0, text: "Billing starts with search, not scrolling." },
      { at: 3.2, to: 6.4, text: "Set a fee plan once — invoices issue automatically." },
      { at: 6.6, to: 9.0, text: "Discounts carry a recorded reason." },
      { at: 9.2, to: 11.8, text: "e-Invoice settings stay locked without Manager approval." },
    ],
  },
  {
    id: "report", start: s(43), dur: s(6),
    eyebrow: "Report cards", headline: "Polished report cards, ready for PDF.", sub: "A4 or Letter · remarks · attendance · grading key",
    vo: [{ at: 0.3, to: 5.6, text: "Then turn grades into polished report cards, ready to save as PDF." }],
  },
  {
    id: "cta", start: s(49), dur: s(6),
    eyebrow: "Get started", headline: "SKYschool", sub: "One platform for every school and center.",
    vo: [{ at: 0.3, to: 5.6, text: "SKYschool — one platform for every center. Start your free 14-day trial." }],
  },
];

export const TOTAL_FRAMES = SCENES[SCENES.length - 1].start + SCENES[SCENES.length - 1].dur;
