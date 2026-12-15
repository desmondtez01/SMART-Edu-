import { interpolate, spring } from "remotion";

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" };
/* 0→1 spring that starts at `delay` frames. */
export const pop = (frame, fps, delay = 0, damping = 200) => spring({ frame: frame - delay, fps, config: { damping } });
/* Fade in at the start and out at the end of a scene. */
export const sceneFade = (frame, dur, edge = 10) => interpolate(frame, [0, edge, dur - edge, dur], [0, 1, 1, 0], clamp);
