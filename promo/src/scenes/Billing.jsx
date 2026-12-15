import { interpolate, useCurrentFrame } from "remotion";
import { Scene, getScene } from "../components/Scene";
import { Headline } from "../components/Headline";
import { ScreenFrame } from "../components/ScreenFrame";
import { Steps } from "../components/Steps";
import { clamp } from "../components/anim";

/* Four beats, 90 frames each: search → fee plan → discount → locked e-Invoice settings. */
const BEATS = [
  { src: "shots/12-billing-results.png", crop: { x: 0, y: 130, w: 1440, h: 520 }, marks: [{ x: 41, y: 426, w: 500, h: 38, label: "Search first — find any bill instantly", side: "below" }] },
  { src: "shots/13-fee-plans.png", crop: { x: 0, y: 290, w: 1440, h: 380 }, marks: [{ x: 41, y: 516, w: 1358, h: 106, label: "Recurring fee plan → invoices issue automatically", side: "above" }] },
  { src: "shots/12b-bill-discount.png", crop: { x: 440, y: 40, w: 560, h: 600 }, marks: [{ x: 484, y: 274, w: 472, h: 108, label: "Discount + reason", side: "right" }, { x: 484, y: 456, w: 472, h: 86, label: "RM 405.00 payable", side: "right" }] },
  { src: "shots/14-einvoice-locked.png", crop: { x: 380, y: 30, w: 680, h: 560 }, marks: [{ x: 394, y: 106, w: 652, h: 36, label: "Locked · changes need Manager approval", side: "below" }] },
];

export const Billing = () => {
  const frame = useCurrentFrame();
  const sc = getScene("billing");
  const idx = Math.min(3, Math.floor(frame / 90));
  const local = frame - idx * 90;
  const op = interpolate(local, [0, 10, 80, 90], [0, 1, 1, idx === 3 ? 1 : 0], clamp);
  const b = BEATS[idx];
  const wide = b.crop.w > 1000;
  const W = wide ? 1100 : 600;
  const H = (b.crop.h / b.crop.w) * W;
  return (
    <Scene id="billing">
      <Headline eyebrow={sc.eyebrow} text={sc.headline} size={56} />
      <Steps items={["Search-first bill list", "Auto recurring fee plans", "Discounts with recorded reasons", "Locked e-Invoice settings"]} top={470} active={idx} start={10} />
      <div key={idx} style={{ opacity: op }}>
        <ScreenFrame src={b.src} crop={b.crop} left={wide ? 730 : 1000} top={wide ? 280 : Math.max(120, 540 - H / 2 - 40)} width={W} delay={0}
          marks={b.marks.map((m, i) => ({ ...m, at: 22 + i * 14 }))} />
      </div>
    </Scene>
  );
};
