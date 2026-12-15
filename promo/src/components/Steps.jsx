import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { C, SANS } from "../theme";
import { clamp, pop } from "./anim";

/* Left-column checklist. `active` (index) highlights the current item; `at` frames stagger the entrance. */
export const Steps = ({ items, left = 90, top = 520, width = 600, active = -1, start = 20, gap = 14 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ position: "absolute", left, top, width, display: "flex", flexDirection: "column", gap }}>
      {items.map((t, i) => {
        const p = pop(frame, fps, start + i * 7);
        const on = active === i || active === -1;
        return (
          <div key={t} style={{ display: "flex", alignItems: "center", gap: 16, opacity: p * (on ? 1 : 0.45), transform: `translateX(${interpolate(p, [0, 1], [-30, 0], clamp)}px)` }}>
            <span style={{ width: 38, height: 38, borderRadius: 19, background: active === i ? C.gold : C.navy, color: active === i ? C.navyDeep : "#fff", fontFamily: SANS, fontWeight: 700, fontSize: 21, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>{i + 1}</span>
            <span style={{ fontFamily: SANS, fontWeight: active === i ? 700 : 500, fontSize: 27, lineHeight: 1.25, color: C.ink }}>{t}</span>
          </div>
        );
      })}
    </div>
  );
};
