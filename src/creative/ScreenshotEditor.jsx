import { useEffect, useRef, useState } from "react";
import {
  clamp,
  loadImage,
  path,
  Upload,
  Toolbar,
  ExportBar,
  Slider,
  Color,
  Select,
  Field,
  Err,
  downloadCanvas,
} from "./kit";

const BACKGROUNDS = [
  ["#101113", "#2c2d31"],
  ["#ff782f", "#7e2a4d"],
  ["#0f2027", "#2c5364"],
  ["#734b6d", "#42275a"],
  ["#e8e8e8", "#b7b7b7"],
  ["#f5e6d3", "#d4a373"],
];
const TOOLS = ["Text", "Arrow", "Box", "Highlight", "Redact"];
let annSeq = 0;

export default function ScreenshotEditor() {
  const [shot, setShot] = useState(null);
  const [frame, setFrame] = useState("Browser");
  const [bgMode, setBgMode] = useState("Gradient");
  const [color1, setColor1] = useState(BACKGROUNDS[0][0]);
  const [color2, setColor2] = useState(BACKGROUNDS[0][1]);
  const [angle, setAngle] = useState(135);
  const [padding, setPadding] = useState(80);
  const [radius, setRadius] = useState(14);
  const [shadow, setShadow] = useState(60);
  const [zoom, setZoom] = useState(100);
  const [posX, setPosX] = useState(50);
  const [posY, setPosY] = useState(50);
  const [barColor, setBarColor] = useState("#1e1f24");
  const [address, setAddress] = useState("toolbox.example");
  const [crop, setCrop] = useState({ l: 0, t: 0, r: 0, b: 0 });
  const [tool, setTool] = useState("Text");
  const [color, setColor] = useState("#ff3b30");
  const [annotations, setAnnotations] = useState([]);
  const [selectedAnn, setSelectedAnn] = useState(null);
  const [format, setFormat] = useState("png");
  const [error, setError] = useState("");
  const ref = useRef(),
    drawing = useRef(null);

  async function acceptFile(file) {
    if (!file) return;
    try {
      setShot(await loadImage(file));
      setCrop({ l: 0, t: 0, r: 0, b: 0 });
      setAnnotations([]);
      setSelectedAnn(null);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    function onPaste(e) {
      const item = [...(e.clipboardData?.items || [])].find((i) =>
        i.type.startsWith("image/"),
      );
      const file = item?.getAsFile();
      if (file) {
        e.preventDefault();
        acceptFile(file);
      }
    }
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  const cropW = shot ? shot.width * (1 - (crop.l + crop.r) / 100) : 900;
  const cropH = shot ? shot.height * (1 - (crop.t + crop.b) / 100) : 520;
  const baseScale = shot ? Math.min(1, 1400 / cropW, 1600 / cropH) : 1;
  const scale = baseScale * (zoom / 100);
  const sw = cropW * scale,
    sh = cropH * scale;
  const bezel =
    frame === "Phone" ? 18 : frame === "Tablet" ? 22 : frame === "Laptop" ? 14 : 0;
  const topBar =
    frame === "Browser" ? 52 : frame === "Phone" ? 34 : frame === "Tablet" ? 18 : frame === "Laptop" ? 26 : 0;
  const bottom =
    frame === "Laptop" ? 44 : frame === "Phone" ? 26 : frame === "Tablet" ? 26 : 0;
  const W = Math.round(sw + padding * 2 + bezel * 2 + (frame === "Laptop" ? 60 : 0));
  const H = Math.round(sh + padding * 2 + bezel * 2 + topBar + bottom);

  function layout(width, height) {
    const outerX = padding,
      outerY = padding,
      outerW = width - padding * 2,
      outerH = height - padding * 2;
    return {
      outerX,
      outerY,
      outerW,
      outerH,
      screenX: outerX + bezel,
      screenY: outerY + bezel + topBar,
      screenW: outerW - bezel * 2,
      screenH: outerH - bezel * 2 - topBar - bottom,
    };
  }

  function drawAnnotation(g, a, L) {
    const ax = L.screenX + a.x * L.screenW,
      ay = L.screenY + a.y * L.screenH,
      aw = a.w * L.screenW,
      ah = a.h * L.screenH;
    g.save();
    if (a.type === "Box") {
      g.strokeStyle = a.color;
      g.lineWidth = Math.max(2, L.screenW / 260);
      g.strokeRect(ax, ay, aw, ah);
    } else if (a.type === "Highlight") {
      g.globalAlpha = 0.35;
      g.fillStyle = a.color;
      g.fillRect(ax, ay, aw, ah);
    } else if (a.type === "Redact") {
      g.fillStyle = a.color;
      g.fillRect(ax, ay, aw, ah);
    } else if (a.type === "Arrow") {
      const x2 = ax + aw,
        y2 = ay + ah;
      g.strokeStyle = a.color;
      g.fillStyle = a.color;
      g.lineWidth = Math.max(2, L.screenW / 300);
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(x2, y2);
      g.stroke();
      const ang = Math.atan2(y2 - ay, x2 - ax),
        head = Math.max(10, L.screenW / 45);
      g.beginPath();
      g.moveTo(x2, y2);
      g.lineTo(x2 - head * Math.cos(ang - 0.45), y2 - head * Math.sin(ang - 0.45));
      g.lineTo(x2 - head * Math.cos(ang + 0.45), y2 - head * Math.sin(ang + 0.45));
      g.closePath();
      g.fill();
    } else if (a.type === "Text") {
      const size = Math.max(10, (a.size / 100) * L.screenW);
      g.font = `600 ${size}px Inter, Arial, sans-serif`;
      const text = a.text || "Note";
      const tw = g.measureText(text).width,
        pad = size * 0.45,
        bh = size * 1.5;
      path(g, ax, ay, tw + pad * 2, bh, size * 0.28);
      g.fillStyle = "rgba(0,0,0,.72)";
      g.fill();
      g.fillStyle = a.color;
      g.textBaseline = "middle";
      g.fillText(text, ax + pad, ay + bh / 2);
    }
    g.restore();
  }

  function paint(g, width, height, selection = true) {
    g.clearRect(0, 0, width, height);
    if (bgMode === "Solid") {
      g.fillStyle = color1;
      g.fillRect(0, 0, width, height);
    } else {
      const rad = (angle * Math.PI) / 180,
        x = Math.cos(rad),
        y = Math.sin(rad);
      const grad = g.createLinearGradient(
        width / 2 - (x * width) / 2,
        height / 2 - (y * height) / 2,
        width / 2 + (x * width) / 2,
        height / 2 + (y * height) / 2,
      );
      grad.addColorStop(0, color1);
      grad.addColorStop(1, color2);
      g.fillStyle = grad;
      g.fillRect(0, 0, width, height);
    }
    const L = layout(width, height);

    g.save();
    g.shadowColor = `rgba(0,0,0,${(shadow / 100) * 0.55})`;
    g.shadowBlur = (shadow / 100) * 70;
    g.shadowOffsetY = (shadow / 100) * 24;
    path(g, L.outerX, L.outerY, L.outerW, L.outerH, radius + 6);
    g.fillStyle = frame === "None" ? "transparent" : barColor;
    g.fill();
    g.restore();

    if (frame === "Browser") {
      g.fillStyle = barColor;
      path(g, L.outerX, L.outerY, L.outerW, L.outerH, radius + 6);
      g.fill();
      const dotY = L.outerY + 26;
      ["#ff5f57", "#febc2e", "#28c840"].forEach((c, i) => {
        g.beginPath();
        g.arc(L.outerX + 26 + i * 22, dotY, 6, 0, 7);
        g.fillStyle = c;
        g.fill();
      });
      path(g, L.outerX + 100, L.outerY + 13, Math.max(80, L.outerW - 140), 26, 8);
      g.fillStyle = "rgba(255,255,255,.09)";
      g.fill();
      g.fillStyle = "rgba(255,255,255,.6)";
      g.font = "500 13px Inter, Arial, sans-serif";
      g.textAlign = "left";
      g.textBaseline = "middle";
      g.fillText(address, L.outerX + 114, dotY);
    }

    if (frame === "Phone" || frame === "Tablet") {
      path(g, L.screenX - 4, L.screenY - 4, L.screenW + 8, L.screenH + 8, radius + 10);
      g.fillStyle = "#0b0b0d";
      g.fill();
      path(g, L.screenX, L.screenY, L.screenW, L.screenH, radius + 4);
      g.fillStyle = "#000";
      g.fill();
    }

    g.save();
    path(g, L.screenX, L.screenY, L.screenW, L.screenH, radius);
    g.clip();
    if (shot) {
      const sx = (shot.width * crop.l) / 100,
        sy = (shot.height * crop.t) / 100;
      const dx = ((posX - 50) / 100) * sw * 0.5,
        dy = ((posY - 50) / 100) * sh * 0.5;
      g.drawImage(shot, sx, sy, cropW, cropH, L.screenX + dx, L.screenY + dy, sw, sh);
    } else {
      g.fillStyle = "#24262c";
      g.fillRect(L.screenX, L.screenY, L.screenW, L.screenH);
      g.fillStyle = "rgba(255,255,255,.5)";
      g.font = "600 20px Inter, Arial, sans-serif";
      g.textAlign = "center";
      g.fillText(
        "Upload, paste or drop a screenshot",
        L.screenX + L.screenW / 2,
        L.screenY + L.screenH / 2,
      );
    }
    for (const a of annotations) drawAnnotation(g, a, L);
    if (selection && selectedAnn) {
      const a = annotations.find((x) => x.id === selectedAnn);
      if (a) {
        g.save();
        g.setLineDash([6, 5]);
        g.strokeStyle = "#ff782f";
        g.lineWidth = 2;
        g.strokeRect(
          L.screenX + a.x * L.screenW - 3,
          L.screenY + a.y * L.screenH - 3,
          Math.max(12, a.w * L.screenW) + 6,
          Math.max(12, a.h * L.screenH) + 6,
        );
        g.restore();
      }
    }
    g.restore();

    if (frame === "Phone") {
      path(g, L.screenX + L.screenW / 2 - 42, L.screenY + 8, 84, 18, 9);
      g.fillStyle = "#000";
      g.fill();
    }
    if (frame === "Laptop") {
      g.beginPath();
      g.moveTo(L.outerX - 30, L.outerY + L.outerH);
      g.lineTo(L.outerX + L.outerW + 30, L.outerY + L.outerH);
      g.lineTo(L.outerX + L.outerW + 10, L.outerY + L.outerH + 16);
      g.lineTo(L.outerX - 10, L.outerY + L.outerH + 16);
      g.closePath();
      g.fillStyle = "#2a2c31";
      g.fill();
    }
  }

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = Math.max(1, W);
    c.height = Math.max(1, H);
    paint(c.getContext("2d"), c.width, c.height);
  });

  function point(e) {
    const r = ref.current.getBoundingClientRect();
    const px = ((e.clientX - r.left) * ref.current.width) / r.width;
    const py = ((e.clientY - r.top) * ref.current.height) / r.height;
    const L = layout(ref.current.width, ref.current.height);
    return {
      x: clamp((px - L.screenX) / L.screenW, 0, 1),
      y: clamp((py - L.screenY) / L.screenH, 0, 1),
    };
  }

  function down(e) {
    if (!shot) return;
    const p = point(e);
    if (tool === "Text") {
      const a = {
        id: ++annSeq,
        type: "Text",
        x: p.x,
        y: p.y,
        w: 0,
        h: 0,
        color,
        text: "Note",
        size: 4,
      };
      setAnnotations((old) => [...old, a]);
      setSelectedAnn(a.id);
      return;
    }
    drawing.current = { id: ++annSeq, start: p, type: tool, color };
    setSelectedAnn(drawing.current.id);
    setAnnotations((old) => [
      ...old,
      {
        id: drawing.current.id,
        type: tool,
        x: p.x,
        y: p.y,
        w: 0,
        h: 0,
        color,
        text: "",
        size: 4,
      },
    ]);
    ref.current.setPointerCapture(e.pointerId);
  }

  function move(e) {
    if (!drawing.current) return;
    const p = point(e),
      d = drawing.current;
    setAnnotations((old) =>
      old.map((a) =>
        a.id === d.id
          ? {
              ...a,
              x: Math.min(p.x, d.start.x),
              y: Math.min(p.y, d.start.y),
              w: Math.abs(p.x - d.start.x),
              h: Math.abs(p.y - d.start.y),
            }
          : a,
      ),
    );
  }

  function up() {
    if (!drawing.current) return;
    const id = drawing.current.id;
    drawing.current = null;
    setAnnotations((old) =>
      old.filter((a) => a.id !== id || a.w > 0.004 || a.h > 0.004),
    );
  }

  const selected = annotations.find((a) => a.id === selectedAnn);
  const updateSelected = (patch) =>
    setAnnotations((old) =>
      old.map((a) => (a.id === selectedAnn ? { ...a, ...patch } : a)),
    );

  async function exportImage() {
    try {
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      paint(c.getContext("2d"), W, H, false);
      await downloadCanvas(c, "screenshot-mockup", format);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="panel work creative">
      <Toolbar>
        <Upload small label={shot ? "Replace screenshot" : "Upload screenshot"} onFiles={(f) => acceptFile(f[0])} />
        <span className="c-size">
          {W} × {H}
        </span>
      </Toolbar>
      <Err>{error}</Err>
      <div className="c-editor">
        <section
          className="c-stage"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            acceptFile(e.dataTransfer.files[0]);
          }}
        >
          <canvas
            ref={ref}
            className="c-canvas"
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
          />
          <small>
            Paste a screenshot (Ctrl/⌘+V), drop an image, or upload one. Pick an
            annotation tool and drag on the screenshot. Browser, phone, tablet
            and laptop mockups are rendered locally.
          </small>
        </section>
        <aside className="c-inspector">
          <div className="c-block">
            <strong>Frame</strong>
            <Select label="Mockup" value={frame} options={["Browser", "Phone", "Tablet", "Laptop", "None"]} onChange={setFrame} />
            {frame === "Browser" && (
              <>
                <Color label="Window bar" value={barColor} onChange={setBarColor} />
                <Field label="Address">
                  <input value={address} onChange={(e) => setAddress(e.target.value)} />
                </Field>
              </>
            )}
          </div>
          <div className="c-block">
            <strong>Crop</strong>
            {["l", "r", "t", "b"].map((k) => (
              <Slider
                key={k}
                label={{ l: "Left", r: "Right", t: "Top", b: "Bottom" }[k] + " %"}
                value={crop[k]}
                min={0}
                max={45}
                onChange={(v) => {
                  const next = { ...crop, [k]: v };
                  if (k === "l" || k === "r") {
                    if (next.l + next.r > 90) return;
                  } else if (next.t + next.b > 90) return;
                  setCrop(next);
                }}
              />
            ))}
            <button onClick={() => setCrop({ l: 0, t: 0, r: 0, b: 0 })}>Reset crop</button>
          </div>
          <div className="c-block">
            <strong>Annotate</strong>
            <div className="c-chips">
              {TOOLS.map((t) => (
                <button
                  key={t}
                  className={tool === t ? "primary" : ""}
                  onClick={() => {
                    setTool(t);
                    if (t === "Redact" && color === "#ff3b30") setColor("#111111");
                  }}
                >
                  {t}
                </button>
              ))}
            </div>
            <Color label="Annotation color" value={color} onChange={setColor} />
            {annotations.length > 0 && (
              <div className="c-layers">
                {annotations.map((a) => (
                  <button
                    key={a.id}
                    className={a.id === selectedAnn ? "primary" : ""}
                    onClick={() => setSelectedAnn(a.id)}
                  >
                    {a.type}
                    {a.text ? `: ${a.text.slice(0, 18)}` : ""}
                  </button>
                ))}
              </div>
            )}
            {selected && (
              <>
                {selected.type === "Text" && (
                  <>
                    <Field label="Text">
                      <input value={selected.text} onChange={(e) => updateSelected({ text: e.target.value })} />
                    </Field>
                    <Slider label="Text size" value={selected.size} min={2} max={12} onChange={(v) => updateSelected({ size: v })} />
                  </>
                )}
                <div className="row">
                  <button onClick={() => setAnnotations((old) => old.filter((a) => a.id !== selected.id))}>Delete selected</button>
                  <button onClick={() => setSelectedAnn(null)}>Deselect</button>
                </div>
              </>
            )}
            {annotations.length > 0 && (
              <button onClick={() => { setAnnotations([]); setSelectedAnn(null); }}>Clear annotations</button>
            )}
            <small>{annotations.length} annotation(s). They are clipped to the screenshot area.</small>
          </div>
          <div className="c-block">
            <strong>Background</strong>
            <Select label="Mode" value={bgMode} options={["Gradient", "Solid"]} onChange={setBgMode} />
            <Color label="Color" value={color1} onChange={setColor1} />
            {bgMode === "Gradient" && (
              <>
                <Color label="Second color" value={color2} onChange={setColor2} />
                <Slider label="Angle" value={angle} min={0} max={360} onChange={setAngle} />
              </>
            )}
            <div className="c-chips">
              {BACKGROUNDS.map(([a, b], i) => (
                <button key={i} className="c-swatch" style={{ background: `linear-gradient(135deg, ${a}, ${b})` }} title={`Background ${i + 1}`} onClick={() => { setColor1(a); setColor2(b); }} />
              ))}
            </div>
          </div>
          <div className="c-block">
            <strong>Layout</strong>
            <Slider label="Padding" value={padding} min={0} max={240} onChange={setPadding} />
            <Slider label="Corner radius" value={radius} min={0} max={60} onChange={setRadius} />
            <Slider label="Shadow" value={shadow} min={0} max={100} onChange={setShadow} />
            <Slider label="Screenshot zoom" value={zoom} min={50} max={220} onChange={setZoom} />
            <Slider label="Horizontal position" value={posX} min={0} max={100} onChange={setPosX} />
            <Slider label="Vertical position" value={posY} min={0} max={100} onChange={setPosY} />
          </div>
          <ExportBar name="screenshot-mockup" format={format} setFormat={setFormat} onExport={exportImage} />
        </aside>
      </div>
    </div>
  );
}
