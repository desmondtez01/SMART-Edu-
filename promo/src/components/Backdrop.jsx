import { AbsoluteFill } from "remotion";
import { C } from "../theme";

/* Paper-textured background echoing the app's ruled-paper look. */
export const Backdrop = ({ dark = false }) => (
  <AbsoluteFill
    style={{
      background: dark
        ? `radial-gradient(1200px 700px at 20% 10%, #2c5068 0%, ${C.navy} 45%, ${C.navyDeep} 100%)`
        : `linear-gradient(180deg, ${C.paper} 0%, #e8ebe4 100%)`,
    }}
  >
    {!dark && (
      <AbsoluteFill style={{ backgroundImage: "repeating-linear-gradient(0deg, rgba(31,59,77,0.045) 0 1px, transparent 1px 38px)" }} />
    )}
  </AbsoluteFill>
);
