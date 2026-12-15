import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Scene, getScene } from "../components/Scene";
import { Wordmark } from "../components/Wordmark";
import { clamp, pop } from "../components/anim";
import { CTA_URL } from "../script";
import { C, SANS, SERIF } from "../theme";

/* Only claims that are true of the product today (plans.js / README). */
const BENEFITS = ["Private School ID login", "Separate workspace per center", "Auto recurring fees", "4 role portals", "Parent portal in 4 languages"];

export const Cta = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sc = getScene("cta");
  const p = pop(frame, fps, 4);
  const btn = pop(frame, fps, 70);
  return (
    <Scene id="cta" dark>
      <div style={{ position: "absolute", left: 0, right: 0, top: 150, textAlign: "center", opacity: p, transform: `scale(${interpolate(p, [0, 1], [0.92, 1], clamp)})` }}>
        <Wordmark size={170} light />
        <div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 54, color: "#fff", marginTop: 26 }}>{sc.sub}</div>
      </div>
      <div style={{ position: "absolute", left: 120, right: 120, top: 500, display: "flex", justifyContent: "center", flexWrap: "wrap", gap: 16 }}>
        {BENEFITS.map((b, i) => {
          const q = pop(frame, fps, 24 + i * 6);
          return <span key={b} style={{ fontFamily: SANS, fontWeight: 600, fontSize: 27, color: "#fff", background: "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.28)", padding: "12px 26px", borderRadius: 999, opacity: q, transform: `translateY(${interpolate(q, [0, 1], [20, 0], clamp)}px)` }}>{b}</span>;
        })}
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 690, textAlign: "center", opacity: btn, transform: `translateY(${interpolate(btn, [0, 1], [24, 0], clamp)}px)` }}>
        <span style={{ display: "inline-block", fontFamily: SANS, fontWeight: 700, fontSize: 40, color: C.navyDeep, background: C.gold, padding: "22px 54px", borderRadius: 18, boxShadow: "0 18px 40px rgba(0,0,0,.35)" }}>Start your free 14-day trial</span>
        <div style={{ fontFamily: SANS, fontSize: 28, color: "rgba(255,255,255,.85)", marginTop: 22 }}>Register your school or center — no card needed.{CTA_URL ? `  ·  ${CTA_URL}` : ""}</div>
      </div>
    </Scene>
  );
};
