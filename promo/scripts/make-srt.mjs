/* Generates captions/skyschool-promo.srt and captions/voiceover.txt from src/script.js.
   Run: npm run srt   (no dependencies) */
import { mkdirSync, writeFileSync } from "node:fs";
import { readFileSync } from "node:fs";

// Load src/script.js (pure data, ES module syntax) without needing "type": "module" in package.json.
const src = readFileSync(new URL("../src/script.js", import.meta.url), "utf8");
const { FPS, SCENES } = await import(`data:text/javascript;base64,${Buffer.from(src).toString("base64")}`);

const ts = (sec) => {
  const ms = Math.round(sec * 1000);
  const p = (n, w = 2) => String(n).padStart(w, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};

const cues = SCENES.flatMap((s) => s.vo.map((l) => ({ from: s.start / FPS + l.at, to: s.start / FPS + l.to, text: l.text, scene: s.id })));
const srt = cues.map((c, i) => `${i + 1}\n${ts(c.from)} --> ${ts(c.to)}\n${c.text}\n`).join("\n");
const vo = cues.map((c) => `[${ts(c.from).slice(3, 8)}–${ts(c.to).slice(3, 8)}] (${c.scene}) ${c.text}`).join("\n");
const words = cues.reduce((n, c) => n + c.text.split(/\s+/).length, 0);

mkdirSync(new URL("../captions/", import.meta.url), { recursive: true });
writeFileSync(new URL("../captions/skyschool-promo.srt", import.meta.url), srt);
writeFileSync(new URL("../captions/voiceover.txt", import.meta.url), `${vo}\n\n${words} words\n`);
console.log(`Wrote ${cues.length} cues (${words} words) to captions/`);
