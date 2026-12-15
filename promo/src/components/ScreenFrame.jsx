import { Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, SANS } from "../theme";
import { clamp, pop } from "./anim";

const IMG_W = 1440;
const IMG_H = 900;

/* Real product screenshot in a light window chrome, with optional highlight marks.
   `crop` and mark rects are in screenshot pixels (1440×900); `width` is the on-canvas width of the cropped area.
   marks: [{ x, y, w, h, at, label, side: "above" | "below" | "left" | "right" | "outside" | "belowRight" | "aboveRight" }] — `at` is the frame the mark appears. */
export const ScreenFrame = ({ src, crop = { x: 0, y: 0, w: IMG_W, h: IMG_H }, left, top, width, delay = 0, marks = [], opacity = 1, drift = 0.00022 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = pop(frame, fps, delay);
  const k = width / crop.w;
  const height = crop.h * k;
  const scale = 1 + frame * drift;
  return (
    <div style={{ position: "absolute", left, top, width, opacity: p * opacity, transform: `translateY(${interpolate(p, [0, 1], [40, 0], clamp)}px) scale(${interpolate(p, [0, 1], [0.97, 1], clamp) * scale})`, transformOrigin: "50% 40%" }}>
      <div style={{ borderRadius: 18, background: C.card, boxShadow: "0 30px 70px rgba(20,40,58,.28), 0 0 0 1px rgba(31,59,77,.12)", overflow: "hidden" }}>
        <div style={{ height: 34, background: "#f4f3ee", borderBottom: `1px solid ${C.line}`, display: "flex", alignItems: "center", gap: 8, paddingLeft: 16 }}>
          {["#e0675a", "#e5b84a", "#6bb26b"].map((c) => <span key={c} style={{ width: 12, height: 12, borderRadius: 6, background: c }} />)}
        </div>
        <div style={{ position: "relative", width, height, overflow: "hidden" }}>
          <Img src={staticFile(src)} style={{ position: "absolute", left: -crop.x * k, top: -crop.y * k, width: IMG_W * k, height: IMG_H * k }} />
        </div>
      </div>
      {/* Marks live outside the clipped image so labels can hang past its edges. */}
      <div style={{ position: "absolute", left: 0, top: 34, width, height }}>
        {marks.map((m, i) => <Mark key={i} m={m} k={k} crop={crop} frame={frame} fps={fps} W={width} H={height} />)}
      </div>
    </div>
  );
};

const Mark = ({ m, k, crop, frame, fps, W, H }) => {
  const p = pop(frame, fps, m.at ?? 0, 18);
  if (frame < (m.at ?? 0)) return null;
  const x = (m.x - crop.x) * k, y = (m.y - crop.y) * k, w = m.w * k, h = m.h * k;
  const pulse = 0.5 + 0.5 * Math.sin(frame / 6);
  const side = m.side || "below";
  const lab = { position: "absolute", whiteSpace: "nowrap", background: C.gold, color: C.navyDeep, fontFamily: SANS, fontWeight: 700, fontSize: 24, padding: "9px 18px", borderRadius: 999, boxShadow: "0 8px 20px rgba(0,0,0,.22)" };
  const pos = side === "aboveRight" ? { right: W - (x + w), bottom: H - y + 12 } : side === "belowRight" ? { right: W - (x + w), top: y + h + 12 } : side === "outside" ? { left: x, top: H + 14 } : side === "above" ? { left: x, bottom: H - y + 12 } : side === "right" ? { left: x + w + 14, top: y + h / 2 - 22 } : side === "left" ? { right: W - x + 14, top: y + h / 2 - 22 } : { left: x, top: y + h + 12 };
  return (
    <>
      <div style={{ position: "absolute", left: x - 6, top: y - 6, width: w + 12, height: h + 12, borderRadius: 10, border: `4px solid ${C.gold}`, boxShadow: `0 0 ${14 + pulse * 18}px rgba(199,154,62,${0.45 + pulse * 0.3})`, opacity: p, transform: `scale(${interpolate(p, [0, 1], [1.08, 1], clamp)})` }} />
      {m.label && <div style={{ ...lab, ...pos, opacity: p, transform: `translateY(${interpolate(p, [0, 1], [8, 0], clamp)}px)` }}>{m.label}</div>}
    </>
  );
};
