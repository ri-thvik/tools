import { useEffect, useRef, useState } from "react";
import {
  loadImage,
  drawCover,
  wrap,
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

const TEMPLATES = {
  Classic: ["#3b404c", "#14161b"],
  Sunset: ["#ff8a3d", "#7e2a4d"],
  Neon: ["#0d2b45", "#16c7ad"],
  Paper: ["#f1e7d3", "#c7b28b"],
  Ocean: ["#0b3d5c", "#1b8fa3"],
  Candy: ["#ff7ab6", "#6c5cff"],
};

export default function MemeGenerator() {
  const [image, setImage] = useState(null);
  const [template, setTemplate] = useState("Classic");
  const [top, setTop] = useState("TOP TEXT");
  const [bottom, setBottom] = useState("BOTTOM TEXT");
  const [font, setFont] = useState("Impact");
  const [size, setSize] = useState(8);
  const [uppercase, setUppercase] = useState(true);
  const [color, setColor] = useState("#ffffff");
  const [outline, setOutline] = useState("#000000");
  const [outlineWidth, setOutlineWidth] = useState(0.7);
  const [topY, setTopY] = useState(9);
  const [bottomY, setBottomY] = useState(91);
  const [align, setAlign] = useState("center");
  const [format, setFormat] = useState("png");
  const [error, setError] = useState("");
  const ref = useRef();

  const w = image?.width || 1000,
    h = image?.height || 1000;

  function paint(g, width, height, showGuides) {
    g.clearRect(0, 0, width, height);
    if (image) drawCover(g, image, 0, 0, width, height);
    else {
      const [a, b] = TEMPLATES[template];
      const grad = g.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, a);
      grad.addColorStop(1, b);
      g.fillStyle = grad;
      g.fillRect(0, 0, width, height);
    }
    const px = (size / 100) * width;
    const stroke = (outlineWidth / 100) * width;
    g.font = `800 ${px}px ${font}, Impact, sans-serif`;
    g.textAlign = align;
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.miterLimit = 2;
    const x =
      align === "left" ? width * 0.04 : align === "right" ? width * 0.96 : width / 2;
    const draw = (text, centerY) => {
      if (!text.trim()) return;
      const lines = wrap(g, uppercase ? text.toUpperCase() : text, width * 0.92);
      const lh = px * 1.06;
      lines.forEach((lineText, i) => {
        const y = centerY + (i - (lines.length - 1) / 2) * lh;
        if (stroke > 0) {
          g.lineWidth = stroke;
          g.strokeStyle = outline;
          g.strokeText(lineText, x, y);
        }
        g.fillStyle = color;
        g.fillText(lineText, x, y);
      });
    };
    draw(top, (topY / 100) * height);
    draw(bottom, (bottomY / 100) * height);
    if (showGuides) {
      g.save();
      g.setLineDash([5, 6]);
      g.strokeStyle = "rgba(255,120,47,.75)";
      g.lineWidth = 1.5;
      g.strokeRect(width * 0.04, height * 0.03, width * 0.92, height * 0.94);
      g.restore();
    }
  }

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = w;
    c.height = h;
    paint(c.getContext("2d"), w, h, true);
  });

  async function exportImage() {
    try {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      paint(c.getContext("2d"), w, h, false);
      await downloadCanvas(c, "meme", format);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="panel work creative">
      <Toolbar>
        <Upload
          small
          label={image ? "Replace image" : "Upload image"}
          onFiles={async (f) => {
            try {
              setImage(await loadImage(f[0]));
              setError("");
            } catch (e) {
              setError(e.message);
            }
          }}
        />
        {image && <button onClick={() => setImage(null)}>Use template instead</button>}
      </Toolbar>
      <Err>{error}</Err>
      <div className="c-editor">
        <section className="c-stage">
          <canvas ref={ref} className="c-canvas" />
          <small>
            Classic meme typography: white fill, heavy outline, wrapped to the
            safe area. The dashed guide is not exported.
          </small>
        </section>
        <aside className="c-inspector">
          <div className="c-block">
            <strong>Captions</strong>
            <Field label="Top caption">
              <textarea rows={2} value={top} onChange={(e) => setTop(e.target.value)} />
            </Field>
            <Field label="Bottom caption">
              <textarea rows={2} value={bottom} onChange={(e) => setBottom(e.target.value)} />
            </Field>
            <div className="row">
              <button
                onClick={() => {
                  const t = top;
                  setTop(bottom);
                  setBottom(t);
                }}
              >
                Swap captions
              </button>
              <button onClick={() => setUppercase(!uppercase)}>
                {uppercase ? "Use normal case" : "Use UPPERCASE"}
              </button>
            </div>
          </div>
          <div className="c-block">
            <strong>Type</strong>
            <Select
              label="Font"
              value={font}
              options={["Impact", "Arial", "Georgia", "Verdana", "Times New Roman"]}
              onChange={setFont}
            />
            <Slider label="Text size %" value={size} min={3} max={18} onChange={setSize} />
            <Select
              label="Alignment"
              value={align}
              options={["left", "center", "right"]}
              onChange={setAlign}
            />
            <Color label="Text color" value={color} onChange={setColor} />
            <Color label="Outline color" value={outline} onChange={setOutline} />
            <Slider
              label="Outline width %"
              value={outlineWidth}
              min={0}
              max={2}
              step={0.1}
              onChange={setOutlineWidth}
            />
            <Slider label="Top position" value={topY} min={0} max={60} onChange={setTopY} />
            <Slider
              label="Bottom position"
              value={bottomY}
              min={40}
              max={100}
              onChange={setBottomY}
            />
          </div>
          <div className="c-block">
            <strong>Background</strong>
            <Select
              label="Template"
              value={template}
              options={Object.keys(TEMPLATES)}
              onChange={(v) => {
                setTemplate(v);
                setImage(null);
              }}
            />
            {!image && <small>Built-in gradient templates. Upload an image to use your own.</small>}
          </div>
          <ExportBar name="meme" format={format} setFormat={setFormat} onExport={exportImage} />
        </aside>
      </div>
    </div>
  );
}
