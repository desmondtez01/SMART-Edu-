import { C, SERIF } from "../theme";

export const Wordmark = ({ size = 48, light = false, style }) => (
  <span style={{ fontFamily: SERIF, fontWeight: 600, fontSize: size, letterSpacing: -0.5, lineHeight: 1, ...style }}>
    <span style={{ color: C.gold }}>SKY</span>
    <span style={{ color: light ? "#fff" : C.navy }}>school</span>
  </span>
);
