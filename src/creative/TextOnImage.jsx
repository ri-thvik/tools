import { useEffect, useRef, useState } from "react";
import {
  clamp,
  useImageFile,
  useHistory,
  Field,
  Num,
  Slider,
  Color,
  Select,
  Upload,
  Err,
  Empty,
  Toolbar,
  ExportBar,
  downloadCanvas,
} from "./kit";

const FONTS = [
  "Arial",
  "Georgia",
  "Impact",
  "Times New Roman",
  "Courier New",
  "Verdana",
  "Trebuchet MS",
  "monospace",
];
let seq = 0;
const fontOf = (l) =>
  `${l.italic ? "italic " : ""}${l.bold ? "700 " : "400 "}${l.size}px ${l.font}`;

function makeLayer(w) {
  return {
    id: ++seq,
    text: "Your text",
    font: "Arial",
    size: Math.max(18, Math.round(w * 0.08)),
    bold: true,
    italic: false,
    color: "#ffffff",
    align: "center",
    spacing: 0,
    lineHeight: 110,
    opacity: 100,
    rotation: 0,
    x: 0.5,
    y: 0.5,
    outlineColor: "#000000",
    outlineWidth: 0,
    shadow: false,
    bg: "",
    bgPad: 10,
  };
}

function box(g, l, w, h) {
  g.save();
  g.font = fontOf(l);
  const lines = l.text.split("\n");
  let max = 0;
  for (const line of lines)
    max = Math.max(
      max,
      g.measureText(line).width + l.spacing * Math.max(0, line.length - 1),
    );
  g.restore();
  const lh = l.size * (l.lineHeight / 100);
  const bw = max + l.bgPad * 2,
    bh = lh * lines.length + l.bgPad * 2;
  const ax = l.x * w,
    ay = l.y * h;
  return {
    x: l.align === "left" ? ax - l.bgPad : l.align === "right" ? ax - bw + l.bgPad : ax - bw / 2,
    y: ay - bh / 2,
    width: bw,
    height: bh,
  };
}

function line(g, l, text, x, y, paint) {
  if (!l.spacing || "letterSpacing" in g) {
    if ("letterSpacing" in g) g.letterSpacing = l.spacing + "px";
    paint(text, x, y);
    return;
  }
  g.save();
  g.textAlign = "left";
  const chars = [...text];
  const widths = chars.map((ch) => g.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + l.spacing * (chars.length - 1);
  let cx = l.align === "left" ? x : l.align === "right" ? x - total : x - total / 2;
  chars.forEach((ch, i) => {
    paint(ch, cx, y);
    cx += widths[i] + l.spacing;
  });
  g.restore();
}

function paintLayer(g, l, w, h) {
  g.save();
  g.translate(l.x * w, l.y * h);
  g.rotate((l.rotation * Math.PI) / 180);
  g.globalAlpha = l.opacity / 100;
  g.font = fontOf(l);
  g.textAlign = l.align;
  g.textBaseline = "middle";
  const lines = l.text.split("\n"),
    lh = l.size * (l.lineHeight / 100);
  lines.forEach((text, i) => {
    const y = (i - (lines.length - 1) / 2) * lh;
    if (l.bg) {
      g.save();
      g.font = fontOf(l);
      const m =
        g.measureText(text).width + l.spacing * Math.max(0, text.length - 1);
      const pad = l.bgPad;
      g.fillStyle = l.bg;
      g.globalAlpha = (l.opacity / 100) * 0.82;
      g.fillRect(
        l.align === "left" ? -pad : l.align === "right" ? -m - pad : -m / 2 - pad,
        y - lh / 2,
        m + pad * 2,
        lh,
      );
      g.restore();
    }
    g.shadowColor = l.shadow ? "rgba(0,0,0,.62)" : "transparent";
    g.shadowBlur = l.shadow ? Math.max(4, l.size * 0.14) : 0;
    g.shadowOffsetX = l.shadow ? l.size * 0.06 : 0;
    g.shadowOffsetY = l.shadow ? l.size * 0.08 : 0;
    line(g, l, text, 0, y, (t, x, yy) => {
      if (l.outlineWidth > 0) {
        g.lineWidth = l.outlineWidth;
        g.strokeStyle = l.outlineColor;
        g.strokeText(t, x, yy);
      }
      g.fillStyle = l.color;
      g.fillText(t, x, yy);
    });
  });
  g.restore();
}

export default function TextOnImage() {
  const { image, open, error, setError } = useImageFile();
  const history = useHistory([]);
  const layers = history.value;
  const [selectedId, setSelectedId] = useState(null);
  const [format, setFormat] = useState("png");
  const selected = layers.find((l) => l.id === selectedId) || null;
  const ref = useRef(),
    drag = useRef(null);

  function paint(g, w, h, selection) {
    g.clearRect(0, 0, w, h);
    if (image) g.drawImage(image, 0, 0, w, h);
    for (const l of layers) paintLayer(g, l, w, h);
    if (selection && selected) {
      const b = box(g, selected, w, h);
      g.save();
      g.setLineDash([6, 5]);
      g.strokeStyle = "#ff782f";
      g.lineWidth = Math.max(1.5, w / 700);
      g.strokeRect(b.x, b.y, b.width, b.height);
      g.restore();
    }
  }

  useEffect(() => {
    const c = ref.current;
    if (!c || !image) return;
    c.width = image.width;
    c.height = image.height;
    paint(c.getContext("2d"), c.width, c.height, true);
  });

  const update = (patch) =>
    history.set((ls) => ls.map((l) => (l.id === selectedId ? { ...l, ...patch } : l)));

  function pointer(e) {
    const r = ref.current.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * ref.current.width) / r.width,
      y: ((e.clientY - r.top) * ref.current.height) / r.height,
    };
  }

  function down(e) {
    if (!layers.length) return;
    const p = pointer(e),
      g = ref.current.getContext("2d");
    for (let i = layers.length - 1; i >= 0; i--) {
      const b = box(g, layers[i], ref.current.width, ref.current.height);
      if (p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height) {
        setSelectedId(layers[i].id);
        history.begin();
        drag.current = { id: layers[i].id, start: p, x: layers[i].x, y: layers[i].y };
        ref.current.setPointerCapture(e.pointerId);
        return;
      }
    }
  }

  function move(e) {
    if (!drag.current) return;
    const p = pointer(e),
      c = ref.current,
      d = drag.current;
    history.set(
      (ls) =>
        ls.map((l) =>
          l.id === d.id
            ? {
                ...l,
                x: clamp(d.x + (p.x - d.start.x) / c.width, 0, 1),
                y: clamp(d.y + (p.y - d.start.y) / c.height, 0, 1),
              }
            : l,
        ),
      false,
    );
  }

  async function exportImage() {
    try {
      const c = document.createElement("canvas");
      c.width = image.width;
      c.height = image.height;
      paint(c.getContext("2d"), c.width, c.height, false);
      await downloadCanvas(c, "text-on-image", format);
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
          onFiles={(f) => open(f[0])}
        />
        <button disabled={!history.canUndo} onClick={history.undo}>
          Undo
        </button>
        <button disabled={!history.canRedo} onClick={history.redo}>
          Redo
        </button>
        <button
          onClick={() => {
            history.reset([]);
            setSelectedId(null);
          }}
        >
          Reset
        </button>
      </Toolbar>
      <Err>{error}</Err>
      {!image ? (
        <Empty icon={<span style={{ fontSize: 26 }}>Aa</span>}>
          Upload a photo to start layering typography. Text, fonts, outlines and
          effects are rendered on the full-resolution image.
        </Empty>
      ) : (
        <div className="c-editor">
          <section className="c-stage">
            <canvas
              ref={ref}
              className="c-canvas"
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={() => {
                if (drag.current) history.end();
                drag.current = null;
              }}
              onPointerCancel={() => {
                if (drag.current) history.end();
                drag.current = null;
              }}
            />
            <small>
              Drag a text layer to move it. The dashed box marks the selected
              layer and is not exported.
            </small>
          </section>
          <aside className="c-inspector">
            <div className="c-block">
              <div className="row">
                <button
                  className="primary"
                  onClick={() => {
                    const l = makeLayer(image.width);
                    history.set((ls) => [...ls, l]);
                    setSelectedId(l.id);
                  }}
                >
                  + Add text layer
                </button>
              </div>
              <strong>Layers</strong>
              <div className="c-layers">
                {layers.length === 0 && <small>No text layers yet.</small>}
                {layers.map((l, i) => (
                  <button
                    key={l.id}
                    className={l.id === selectedId ? "primary" : ""}
                    onClick={() => setSelectedId(l.id)}
                  >
                    {l.text.slice(0, 18) || "Empty"} · {layers.length - i}
                  </button>
                ))}
              </div>
            </div>
            {selected && (
              <div className="c-block">
                <strong>Typography</strong>
                <Field label="Text">
                  <textarea
                    rows={2}
                    value={selected.text}
                    onChange={(e) => update({ text: e.target.value })}
                  />
                </Field>
                <Select
                  label="Font"
                  value={selected.font}
                  options={FONTS}
                  onChange={(v) => update({ font: v })}
                />
                <Slider
                  label="Font size"
                  value={selected.size}
                  min={8}
                  max={Math.max(400, Math.round(image.width))}
                  onChange={(v) => update({ size: v })}
                />
                <div className="row">
                  <button
                    className={selected.bold ? "primary" : ""}
                    onClick={() => update({ bold: !selected.bold })}
                  >
                    Bold
                  </button>
                  <button
                    className={selected.italic ? "primary" : ""}
                    onClick={() => update({ italic: !selected.italic })}
                  >
                    Italic
                  </button>
                  {["left", "center", "right"].map((a) => (
                    <button
                      key={a}
                      className={selected.align === a ? "primary" : ""}
                      onClick={() => update({ align: a })}
                    >
                      {a}
                    </button>
                  ))}
                </div>
                <Color
                  label="Text color"
                  value={selected.color}
                  onChange={(v) => update({ color: v })}
                />
                <Slider
                  label="Letter spacing"
                  value={selected.spacing}
                  min={-10}
                  max={40}
                  onChange={(v) => update({ spacing: v })}
                />
                <Slider
                  label="Line height %"
                  value={selected.lineHeight}
                  min={70}
                  max={250}
                  onChange={(v) => update({ lineHeight: v })}
                />
                <Slider
                  label="Opacity"
                  value={selected.opacity}
                  min={0}
                  max={100}
                  onChange={(v) => update({ opacity: v })}
                />
                <Slider
                  label="Rotation"
                  value={selected.rotation}
                  min={-180}
                  max={180}
                  onChange={(v) => update({ rotation: v })}
                />
                <div className="row">
                  <Num
                    label="X %"
                    value={Math.round(selected.x * 100)}
                    min={0}
                    max={100}
                    onChange={(v) => update({ x: v / 100 })}
                  />
                  <Num
                    label="Y %"
                    value={Math.round(selected.y * 100)}
                    min={0}
                    max={100}
                    onChange={(v) => update({ y: v / 100 })}
                  />
                </div>
                <Color
                  label="Outline"
                  value={selected.outlineColor}
                  onChange={(v) => update({ outlineColor: v })}
                />
                <Slider
                  label="Outline width"
                  value={selected.outlineWidth}
                  min={0}
                  max={30}
                  onChange={(v) => update({ outlineWidth: v })}
                />
                <div className="row">
                  <button onClick={() => update({ shadow: !selected.shadow })}>
                    {selected.shadow ? "Remove shadow" : "Add shadow"}
                  </button>
                  <button
                    onClick={() =>
                      update({ bg: selected.bg ? "" : "#000000" })
                    }
                  >
                    {selected.bg ? "Remove text background" : "Text background"}
                  </button>
                  {selected.bg && (
                    <Color
                      label="Background"
                      value={selected.bg}
                      onChange={(v) => update({ bg: v })}
                    />
                  )}
                </div>
                <div className="row">
                  <button
                    onClick={() =>
                      history.set((ls) => {
                        const copy = { ...selected, id: ++seq };
                        const i = ls.findIndex((l) => l.id === selected.id);
                        return [...ls.slice(0, i + 1), copy, ...ls.slice(i + 1)];
                      })
                    }
                  >
                    Duplicate
                  </button>
                  <button
                    disabled={
                      layers.findIndex((l) => l.id === selected.id) ===
                      layers.length - 1
                    }
                    onClick={() =>
                      history.set((ls) => {
                        const i = ls.findIndex((l) => l.id === selected.id);
                        return [...ls.slice(0, i), ls[i + 1], ls[i], ...ls.slice(i + 2)];
                      })
                    }
                  >
                    Move up
                  </button>
                  <button
                    disabled={
                      layers.findIndex((l) => l.id === selected.id) === 0
                    }
                    onClick={() =>
                      history.set((ls) => {
                        const i = ls.findIndex((l) => l.id === selected.id);
                        return [...ls.slice(0, i - 1), ls[i], ls[i - 1], ...ls.slice(i + 1)];
                      })
                    }
                  >
                    Move down
                  </button>
                  <button
                    onClick={() => {
                      history.set((ls) => ls.filter((l) => l.id !== selected.id));
                      setSelectedId(null);
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            )}
            <ExportBar
              name="text-on-image"
              format={format}
              setFormat={setFormat}
              onExport={exportImage}
            />
          </aside>
        </div>
      )}
    </div>
  );
}
