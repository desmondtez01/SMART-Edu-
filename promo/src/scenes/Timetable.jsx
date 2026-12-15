import { useCurrentFrame } from "remotion";
import { Scene, getScene } from "../components/Scene";
import { Headline } from "../components/Headline";
import { ScreenFrame } from "../components/ScreenFrame";
import { Steps } from "../components/Steps";
import { interpolate } from "remotion";
import { clamp } from "../components/anim";

export const Timetable = () => {
  const frame = useCurrentFrame();
  const sc = getScene("timetable");
  const second = interpolate(frame, [104, 118], [0, 1], clamp);
  return (
    <Scene id="timetable">
      <Headline eyebrow={sc.eyebrow} text={sc.headline} sub={sc.sub} size={58} />
      <Steps items={["Guided 3-step generator", "No class, teacher, room or time-off clashes", "Drag to move or swap — conflicts flag live", "Print or export CSV"]} top={560} active={frame < 104 ? 0 : 2} />
      <div style={{ opacity: 1 - second }}>
        <ScreenFrame src="shots/10b-generator-result.png" crop={{ x: 380, y: 30, w: 680, h: 300 }} left={760} top={260} width={1060} delay={4}
          marks={[{ x: 436, y: 180, w: 548, h: 32, at: 36, label: "375 lessons · 15 classes · no clashes", side: "outside" }]} />
      </div>
      <div style={{ opacity: second }}>
        <ScreenFrame src="shots/08-timetable.png" crop={{ x: 0, y: 150, w: 1440, h: 700 }} left={700} top={190} width={1130}
          marks={[{ x: 41, y: 312, w: 90, h: 20, at: 124, label: "No conflicts", side: "right" }, { x: 1034, y: 263, w: 365, h: 36, at: 160, label: "Print · CSV", side: "left" }]} />
      </div>
    </Scene>
  );
};
