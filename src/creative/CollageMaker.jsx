import { useEffect, useRef, useState } from "react";
import {
  clamp,
  loadImage,
  drawCover,
  path,
  Upload,
  Err,
  Toolbar,
  ExportBar,
  Num,
  Slider,
  Color,
  Select,
  downloadCanvas,
} from "./kit";

const RATIOS = [
  ["Square · 1080 × 1080", 1080, 1080],
  ["Portrait · 1080 × 1350", 1080, 1350],
  ["Story · 1080 × 1920", 1080, 1920],
  ["Landscape · 1200 × 800", 1200, 800],
  ["Wide · 1600 × 900", 1600, 900],
  ["Print · 2480 × 3508", 2480, 3508],
  ["Custom", 0, 0],
];

const PRESETS = [
  ["2 photos · 1 × 2", 1, 2],
  ["3 photos · 1 × 3", 1, 3],
  ["4 photos · 2 × 2", 2, 2],
  ["6 photos · 2 × 3", 2, 3],
  ["9 photos · 3 × 3", 3, 3],
  ["6 photos · 3 × 2", 3, 2],
  ["8 photos · 2 × 4", 2, 4],
];

let seq = 0;

function thumbOf(img, max = 180) {
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.width * scale));
  c.height = Math.max(1, Math.round(img.height * scale));
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/png");
}

export default function CollageMaker() {
  const [images, setImages] = useState([]);
  const [rows, setRows] = useState(2);
  const [cols, setCols] = useState(2);
  const [cells, setCells] = useState([null, null, null, null]);
  const [selected, setSelected] = useState(0);
  const [gap, setGap] = useState(12);
  const [margin, setMargin] = useState(24);
  const [radius, setRadius] = useState(10);
  const [border, setBorder] = useState(0);
  const [borderColor, setBorderColor] = useState("#ffffff");
  const [bg, setBg] = useState("#1a1b1e");
  const [bgImage, setBgImage] = useState(null);
  const [ratio, setRatio] = useState(RATIOS[0][0]);
  const [size, setSize] = useState({ w: 1080, h: 1080 });
  const [transforms, setTransforms] = useState({});
  const [format, setFormat] = useState("png");
  const [error, setError] = useState("");
  const ref = useRef(),
    drag = useRef(null);

  /* keep the cell grid in sync with rows × cols */
  useEffect(() => {
    setCells((old) => {
      const next = Array(rows * cols).fill(null);
      for (let i = 0; i < Math.min(old.length, next.length); i++) next[i] = old[i];
      return next;
    });
    setSelected((s) => Math.min(s, rows * cols - 1));
  }, [rows, cols]);

  function geometry(w, h) {
    const iw = w - margin * 2,
      ih = h - margin * 2;
    const cw = (iw - (cols - 1) * gap) / cols,
      ch = (ih - (rows - 1) * gap) / rows;
    return { cw, ch };
  }

  function paint(g, w, h, selection) {
    g.clearRect(0, 0, w, h);
    if (w * h > 32000000 || Math.max(w, h) > 16000) return;
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    if (bgImage) drawCover(g, bgImage, 0, 0, w, h);
    const { cw, ch } = geometry(w, h);
    if (cw <= 0 || ch <= 0) return;
    for (let i = 0; i < rows * cols; i++) {
      const r = Math.floor(i / cols),
        c = i % cols,
        x = margin + c * (cw + gap),
        y = margin + r * (ch + gap);
      g.save();
      path(g, x, y, cw, ch, radius);
      g.clip();
      g.fillStyle = "rgba(255,255,255,.05)";
      g.fillRect(x, y, cw, ch);
      const img = images.find((im) => im.id === cells[i])?.img;
      const t = transforms[i] || { ox: 0.5, oy: 0.5, zoom: 1 };
      if (img) drawCover(g, img, x, y, cw, ch, t.zoom, t.ox, t.oy);
      else {
        g.fillStyle = "rgba(255,255,255,.28)";
        g.font = `600 ${Math.max(12, cw * 0.12)}px Inter, sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(String(i + 1), x + cw / 2, y + ch / 2);
      }
      g.restore();
      if (border > 0) {
        path(g, x, y, cw, ch, radius);
        g.strokeStyle = borderColor;
        g.lineWidth = border;
        g.stroke();
      }
      if (selection && i === selected) {
        g.save();
        g.setLineDash([7, 6]);
        g.strokeStyle = "#ff782f";
        g.lineWidth = Math.max(2, w / 500);
        g.strokeRect(x + 2, y + 2, cw - 4, ch - 4);
        g.restore();
      }
    }
  }

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    if (size.w * size.h > 32000000 || Math.max(size.w, size.h) > 16000) {
      c.width = 1;
      c.height = 1;
      return;
    }
    c.width = size.w;
    c.height = size.h;
    paint(c.getContext("2d"), c.width, c.height, true);
  });

  async function addImages(files) {
    try {
      const added = [];
      for (const f of files) {
        const img = await loadImage(f);
        added.push({ id: ++seq, img, thumb: thumbOf(img), name: f.name });
      }
      setImages((old) => [...old, ...added]);
      setCells((old) => {
        const next = old.slice();
        let k = 0;
        for (let i = 0; i < next.length && k < added.length; i++)
          if (!next[i]) next[i] = added[k++].id;
        return next;
      });
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }

  function cellFromEvent(e) {
    const r = ref.current.getBoundingClientRect();
    const x = ((e.clientX - r.left) * ref.current.width) / r.width;
    const y = ((e.clientY - r.top) * ref.current.height) / r.height;
    const { cw, ch } = geometry(ref.current.width, ref.current.height);
    if (cw <= 0 || ch <= 0) return -1;
    const c = Math.floor((x - margin) / (cw + gap)),
      rw = Math.floor((y - margin) / (ch + gap));
    if (c < 0 || c >= cols || rw < 0 || rw >= rows) return -1;
    return rw * cols + c;
  }

  function pointer(e) {
    const r = ref.current.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * ref.current.width) / r.width,
      y: ((e.clientY - r.top) * ref.current.height) / r.height,
    };
  }

  async function exportCollage() {
    try {
      if (size.w * size.h > 32000000 || Math.max(size.w, size.h) > 16000)
        throw Error("Canvas exceeds 32 megapixels or 16000 px per side.");
      const c = document.createElement("canvas");
      c.width = size.w;
      c.height = size.h;
      paint(c.getContext("2d"), c.width, c.height, false);
      await downloadCanvas(c, "collage", format);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }

  const selectedImage = cells[selected] ? images.find((i) => i.id === cells[selected]) : null;
  const t = transforms[selected] || { ox: 0.5, oy: 0.5, zoom: 1 };
  const setT = (patch) =>
    setTransforms((old) => ({
      ...old,
      [selected]: { ...(old[selected] || { ox: 0.5, oy: 0.5, zoom: 1 }), ...patch },
    }));

  return (
    <div className="panel work creative">
      <Toolbar>
        <Upload small multiple label="Add photos" onFiles={addImages} />
        <Upload
          small
          label="Background image"
          onFiles={async (f) => {
            try {
              setBgImage(await loadImage(f[0]));
            } catch (e) {
              setError(e.message);
            }
          }}
        />
        {bgImage && <button onClick={() => setBgImage(null)}>Clear background</button>}
      </Toolbar>
      <Err>{error}</Err>
      <div className="c-editor">
        <section className="c-stage">
          <canvas
            ref={ref}
            className="c-canvas"
            onPointerDown={(e) => {
              const i = cellFromEvent(e);
              if (i < 0) return;
              setSelected(i);
              const tt = transforms[i] || { ox: 0.5, oy: 0.5, zoom: 1 };
              drag.current = { i, start: pointer(e), ...tt };
              ref.current.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!drag.current) return;
              const p = pointer(e),
                d = drag.current,
                { cw, ch } = geometry(ref.current.width, ref.current.height);
              setTransforms((old) => ({
                ...old,
                [d.i]: { ox: clamp(d.ox - (p.x - d.start.x) / cw, 0, 1), oy: clamp(d.oy - (p.y - d.start.y) / ch, 0, 1), zoom: d.zoom },
              }));
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const id = Number(e.dataTransfer.getData("text/image-id"));
              const i = cellFromEvent(e);
              if (!id || i < 0) return;
              setCells((old) => old.map((v, j) => (j === i ? id : v)));
              setSelected(i);
            }}
          />
          <small>
            Click a cell, then pick a photo. Drag a photo card onto a cell, or
            drag inside a cell to reposition it.
          </small>
        </section>

        <aside className="c-inspector">
          <div className="c-block">
            <strong>Layout</strong>
            <div className="c-chips">
              {PRESETS.map(([label, r, c]) => (
                <button
                  key={label}
                  className={rows === r && cols === c ? "primary" : ""}
                  onClick={() => {
                    setRows(r);
                    setCols(c);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="row">
              <Num label="Rows" value={rows} min={1} max={6} onChange={setRows} />
              <Num label="Columns" value={cols} min={1} max={6} onChange={setCols} />
            </div>
          </div>

          <div className="c-block">
            <strong>Photos</strong>
            {images.length === 0 && <small>No photos added yet.</small>}
            <div className="c-thumbs">
              {images.map((im) => (
                <button
                  key={im.id}
                  draggable
                  title={im.name}
                  className={cells[selected] === im.id ? "primary" : ""}
                  onDragStart={(e) => e.dataTransfer.setData("text/image-id", String(im.id))}
                  onClick={() =>
                    setCells((old) => old.map((v, j) => (j === selected ? im.id : v)))
                  }
                >
                  <img src={im.thumb} alt={im.name} />
                </button>
              ))}
            </div>
            {selectedImage && (
              <>
                <small>
                  Cell {selected + 1}: {selectedImage.name}
                </small>
                <Slider
                  label="Zoom"
                  value={Math.round(t.zoom * 100)}
                  min={100}
                  max={400}
                  onChange={(v) => setT({ zoom: v / 100 })}
                />
                <div className="row">
                  <Slider
                    label="Horizontal"
                    value={Math.round(t.ox * 100)}
                    onChange={(v) => setT({ ox: v / 100 })}
                  />
                  <Slider
                    label="Vertical"
                    value={Math.round(t.oy * 100)}
                    onChange={(v) => setT({ oy: v / 100 })}
                  />
                </div>
                <button
                  onClick={() => {
                    setCells((old) => old.map((v, j) => (j === selected ? null : v)));
                    setTransforms((old) => ({ ...old, [selected]: { ox: 0.5, oy: 0.5, zoom: 1 } }));
                  }}
                >
                  Remove from cell
                </button>
              </>
            )}
          </div>

          <div className="c-block">
            <strong>Style</strong>
            <Select
              label="Canvas"
              value={ratio}
              options={RATIOS.map((r) => r[0])}
              onChange={(v) => {
                setRatio(v);
                const found = RATIOS.find((r) => r[0] === v);
                if (found && found[1]) setSize({ w: found[1], h: found[2] });
              }}
            />
            {ratio === "Custom" && (
              <div className="row">
                <Num label="Width" value={size.w} min={64} max={10000} onChange={(v) => setSize({ ...size, w: v })} />
                <Num label="Height" value={size.h} min={64} max={10000} onChange={(v) => setSize({ ...size, h: v })} />
              </div>
            )}
            {size.w * size.h > 32000000 && (
              <small className="err">
                Canvas exceeds 32 megapixels. Reduce the custom size.
              </small>
            )}
            <Slider label="Spacing" value={gap} min={0} max={80} onChange={setGap} />
            <Slider label="Outer margin" value={margin} min={0} max={160} onChange={setMargin} />
            <Slider label="Corner radius" value={radius} min={0} max={120} onChange={setRadius} />
            <Slider label="Border" value={border} min={0} max={24} onChange={setBorder} />
            {border > 0 && (
              <Color label="Border color" value={borderColor} onChange={setBorderColor} />
            )}
            <Color label="Background color" value={bg} onChange={setBg} />
          </div>

          <ExportBar
            name="collage"
            format={format}
            setFormat={setFormat}
            onExport={exportCollage}
          />
        </aside>
      </div>
    </div>
  );
}
