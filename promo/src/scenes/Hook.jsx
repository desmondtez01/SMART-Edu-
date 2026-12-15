import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Scene, getScene } from "../components/Scene";
import { Wordmark } from "../components/Wordmark";
import { clamp, pop } from "../components/anim";
import { C, SANS, SERIF } from "../theme";

/* Scattered "files" that jitter around, then get swept into one SKYschool workspace. */
const CHAOS = [
  { t: "fees_FINAL_v7.xlsx", x: 150, y: 300, r: -7, c: "#2e7d4f" },
  { t: "timetable (copy 3).xlsx", x: 720, y: 250, r: 5, c: "#2e7d4f" },
  { t: "WhatsApp · \"who has paid?\"", x: 1230, y: 330, r: -4, c: "#25a05a" },
  { t: "attendance_Mon.pdf", x: 330, y: 520, r: 6, c: C.rust },
  { t: "report cards DRAFT.docx", x: 880, y: 500, r: -6, c: "#2b5fb0" },
  { t: "parent_list_OLD.csv", x: 1350, y: 560, r: 8, c: C.soft },
  { t: "invoices — which version?", x: 120, y: 700, r: 4, c: C.rust },
  { t: "Sticky: call Mrs Lim re fees", x: 690, y: 730, r: -9, c: "#b8860b" },
  { t: "Excel: timetable CLASH!", x: 1180, y: 760, r: 5, c: C.rust },
];

export const Hook = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sc = getScene("hook");
  const SWEEP = 112;
  const sweep = interpolate(frame, [SWEEP, SWEEP + 26], [0, 1], clamp);
  const reveal = pop(frame, fps, SWEEP + 20);
  const before = interpolate(frame, [SWEEP - 6, SWEEP + 8], [1, 0], clamp);
  return (
    <Scene id="hook">
      <div style={{ position: "absolute", left: 0, right: 0, top: 84, textAlign: "center", opacity: before }}>
        <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 22, letterSpacing: 3, textTransform: "uppercase", color: C.gold }}>{sc.eyebrow}</div>
        <div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 72, color: C.navy, marginTop: 10 }}>{sc.headline}</div>
      </div>
      {CHAOS.map((d, i) => {
        const enter = pop(frame, fps, 6 + i * 4);
        const jx = Math.sin((frame + i * 17) / 7) * 7, jy = Math.cos((frame + i * 11) / 9) * 6, jr = Math.sin((frame + i * 5) / 11) * 2.2;
        const tx = interpolate(sweep, [0, 1], [d.x + jx, 960 - 190], clamp), ty = interpolate(sweep, [0, 1], [d.y + jy, 560], clamp);
        const sc2 = interpolate(sweep, [0, 1], [1, 0.25], clamp);
        return (
          <div key={d.t} style={{ position: "absolute", left: tx, top: ty, transform: `rotate(${d.r + jr}deg) scale(${sc2 * enter})`, opacity: enter * (1 - sweep), padding: "16px 24px", borderRadius: 12, background: "#fff", borderLeft: `8px solid ${d.c}`, boxShadow: "0 10px 26px rgba(20,40,58,.18)", fontFamily: SANS, fontWeight: 600, fontSize: 28, color: C.ink, whiteSpace: "nowrap" }}>
            {d.t}
          </div>
        );
      })}
      <div style={{ position: "absolute", left: 0, right: 0, top: 330, textAlign: "center", opacity: reveal, transform: `scale(${interpolate(reveal, [0, 1], [0.9, 1], clamp)})` }}>
        <Wordmark size={150} />
        <div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 56, color: C.navy, marginTop: 34 }}>{sc.headline2}</div>
        <div style={{ fontFamily: SANS, fontSize: 30, color: C.soft, marginTop: 16 }}>Schools · Tuition centers · Enrichment centers</div>
      </div>
    </Scene>
  );
};
