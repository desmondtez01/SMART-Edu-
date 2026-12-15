import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Scene, getScene } from "../components/Scene";
import { Headline } from "../components/Headline";
import { ScreenFrame } from "../components/ScreenFrame";
import { Steps } from "../components/Steps";
import { clamp, pop } from "../components/anim";
import { C, SANS } from "../theme";

const ROLES = [["Manager", C.rust], ["Administrators", C.navy], ["Teachers", C.sage], ["Parents", C.gold]];

export const Onboard = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sc = getScene("onboard");
  const second = interpolate(frame, [112, 126], [0, 1], clamp);
  const active = frame < 112 ? 0 : frame < 175 ? 1 : 2;
  return (
    <Scene id="onboard">
      <Headline eyebrow={sc.eyebrow} text={sc.headline} sub={sc.sub} size={58} />
      <Steps items={["Register your school or center", "Get a School ID + one Manager account", "Invite staff, add parents & students"]} top={600} active={active} />
      <div style={{ opacity: 1 - second }}>
        <ScreenFrame src="shots/04-registered.png" crop={{ x: 360, y: 170, w: 720, h: 350 }} left={800} top={250} width={960} delay={4}
          marks={[{ x: 610, y: 300, w: 230, h: 46, at: 40, label: "Your School ID", side: "right" }]} />
      </div>
      <div style={{ opacity: second }}>
        <ScreenFrame src="shots/06-manager-admins.png" crop={{ x: 0, y: 60, w: 1440, h: 300 }} left={730} top={250} width={1100} opacity={1}
          marks={[{ x: 1238, y: 207, w: 161, h: 34, at: 140, label: "Invite administrators", side: "aboveRight" }, { x: 45, y: 255, w: 1180, h: 20, at: 168, label: "Each new account sets its own password at first sign-in", side: "outside" }]} />
      </div>
      <div style={{ position: "absolute", left: 800, top: 690, display: "flex", gap: 14, opacity: pop(frame, fps, 150) }}>
        {ROLES.map(([r, c], i) => (
          <span key={r} style={{ fontFamily: SANS, fontWeight: 700, fontSize: 24, color: "#fff", background: c, padding: "10px 22px", borderRadius: 999, opacity: pop(frame, fps, 150 + i * 6), boxShadow: "0 8px 20px rgba(20,40,58,.2)" }}>{r}</span>
        ))}
      </div>
      <div style={{ position: "absolute", left: 800, top: 760, fontFamily: SANS, fontSize: 25, color: C.soft, opacity: pop(frame, fps, 175), width: 960 }}>
        The Manager decides which pages each administrator can open — e.g. front desk without Billing or Payroll.
      </div>
    </Scene>
  );
};
