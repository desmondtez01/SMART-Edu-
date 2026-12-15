import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C, SANS, SERIF } from "../theme";
import { clamp, pop } from "./anim";

/* Left-column on-screen headline caption: eyebrow, big serif headline, optional sub-line. */
export const Headline = ({ eyebrow, text, sub, light = false, delay = 0, left = 90, top = 150, width = 600, size = 64 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = pop(frame, fps, delay);
  const fg = light ? "#fff" : C.navy;
  return (
    <div style={{ position: "absolute", left, top, width, opacity: p, transform: `translateY(${interpolate(p, [0, 1], [26, 0], clamp)}px)` }}>
      <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 22, letterSpacing: 3, textTransform: "uppercase", color: C.gold, marginBottom: 18 }}>{eyebrow}</div>
      <div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: size, lineHeight: 1.08, color: fg }}>{text}</div>
      {sub && <div style={{ fontFamily: SANS, fontSize: 28, lineHeight: 1.4, color: light ? "rgba(255,255,255,.85)" : C.soft, marginTop: 22 }}>{sub}</div>}
    </div>
  );
};
