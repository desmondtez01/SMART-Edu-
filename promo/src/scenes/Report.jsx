import { useCurrentFrame, useVideoConfig } from "remotion";
import { Scene, getScene } from "../components/Scene";
import { Headline } from "../components/Headline";
import { ScreenFrame } from "../components/ScreenFrame";
import { Steps } from "../components/Steps";

export const Report = () => {
  useCurrentFrame(); useVideoConfig();
  const sc = getScene("report");
  return (
    <Scene id="report">
      <Headline eyebrow={sc.eyebrow} text={sc.headline} sub={sc.sub} size={58} />
      <Steps items={["Branded header with School ID", "Term grades, overall grade, remarks", "Attendance + grading key", "A4 or Letter → Print / Save as PDF"]} top={600} />
      <ScreenFrame src="shots/16-report-card.png" crop={{ x: 330, y: 20, w: 790, h: 880 }} left={1060} top={80} width={690} delay={4}
        marks={[{ x: 944, y: 25, w: 166, h: 34, at: 50, label: "Save as PDF", side: "left" }, { x: 356, y: 410, w: 175, h: 66, at: 76, label: "Term average", side: "right" }]} />
    </Scene>
  );
};
