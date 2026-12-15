import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Backdrop } from "./Backdrop";
import { Subtitles } from "./Subtitles";
import { sceneFade } from "./anim";
import { SCENES } from "../script";

export const getScene = (id) => SCENES.find((s) => s.id === id);

/* Background + fade in/out + subtitle bar for one scene. */
export const Scene = ({ id, dark = false, children }) => {
  const frame = useCurrentFrame();
  const sc = getScene(id);
  return (
    <AbsoluteFill style={{ opacity: sceneFade(frame, sc.dur) }}>
      <Backdrop dark={dark} />
      {children}
      <Subtitles lines={sc.vo} light={dark} />
    </AbsoluteFill>
  );
};
