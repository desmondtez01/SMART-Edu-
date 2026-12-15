import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Scene, getScene } from "../components/Scene";
import { Headline } from "../components/Headline";
import { ScreenFrame } from "../components/ScreenFrame";
import { clamp, pop } from "../components/anim";
import { C, SANS, SERIF } from "../theme";
import { Lock } from "../components/Lock";

const ID = "SKY-KL-001";
/* Three sample centers. Their IDs are the seeded demo schools in the app. */
const TENANTS = [
  { id: "SKY-KL-001", name: "Bright Horizon Academy", kind: "School", plan: "Advanced" },
  { id: "SKY-SG-002", name: "Orchard Tuition Centre", kind: "Tuition center", plan: "Pro" },
  { id: "SKY-PG-003", name: "Little Sparks Enrichment Hub", kind: "Enrichment center", plan: "Basic" },
];

export const PrivateId = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sc = getScene("private");
  const typed = ID.slice(0, Math.max(0, Math.floor((frame - 34) / 3)));
  const login = interpolate(frame, [0, 12, 160, 176], [0, 1, 1, 0], clamp);
  const denied = interpolate(frame, [92, 104], [0, 1], clamp);
  const diagram = pop(frame, fps, 170);
  const FW = 680, FL = 930, FT = 150; // login crop: card area
  const crop = { x: 440, y: 20, w: 560, h: 540 };
  const k = FW / crop.w;
  return (
    <Scene id="private">
      <Headline eyebrow={sc.eyebrow} text={sc.headline} sub={sc.sub} />
      <div style={{ opacity: login }}>
        <ScreenFrame src="shots/01-login-empty.png" crop={crop} left={FL} top={FT} width={FW} delay={4} drift={0} opacity={1 - denied}
          marks={[{ x: 573, y: 222, w: 294, h: 38, at: 24, label: "Never listed publicly", side: "right" }]} />
        <ScreenFrame src="shots/02-login-denied.png" crop={crop} left={FL} top={FT} width={FW} opacity={denied} drift={0}
          marks={[{ x: 573, y: 420, w: 294, h: 48, at: 106, label: "Same message every time", side: "right" }]} />
        {/* typewriter in the School ID field */}
        <div style={{ position: "absolute", left: FL + (608 - crop.x) * k, top: FT + 34 + (232 - crop.y) * k, opacity: 1 - denied, fontFamily: "'IBM Plex Mono', Menlo, monospace", fontSize: 21, color: C.ink, background: "#ecebe2", padding: "2px 6px 2px 2px" }}>
          {typed}<span style={{ opacity: Math.floor(frame / 8) % 2 }}>|</span>
        </div>
      </div>
      <div style={{ position: "absolute", left: 720, top: 150, width: 1100, opacity: diagram }}>
        <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 22, letterSpacing: 3, textTransform: "uppercase", color: C.gold, marginBottom: 22 }}>Sample centers · one workspace per School ID</div>
        <div style={{ display: "flex", gap: 28 }}>
          {TENANTS.map((t, i) => {
            const p = pop(frame, fps, 176 + i * 8);
            return (
              <div key={t.id} style={{ flex: 1, background: "#fff", borderRadius: 20, padding: "28px 24px 26px", boxShadow: "0 18px 40px rgba(20,40,58,.18)", border: `2px solid ${C.line}`, opacity: p, transform: `translateY(${interpolate(p, [0, 1], [30, 0], clamp)}px)`, position: "relative" }}>
                <Lock size={34} color={C.sage} />
                <div style={{ fontFamily: "'IBM Plex Mono', Menlo, monospace", fontWeight: 700, fontSize: 30, color: C.navy, marginTop: 14 }}>{t.id}</div>
                <div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: 31, color: C.ink, margin: "10px 0 6px", lineHeight: 1.15 }}>{t.name}</div>
                <div style={{ fontFamily: SANS, fontSize: 24, color: C.soft }}>{t.kind} · {t.plan}</div>
                <div style={{ marginTop: 18, display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {["Students", "Fees", "Grades"].map((x) => <span key={x} style={{ fontFamily: SANS, fontSize: 20, fontWeight: 600, color: C.sage, background: "#e6eee6", padding: "4px 12px", borderRadius: 999 }}>{x}</span>)}
                </div>
              </div>
            );
          })}
        </div>
        <div style={{ fontFamily: SANS, fontSize: 30, color: C.navy, marginTop: 34, textAlign: "center", fontWeight: 500, opacity: pop(frame, fps, 214) }}>
          Every record is stamped with its <b>School ID</b> — each account belongs to one center.
        </div>
      </div>
    </Scene>
  );
};
