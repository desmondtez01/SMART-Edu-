import { useCurrentFrame } from "remotion";
import { C, SANS } from "../theme";
import { FPS } from "../script";
import { clamp } from "./anim";
import { interpolate } from "remotion";

/* Lower-third subtitle bar driven by a scene's `vo` lines (seconds relative to scene start). */
export const Subtitles = ({ lines, light = false }) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const line = lines.find((l) => t >= l.at && t < l.to);
  if (!line) return null;
  const a = Math.min(interpolate(t, [line.at, line.at + 0.25], [0, 1], clamp), interpolate(t, [line.to - 0.25, line.to], [1, 0], clamp));
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 52, display: "flex", justifyContent: "center", opacity: a }}>
      <div style={{ maxWidth: 1400, padding: "16px 34px", borderRadius: 18, background: light ? "rgba(255,255,255,.14)" : "rgba(20,40,58,.92)", color: "#fff", fontFamily: SANS, fontWeight: 500, fontSize: 31, lineHeight: 1.35, textAlign: "center", boxShadow: "0 10px 30px rgba(0,0,0,.22)", borderTop: `3px solid ${C.gold}` }}>
        {line.text}
      </div>
    </div>
  );
};
