import { AbsoluteFill, Audio, Composition, Sequence, staticFile } from "remotion";
import { FPS, HEIGHT, SCENES, TOTAL_FRAMES, VO_FILE, WIDTH } from "./script";
import { Hook } from "./scenes/Hook";
import { PrivateId } from "./scenes/PrivateId";
import { Onboard } from "./scenes/Onboard";
import { Timetable } from "./scenes/Timetable";
import { Billing } from "./scenes/Billing";
import { Report } from "./scenes/Report";
import { Cta } from "./scenes/Cta";

const COMPONENTS = { hook: Hook, private: PrivateId, onboard: Onboard, timetable: Timetable, billing: Billing, report: Report, cta: Cta };

export const SkySchoolPromo = () => (
  <AbsoluteFill style={{ background: "#14283a" }}>
    {SCENES.map((s) => {
      const Comp = COMPONENTS[s.id];
      return <Sequence key={s.id} from={s.start} durationInFrames={s.dur} name={s.id}><Comp /></Sequence>;
    })}
    {VO_FILE && <Audio src={staticFile(VO_FILE)} />}
  </AbsoluteFill>
);

export const Root = () => (
  <>
    <Composition id="SkySchoolPromo" component={SkySchoolPromo} durationInFrames={TOTAL_FRAMES} fps={FPS} width={WIDTH} height={HEIGHT} />
    {/* One composition per scene, handy for tuning a single scene in the Studio. */}
    {SCENES.map((s) => {
      const Comp = COMPONENTS[s.id];
      return <Composition key={s.id} id={`Scene-${s.id}`} component={Comp} durationInFrames={s.dur} fps={FPS} width={WIDTH} height={HEIGHT} />;
    })}
  </>
);
