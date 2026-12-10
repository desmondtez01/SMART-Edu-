import { useEffect, useRef, useState } from "react";
import { Eraser, Save } from "lucide-react";

const W = 360, H = 120;

/* Draw with mouse/touch/pen, or type a name. Calls onSave(pngDataUrl, method). */
export function SignaturePad({ onSave, busy }) {
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const [mode, setMode] = useState("draw");
  const [typed, setTyped] = useState("");
  const [hasInk, setHasInk] = useState(false);

  const clear = () => {
    const c = canvasRef.current; const g = c.getContext("2d");
    g.clearRect(0, 0, W, H); setHasInk(false);
  };
  useEffect(() => {
    const c = canvasRef.current; const g = c.getContext("2d");
    g.lineWidth = 2.2; g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#1c2430";
  }, []);
  useEffect(() => {
    if (mode !== "type") return;
    const c = canvasRef.current; const g = c.getContext("2d");
    g.clearRect(0, 0, W, H);
    g.fillStyle = "#1c2430"; g.font = "italic 44px 'Brush Script MT', 'Segoe Script', cursive"; g.textBaseline = "middle";
    g.fillText(typed.slice(0, 24), 14, H / 2, W - 28);
    setHasInk(typed.trim().length > 0);
  }, [mode, typed]);

  const pos = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  const down = (e) => { if (mode !== "draw") return; drawing.current = true; canvasRef.current.setPointerCapture?.(e.pointerId); const { x, y } = pos(e); const g = canvasRef.current.getContext("2d"); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.1, y + 0.1); g.stroke(); setHasInk(true); };
  const move = (e) => { if (!drawing.current) return; const { x, y } = pos(e); const g = canvasRef.current.getContext("2d"); g.lineTo(x, y); g.stroke(); };
  const up = () => { drawing.current = false; };

  return (
    <div>
      <div className="sm-inline-controls" style={{ marginBottom: 8 }}>
        <button type="button" className={mode === "draw" ? "sm-btn" : "sm-btn-ghost"} onClick={() => { setMode("draw"); clear(); }}>Draw</button>
        <button type="button" className={mode === "type" ? "sm-btn" : "sm-btn-ghost"} onClick={() => { setMode("type"); clear(); }}>Type</button>
      </div>
      {mode === "type" && <input aria-label="Type your signature" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Type your full name" style={{ marginBottom: 8, width: "100%" }} />}
      <canvas
        ref={canvasRef} width={W} height={H} aria-label="Signature area"
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up}
        style={{ width: "100%", maxWidth: W, height: "auto", aspectRatio: `${W}/${H}`, border: "1px dashed var(--line)", borderRadius: 8, background: "#fff", touchAction: "none" }}
      />
      <div className="sm-modal-actions" style={{ justifyContent: "flex-start" }}>
        <button type="button" className="sm-btn-ghost" onClick={() => { clear(); setTyped(""); }}><Eraser size={14} /> Clear</button>
        <button type="button" className="sm-btn" disabled={!hasInk || busy} onClick={() => onSave(canvasRef.current.toDataURL("image/png"), mode)}><Save size={14} /> Save signature</button>
      </div>
    </div>
  );
}
