import { useEffect, useRef, useState } from "react";
import {
  path,
  Toolbar,
  ExportBar,
  Slider,
  Color,
  Select,
  Field,
  Num,
  downloadCanvas,
} from "./kit";

const SHAPES = ["Circle", "Rounded square", "Square", "Triangle", "Diamond", "Star", "Hexagon", "Bolt", "Ring"];
const PALETTES = [
  ["#ff782f", "#ffffff", "#141519"],
  ["#7c5cff", "#ffffff", "#101113"],
  ["#16c7ad", "#0b1f1c", "#e8fff9"],
  ["#f2c94c", "#1b1b1b", "#fff9e8"],
  ["#ff5d8f", "#ffffff", "#2a0f19"],
  ["#2f80ed", "#ffffff", "#eef4ff"],
];

function icon(g, shape, cx, cy, r, color) {
  g.save();
  g.fillStyle = color;
  g.strokeStyle = color;
  g.lineWidth = r * 0.32;
  g.beginPath();
  if (shape === "Circle") g.arc(cx, cy, r, 0, Math.PI * 2), g.fill();
  else if (shape === "Ring") g.arc(cx, cy, r * 0.82, 0, Math.PI * 2), g.stroke();
  else if (shape === "Rounded square") path(g, cx - r, cy - r, r * 2, r * 2, r * 0.4), g.fill();
  else if (shape === "Square") g.rect(cx - r, cy - r, r * 2, r * 2), g.fill();
  else if (shape === "Triangle") {
    g.moveTo(cx, cy - r);
    g.lineTo(cx + r, cy + r * 0.85);
    g.lineTo(cx - r, cy + r * 0.85);
    g.closePath();
    g.fill();
  } else if (shape === "Diamond") {
    g.moveTo(cx, cy - r);
    g.lineTo(cx + r, cy);
    g.lineTo(cx, cy + r);
    g.lineTo(cx - r, cy);
    g.closePath();
    g.fill();
  } else if (shape === "Star") {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      g[i ? "lineTo" : "moveTo"](cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    g.closePath();
    g.fill();
  } else if (shape === "Hexagon") {
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 3;
      g[i ? "lineTo" : "moveTo"](cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
  } else if (shape === "Bolt") {
    g.moveTo(cx + r * 0.2, cy - r);
    g.lineTo(cx - r * 0.55, cy + r * 0.1);
    g.lineTo(cx - r * 0.05, cy + r * 0.1);
    g.lineTo(cx - r * 0.2, cy + r);
    g.lineTo(cx + r * 0.55, cy - r * 0.12);
    g.lineTo(cx + r * 0.05, cy - r * 0.12);
    g.closePath();
    g.fill();
  }
  g.restore();
}

export default function LogoMaker() {
  const [shape, setShape] = useState("Rounded square");
  const [layout, setLayout] = useState("Stacked");
  const [brand, setBrand] = useState("Brand");
  const [tagline, setTagline] = useState("design studio");
  const [font, setFont] = useState("Arial");
  const [iconColor, setIconColor] = useState("#ff782f");
  const [textColor, setTextColor] = useState("#ffffff");
  const [background, setBackground] = useState("#141519");
  const [transparent, setTransparent] = useState(false);
  const [size, setSize] = useState(800);
  const [brandSize, setBrandSize] = useState(96);
  const [iconScale, setIconScale] = useState(100);
  const [format, setFormat] = useState("png");
  const ref = useRef();

  function paint(g, w, h) {
    g.clearRect(0, 0, w, h);
    if (!transparent) {
      g.fillStyle = background;
      g.fillRect(0, 0, w, h);
    }
    const r = (h * 0.13 * iconScale) / 100;
    g.textAlign = "center";
    g.textBaseline = "middle";
    if (layout === "Icon only") {
      icon(g, shape, w / 2, h / 2, r * 1.6, iconColor);
      return;
    }
    if (layout === "Horizontal") {
      const cy = h / 2;
      icon(g, shape, w * 0.27, cy, r, iconColor);
      g.textAlign = "left";
      g.fillStyle = textColor;
      g.font = `800 ${brandSize}px ${font}, Arial, sans-serif`;
      g.fillText(brand, w * 0.27 + r * 1.5, cy - brandSize * 0.32);
      g.font = `500 ${Math.round(brandSize * 0.3)}px ${font}, Arial, sans-serif`;
      g.fillStyle = "rgba(255,255,255,.66)";
      g.fillText(tagline, w * 0.27 + r * 1.5, cy + brandSize * 0.55);
      return;
    }
    icon(g, shape, w / 2, h * 0.35, r, iconColor);
    g.textAlign = "center";
    g.fillStyle = textColor;
    g.font = `800 ${brandSize}px ${font}, Arial, sans-serif`;
    g.fillText(brand, w / 2, h * 0.63);
    g.font = `500 ${Math.round(brandSize * 0.3)}px ${font}, Arial, sans-serif`;
    g.fillStyle = "rgba(255,255,255,.66)";
    g.fillText(tagline, w / 2, h * 0.63 + brandSize * 0.85);
  }

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = size;
    c.height = size;
    paint(c.getContext("2d"), size, size);
  });

  async function exportImage() {
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    paint(c.getContext("2d"), size, size);
    await downloadCanvas(c, "logo", format);
  }

  return (
    <div className="panel work creative">
      <Toolbar>
        <span className="c-size">
          {size} × {size}
        </span>
      </Toolbar>
      <div className="c-editor">
        <section className="c-stage">
          <canvas ref={ref} className="c-canvas" style={{ maxWidth: 460 }} />
          <small>
            Simple mark builder. Transparent PNG is supported for use on any
            background.
          </small>
        </section>
        <aside className="c-inspector">
          <div className="c-block">
            <strong>Brand</strong>
            <Field label="Name">
              <input value={brand} onChange={(e) => setBrand(e.target.value)} />
            </Field>
            <Field label="Tagline">
              <input value={tagline} onChange={(e) => setTagline(e.target.value)} />
            </Field>
            <Select label="Font" value={font} options={["Arial", "Georgia", "Impact", "Times New Roman", "Verdana", "Trebuchet MS"]} onChange={setFont} />
            <Slider label="Name size" value={brandSize} min={40} max={180} onChange={setBrandSize} />
          </div>
          <div className="c-block">
            <strong>Mark</strong>
            <Select label="Shape" value={shape} options={SHAPES} onChange={setShape} />
            <Select label="Layout" value={layout} options={["Stacked", "Horizontal", "Icon only"]} onChange={setLayout} />
            <Slider label="Icon scale" value={iconScale} min={50} max={160} onChange={setIconScale} />
            <Color label="Icon color" value={iconColor} onChange={setIconColor} />
            <Color label="Text color" value={textColor} onChange={setTextColor} />
          </div>
          <div className="c-block">
            <strong>Palette</strong>
            <div className="c-chips">
              {PALETTES.map(([iconC, textC, bgC], i) => (
                <button
                  key={i}
                  title={`Palette ${i + 1}`}
                  className="c-swatch"
                  style={{ background: bgC }}
                  onClick={() => {
                    setIconColor(iconC);
                    setTextColor(textC);
                    setBackground(bgC);
                  }}
                >
                  <span style={{ background: iconC }} />
                  <span style={{ background: textC }} />
                </button>
              ))}
            </div>
            <Color label="Background" value={background} onChange={setBackground} />
            <div className="row">
              <label className="c-check">
                <input
                  type="checkbox"
                  checked={transparent}
                  onChange={(e) => setTransparent(e.target.checked)}
                />
                Transparent
              </label>
            </div>
            <Num label="Canvas size" value={size} min={256} max={2048} onChange={setSize} />
          </div>
          <ExportBar name="logo" format={format} setFormat={setFormat} onExport={exportImage} />
        </aside>
      </div>
    </div>
  );
}
