/* Captures real SKYschool screens as PNG stills for the promo video.
   Usage (app running on :5173):  node capture/capture.cjs
   Needs Playwright + a Chromium; set CHROMIUM_PATH to use a specific binary. */
const { chromium } = require("playwright");
const path = require("path");
const OUT = path.join(__dirname, "..", "public", "shots");
const BASE = process.env.APP_URL || "http://127.0.0.1:5173";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const shot = async (name) => { await sleep(500); await p.screenshot({ path: path.join(OUT, `${name}.png`) }); console.log("shot", name); };
  const tab = async (n) => { await p.locator("nav button, .sm-tabs button").filter({ hasText: new RegExp(`^\\s*${n}\\s*$`) }).first().click(); await sleep(900); };
  const signOut = async () => { await p.locator(".sm-topbar button, header button").last().click(); await sleep(800); };
  const login = async (school, user, pw) => {
    await p.fill('input[aria-label="School ID"]', school);
    await p.fill('input[autocomplete="username"]', user);
    await p.fill('input[autocomplete="current-password"]', pw);
    await p.click("form button[type=submit], .sm-btn-block"); await sleep(1600);
  };

  // 1. Private School ID login — no directory, nothing listed
  await p.goto(BASE); await p.waitForSelector('input[aria-label="School ID"]'); await sleep(600);
  await shot("01-login-empty");
  // 2. Generic failure — never reveals whether the School ID or user exists
  await p.fill('input[aria-label="School ID"]', "SKY-SG-002");
  await p.fill('input[autocomplete="username"]', "mia.mgr");
  await p.fill('input[autocomplete="current-password"]', "notmyschool1");
  await p.click(".sm-btn-block"); await sleep(900); await shot("02-login-denied");

  // 3. Register a center → single Manager account
  await p.reload(); await p.waitForSelector(".sm-register-link");
  await p.click(".sm-register-link"); await sleep(800);
  await p.fill('input[placeholder^="e.g. Sunrise"]', "Sunrise Learning Centre");
  await p.selectOption(".sm-register select >> nth=0", { label: "Tuition Center" }).catch(() => {});
  await shot("03-register");
  const f = p.locator(".sm-register");
  await f.locator('input[autocomplete="name"], input[placeholder*="full name" i]').first().fill("Mia Tan").catch(() => {});
  await f.locator('input[placeholder*="username" i], input[autocomplete="username"]').first().fill("mia.mgr").catch(() => {});
  await f.locator('input[type=password]').first().fill("Sunrise2026").catch(() => {});
  await f.locator('button[type=submit]').click(); await sleep(1500); await shot("04-registered");
  await p.locator(".sm-modal-success .sm-btn, .sm-btn:has-text('Continue'), .sm-btn:has-text('workspace')").first().click().catch(() => {});
  await sleep(1800); await shot("05-manager-empty");
  await tab("Admins"); await shot("06-manager-admins");
  await signOut();

  // 4. Demo school, Advanced plan — admin features
  await p.goto(BASE); await p.waitForSelector('input[aria-label="School ID"]');
  await login("SKY-KL-001", "priya.nair", "admin123"); await shot("07-admin-overview");
  // Timetable studio: guided generator → apply → populated class view
  await tab("Timetable");
  await p.locator("button", { hasText: /Auto-generate/ }).first().click(); await sleep(900); await shot("10-generator-step1");
  for (let i = 0; i < 2; i++) { await p.locator(".sm-modal .sm-btn:has-text('Next')").click(); await sleep(500); }
  await p.locator(".sm-modal button:has-text('Generate')").click(); await sleep(1800); await shot("10b-generator-result");
  await p.locator(".sm-modal button:has-text('Apply timetable')").click(); await sleep(1500);
  await shot("08-timetable");
  await p.locator(".tt-tab", { hasText: "Rules" }).click(); await sleep(700); await shot("09-timetable-rules");
  await p.locator(".tt-tab", { hasText: /^Conflicts/ }).click(); await sleep(700); await shot("09b-timetable-conflicts");

  // Billing: search-first, fee plan (recurring), discount, locked e-invoice
  await tab("Billing"); await shot("11-billing-search");
  await p.fill('input[aria-label="Search bills"]', "Aisha"); await sleep(900); await shot("12-billing-results");
  await p.locator('button[aria-label], .sm-icon-btn').filter({ has: p.locator("svg") }).nth(0).waitFor().catch(() => {});
  await p.locator("tr", { hasText: "Aisha" }).locator("button").filter({ has: p.locator("svg.lucide-sliders-horizontal") }).click().catch(() => {});
  await sleep(700);
  if (await p.locator(".sm-modal h3:has-text('Adjust bill')").count()) {
    await p.selectOption('select[aria-label="Discount type"]', "percent"); await p.fill('input[aria-label="Discount value"]', "10");
    await p.fill('input[placeholder^="e.g. Sibling"]', "Sibling discount"); await sleep(500); await shot("12b-bill-discount");
    await p.locator(".sm-modal button:has-text('Apply adjustment')").click(); await sleep(900);
  }
  await p.locator('[role=tab]', { hasText: "Fee plans" }).click(); await sleep(600);
  await p.locator("button", { hasText: "New fee plan" }).click(); await sleep(500);
  await p.fill('input[placeholder^="e.g. Monthly tuition"]', "Monthly tuition fee"); await p.fill('.sm-modal input[type=number] >> nth=0', "450");
  await p.locator(".sm-chip-toggle").first().click(); await p.locator(".sm-chip-toggle").nth(1).click(); await sleep(500); await shot("13a-fee-plan-form");
  await p.locator(".sm-modal button:has-text('Save plan')").click(); await sleep(900); await shot("13-fee-plans");
  await p.locator("button", { hasText: /e-Invoice settings/ }).click(); await sleep(700);
  const m = p.locator(".bl-einv-modal");
  const fillBy = async (label, v) => m.locator("label.sm-field", { hasText: label }).first().locator("input").fill(v);
  await fillBy("Legal name", "Bright Horizon Academy Sdn Bhd"); await fillBy("Supplier TIN", "C2584563020"); await fillBy("Business registration", "202301012345");
  await fillBy("Street address", "12 Jalan Cahaya"); await fillBy("City", "Kuala Lumpur"); await fillBy("Postcode", "50450"); await fillBy("State code", "14");
  await fillBy("Phone", "+60 3 1234 5678"); await fillBy("Email", "accounts@brighthorizon.example"); await sleep(400);
  await m.locator("button:has-text('Save & Close')").click(); await sleep(900);
  await p.locator("button", { hasText: /e-Invoice settings/ }).click(); await sleep(800); await shot("14-einvoice-locked");
  await p.keyboard.press("Escape"); await sleep(300);

  // Report card
  await tab("Grades"); await p.fill('input[placeholder^="Search by student"]', "Aisha"); await sleep(600);
  await p.locator(".sm-list li, li").filter({ hasText: "Aisha Khan" }).first().click().catch(() => {}); await sleep(900); await shot("15-grades");
  await p.locator("button", { hasText: "Report card" }).first().click(); await sleep(1500); await shot("16-report-card");
  await p.keyboard.press("Escape");
  console.log("errors:", errs); await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
