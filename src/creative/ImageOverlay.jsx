import { useEffect, useRef, useState } from "react";
import {
  clamp,
  loadImage,
  Upload,
  Toolbar,
  ExportBar,
  Slider,
  Select,
  Num,
  Err,
  downloadCanvas,
} from "./kit";

const CANVAS_PRESETS = {
  "Base image": null,
  "Square · 1080": [1080, 1080],
  "Portrait · 1080 × 1350": [1080, 1350],
  "Story · 1080 × 1920": [1080, 1920],
  "Wide · 1600 × 900": [1600, 900],
};
const BLENDS = [
  "source-over",
  "multiply",
  "screen",
  "overlay",
  "darken",
  "lighten",
  "difference",
  "soft-light",
  "color-dodge",
  "luminosity",
];
let seq = 0;

export default function ImageOverlay() {
  const [layers, setLayers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [preset, setPreset] = useState("Base image");
  const [custom, setCustom] = useState({ w: 1200, h: 1200 });
  const [format, setFormat] = useState("png");
  const [error, setError] = useState("");
  const ref = useRef(),
    drag = useRef(null);

  const base = layers[0]?.img;
  const dims =
    preset === "Base image"
      ? base
        ? [base.width, base.height]
        : [custom.w, custom.h]
      : CANVAS_PRESETS[preset];
  const [w, h] = dims;

  const layer = layers.find((l) => l.id === selected);

  function paint(g, width, height, selection) {
    g.clearRect(0, 0, width, height);
    for (const l of layers) {
      if (!l.visible) continue;
      g.save();
      g.globalAlpha = l.opacity / 100;
      g.globalCompositeOperation = l.blend;
      const scale = Math.max(width / l.img.width, height / l.img.height) * (l.scale / 100);
      const dw = l.img.width * scale,
        dh = l.img.height * scale;
      g.drawImage(l.img, (width - dw) * (l.x / 100), (height - dh) * (l.y / 100), dw, dh);
      g.restore();
    }
    if (selection && layer) {
      g.save();
      g.setLineDash([6, 5]);
      g.strokeStyle = "#ff782f";
      g.lineWidth = Math.max(2, width / 500);
      g.strokeRect(4, 4, width - 8, height - 8);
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

  async function addFiles(files) {
    try {
      const next = [];
      for (const f of files)
        next.push({
          id: ++seq,
          img: await loadImage(f),
          name: f.name,
          opacity: 100,
          blend: "source-over",
          visible: true,
          scale: 100,
          x: 50,
          y: 50,
        });
      setLayers((old) => [...old, ...next]);
      setSelected(next[0].id);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }

  const update = (patch) =>
    setLayers((old) => old.map((l) => (l.id === selected ? { ...l, ...patch } : l)));

  function pointer(e) {
    const r = ref.current.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * ref.current.width) / r.width,
      y: ((e.clientY - r.top) * ref.current.height) / r.height,
    };
  }

  async function exportImage() {
    try {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      paint(c.getContext("2d"), w, h, false);
      await downloadCanvas(c, "image-overlay", format);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="panel work creative">
      <Toolbar>
        <Upload small multiple label="Add images" onFiles={addFiles} />
        <span className="c-size">
          {w} × {h}
        </span>
      </Toolbar>
      <Err>{error}</Err>
      <div className="c-editor">
        <section className="c-stage">
          <canvas
            ref={ref}
            className="c-canvas"
            onPointerDown={(e) => {
              if (!layer) return;
              drag.current = { start: pointer(e), x: layer.x, y: layer.y };
              ref.current.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!drag.current || !layer) return;
              const p = pointer(e),
                d = drag.current;
              update({
                x: clamp(d.x + ((p.x - d.start.x) / ref.current.width) * 100, 0, 100),
                y: clamp(d.y + ((p.y - d.start.y) / ref.current.height) * 100, 0, 100),
              });
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
          />
          <small>
            Layers stack bottom to top. Select a layer, then drag on the canvas to
            reposition it.
          </small>
        </section>
        <aside className="c-inspector">
          <div className="c-block">
            <strong>Layers</strong>
            {layers.length === 0 && <small>No images added yet.</small>}
            <div className="c-layers">
              {layers
                .slice()
                .reverse()
                .map((l, i) => (
                  <button
                    key={l.id}
                    className={l.id === selected ? "primary" : ""}
                    onClick={() => setSelected(l.id)}
                  >
                    {l.visible ? "" : "Hidden · "}
                    {l.name.slice(0, 18)} · {layers.length - i}
                  </button>
                ))}
            </div>
          </div>
          {layer && (
            <div className="c-block">
              <strong>{layer.name}</strong>
              <Slider label="Opacity" value={layer.opacity} min={0} max={100} onChange={(v) => update({ opacity: v })} />
              <Select label="Blend mode" value={layer.blend} options={BLENDS} onChange={(v) => update({ blend: v })} />
              <Slider label="Scale" value={layer.scale} min={10} max={300} onChange={(v) => update({ scale: v })} />
              <div className="row">
                <Slider label="X" value={Math.round(layer.x)} min={0} max={100} onChange={(v) => update({ x: v })} />
                <Slider label="Y" value={Math.round(layer.y)} min={0} max={100} onChange={(v) => update({ y: v })} />
              </div>
              <div className="row">
                <button onClick={() => update({ visible: !layer.visible })}>
                  {layer.visible ? "Hide" : "Show"}
                </button>
                <button
                  disabled={layers.findIndex((l) => l.id === layer.id) === layers.length - 1}
                  onClick={() =>
                    setLayers((old) => {
                      const i = old.findIndex((l) => l.id === layer.id);
                      return [...old.slice(0, i), old[i + 1], old[i], ...old.slice(i + 2)];
                    })
                  }
                >
                  Move up
                </button>
                <button
                  disabled={layers.findIndex((l) => l.id === layer.id) === 0}
                  onClick={() =>
                    setLayers((old) => {
                      const i = old.findIndex((l) => l.id === layer.id);
                      return [...old.slice(0, i - 1), old[i], old[i - 1], ...old.slice(i + 1)];
                    })
                  }
                >
                  Move down
                </button>
                <button
                  onClick={() => {
                    setLayers((old) => old.filter((l) => l.id !== layer.id));
                    setSelected(null);
                  }}
                >
                  Remove
                </button>
              </div>
            </div>
          )}
          <div className="c-block">
            <strong>Canvas</strong>
            <Select
              label="Size"
              value={preset}
              options={[...Object.keys(CANVAS_PRESETS)]}
              onChange={setPreset}
            />
            {preset === "Base image" && !base && (
              <div className="row">
                <Num label="Width" value={custom.w} min={64} max={5000} onChange={(v) => setCustom({ ...custom, w: v })} />
                <Num label="Height" value={custom.h} min={64} max={5000} onChange={(v) => setCustom({ ...custom, h: v })} />
              </div>
            )}
          </div>
          <ExportBar name="image-overlay" format={format} setFormat={setFormat} onExport={exportImage} />
        </aside>
      </div>
    </div>
  );
}
