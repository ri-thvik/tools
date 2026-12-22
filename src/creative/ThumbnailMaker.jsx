import { useEffect, useRef, useState } from "react";
import {
  useHistory,
  loadImage,
  drawCover,
  wrap,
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

const W = 1280,
  H = 720;
const STYLES = {
  Bold: { accent: "#ff782f", titleColor: "#ffffff", align: "left", overlay: 55 },
  Minimal: { accent: "#ffffff", titleColor: "#ffffff", align: "left", overlay: 30 },
  Gaming: { accent: "#b8f642", titleColor: "#ffffff", align: "center", overlay: 60 },
  News: { accent: "#e53342", titleColor: "#ffffff", align: "left", overlay: 65 },
  Tutorial: { accent: "#54caff", titleColor: "#ffffff", align: "left", overlay: 45 },
};
const initial = {
  bg: null,
  title: "",
  subtitle: "",
  badge: "",
  accent: "#ff782f",
  titleColor: "#ffffff",
  size: 92,
  align: "left",
  overlay: 55,
  y: 58,
};

export default function ThumbnailMaker() {
  const history = useHistory(initial);
  const s = history.value;
  const [format, setFormat] = useState("png");
  const [error, setError] = useState("");
  const ref = useRef();

  function paint(g, width, height) {
    g.clearRect(0, 0, width, height);
    g.fillStyle = "#101113";
    g.fillRect(0, 0, width, height);
    if (s.bg) drawCover(g, s.bg, 0, 0, width, height);
    else {
      const grad = g.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, "#23262d");
      grad.addColorStop(1, "#0d0e11");
      g.fillStyle = grad;
      g.fillRect(0, 0, width, height);
    }
    const shade = g.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, "rgba(0,0,0,0)");
    shade.addColorStop(0.42, `rgba(0,0,0,${s.overlay / 500})`);
    shade.addColorStop(1, `rgba(0,0,0,${s.overlay / 140})`);
    g.fillStyle = shade;
    g.fillRect(0, 0, width, height);

    const pad = width * 0.06;
    const x =
      s.align === "left" ? pad : s.align === "right" ? width - pad : width / 2;
    g.textAlign = s.align;
    g.textBaseline = "top";
    let y = height * (s.y / 100);

    if (s.badge.trim()) {
      g.font = `700 ${Math.round(width * 0.018)}px Inter, Arial, sans-serif`;
      const tw = g.measureText(s.badge.trim().toUpperCase()).width;
      const bh = width * 0.036,
        bw = tw + bh;
      const bx = s.align === "left" ? x : s.align === "right" ? x - bw : x - bw / 2;
      path(g, bx, y - bh - 12, bw, bh, bh / 2);
      g.fillStyle = s.accent;
      g.fill();
      g.fillStyle = "#151515";
      g.textAlign = "center";
      g.fillText(s.badge.trim().toUpperCase(), bx + bw / 2, y - bh - 12 + bh * 0.28);
      g.textAlign = s.align;
      y += 8;
    }

    if (s.title.trim()) {
      g.font = `800 ${s.size}px Inter, Arial, sans-serif`;
      const lines = wrap(g, s.title, width * 0.86).slice(0, 3);
      const lh = s.size * 1.04;
      lines.forEach((lineText, i) => {
        g.fillStyle = "rgba(0,0,0,.45)";
        g.fillText(lineText, x + 4, y + 5 + i * lh);
        g.fillStyle = s.titleColor;
        g.fillText(lineText, x, y + i * lh);
      });
      y += lines.length * lh + 14;
    }

    if (s.subtitle.trim()) {
      g.font = `600 ${Math.round(s.size * 0.36)}px Inter, Arial, sans-serif`;
      g.fillStyle = "rgba(255,255,255,.82)";
      wrap(g, s.subtitle, width * 0.8)
        .slice(0, 2)
        .forEach((lineText, i) => g.fillText(lineText, x, y + i * s.size * 0.44));
    }

    g.fillStyle = s.accent;
    g.fillRect(pad, height - pad - 10, width * 0.12, 10);
  }

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = W;
    c.height = H;
    paint(c.getContext("2d"), W, H);
  });

  async function exportImage() {
    try {
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      paint(c.getContext("2d"), W, H);
      await downloadCanvas(c, "youtube-thumbnail", format);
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
          label="Upload background"
          onFiles={async (f) => {
            try {
              const img = await loadImage(f[0]);
              history.set((v) => ({ ...v, bg: img }));
              setError("");
            } catch (e) {
              setError(e.message);
            }
          }}
        />
        <button
          onClick={() =>
            history.set((v) => ({
              ...v,
              title: v.title || "YOUR TITLE HERE",
              subtitle: v.subtitle || "Add a short description",
              badge: v.badge || "NEW VIDEO",
            }))
          }
        >
          + Text
        </button>
        <button disabled={!history.canUndo} onClick={history.undo}>
          Undo
        </button>
        <button disabled={!history.canRedo} onClick={history.redo}>
          Redo
        </button>
        <button onClick={() => history.reset(initial)}>Reset</button>
      </Toolbar>
      <Err>{error}</Err>
      <div className="c-editor">
        <section className="c-stage">
          <canvas ref={ref} className="c-canvas" />
          <small>1280 × 720 · YouTube thumbnail safe size. Export is full resolution.</small>
        </section>
        <aside className="c-inspector">
          <div className="c-block">
            <strong>Copy</strong>
            <Field label="Title">
              <textarea
                rows={2}
                value={s.title}
                onChange={(e) => history.set((v) => ({ ...v, title: e.target.value }))}
              />
            </Field>
            <Field label="Subtitle">
              <input
                value={s.subtitle}
                onChange={(e) => history.set((v) => ({ ...v, subtitle: e.target.value }))}
              />
            </Field>
            <Field label="Badge">
              <input
                value={s.badge}
                placeholder="NEW VIDEO"
                onChange={(e) => history.set((v) => ({ ...v, badge: e.target.value }))}
              />
            </Field>
          </div>
          <div className="c-block">
            <strong>Style</strong>
            <Select
              label="Preset"
              value=""
              options={[["", "Choose a style"], ...Object.keys(STYLES).map((k) => [k, k])]}
              onChange={(v) => v && history.set((old) => ({ ...old, ...STYLES[v] }))}
            />
            <Slider
              label="Title size"
              value={s.size}
              min={40}
              max={150}
              onChange={(v) => history.set((old) => ({ ...old, size: v }))}
            />
            <Select
              label="Alignment"
              value={s.align}
              options={["left", "center", "right"]}
              onChange={(v) => history.set((old) => ({ ...old, align: v }))}
            />
            <Color
              label="Title color"
              value={s.titleColor}
              onChange={(v) => history.set((old) => ({ ...old, titleColor: v }))}
            />
            <Color
              label="Accent"
              value={s.accent}
              onChange={(v) => history.set((old) => ({ ...old, accent: v }))}
            />
            <Slider
              label="Dark overlay"
              value={s.overlay}
              min={0}
              max={100}
              onChange={(v) => history.set((old) => ({ ...old, overlay: v }))}
            />
            <Slider
              label="Text position"
              value={s.y}
              min={18}
              max={88}
              onChange={(v) => history.set((old) => ({ ...old, y: v }))}
            />
          </div>
          <ExportBar name="youtube-thumbnail" format={format} setFormat={setFormat} onExport={exportImage} />
        </aside>
      </div>
    </div>
  );
}
