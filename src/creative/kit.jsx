import { useEffect, useRef, useState } from "react";
import { save } from "../common";

export const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

/* ---------------------------------------------------------------- history */
export function useHistory(initial) {
  const [h, setH] = useState({ stack: [initial], index: 0 });
  const pending = useRef(null);
  const value = h.stack[h.index];
  const set = (updater, record = true) =>
    setH(({ stack, index }) => {
      const current = stack[index];
      const next = typeof updater === "function" ? updater(current) : updater;
      if (next === current) return { stack, index };
      if (!record) {
        const copy = stack.slice();
        copy[index] = next;
        return { stack: copy, index };
      }
      const trimmed = [...stack.slice(0, index + 1), next].slice(-40);
      return { stack: trimmed, index: trimmed.length - 1 };
    });
  const undo = () =>
    setH((s) => (s.index > 0 ? { ...s, index: s.index - 1 } : s));
  const redo = () =>
    setH((s) =>
      s.index < s.stack.length - 1 ? { ...s, index: s.index + 1 } : s,
    );
  const reset = (v) => setH({ stack: [v], index: 0 });
  // Gesture support: begin() remembers the state before a live drag, end()
  // commits it as one undoable step.
  const begin = () =>
    setH((s) => {
      pending.current = s.stack[s.index];
      return s;
    });
  const end = () =>
    setH(({ stack, index }) => {
      if (pending.current == null) return { stack, index };
      const before = pending.current;
      pending.current = null;
      if (before === stack[index]) return { stack, index };
      const trimmed = [
        ...stack.slice(0, index),
        before,
        stack[index],
      ].slice(-40);
      return { stack: trimmed, index: trimmed.length - 1 };
    });
  return {
    value,
    set,
    undo,
    redo,
    reset,
    begin,
    end,
    canUndo: h.index > 0,
    canRedo: h.index < h.stack.length - 1,
  };
}

/* ----------------------------------------------------------------- images */
export function loadImage(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(Error("Choose an image"));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (img.width * img.height > 32000000)
        reject(Error("Image exceeds 32 megapixels"));
      else resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(Error("Could not read that image"));
    };
    img.src = url;
  });
}

export function useImageFile() {
  const [image, setImage] = useState(null);
  const [error, setError] = useState("");
  async function open(file) {
    try {
      setError("");
      setImage(await loadImage(file));
    } catch (e) {
      setError(e.message);
    }
  }
  return { image, setImage, error, setError, open };
}

/* --------------------------------------------------------------- drawing */
export function drawCover(g, img, x, y, w, h, zoom = 1, ox = 0.5, oy = 0.5) {
  if (!img) return;
  const scale = Math.max(w / img.width, h / img.height) * zoom;
  const dw = img.width * scale,
    dh = img.height * scale;
  g.drawImage(
    img,
    x + (w - dw) * ox,
    y + (h - dh) * oy,
    dw,
    dh,
  );
}

export function path(g, x, y, w, h, r = 0) {
  const radius = Math.min(r, w / 2, h / 2);
  g.beginPath();
  if (typeof g.roundRect === "function")
    g.roundRect(x, y, w, h, radius);
  else {
    g.moveTo(x + radius, y);
    g.arcTo(x + w, y, x + w, y + h, radius);
    g.arcTo(x + w, y + h, x, y + h, radius);
    g.arcTo(x, y + h, x, y, radius);
    g.arcTo(x, y, x + w, y, radius);
    g.closePath();
  }
}

export function wrap(g, text, maxWidth) {
  const lines = [];
  for (const paragraph of String(text).split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const test = line ? line + " " + word : word;
      if (line && g.measureText(test).width > maxWidth) {
        lines.push(line);
        line = word;
      } else line = test;
    }
    lines.push(line);
  }
  return lines;
}

export function drawTextLines(g, lines, x, y, lineHeight, draw) {
  lines.forEach((line, i) => draw(line, x, y + i * lineHeight));
}

/* ----------------------------------------------------------------- export */
export async function downloadCanvas(c, name, format = "png", quality = 0.92) {
  let source = c;
  if (format === "jpg") {
    source = document.createElement("canvas");
    source.width = c.width;
    source.height = c.height;
    const g = source.getContext("2d");
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(c, 0, 0);
  }
  const blob = await new Promise((resolve, reject) =>
    source.toBlob(
      (b) => (b ? resolve(b) : reject(Error("Export failed"))),
      format === "jpg" ? "image/jpeg" : `image/${format}`,
      quality,
    ),
  );
  save(blob, `${name}.${format}`);
}

/* ------------------------------------------------------------ UI pieces */
export function Field({ label, children, wide = false }) {
  return (
    <label className={wide ? "wide" : ""}>
      {label}
      {children}
    </label>
  );
}

export function Num({ label, value, onChange, min, max, step = 1 }) {
  return (
    <Field label={label}>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </Field>
  );
}

export function Slider({ label, value, onChange, min = 0, max = 100, step = 1 }) {
  return (
    <Field label={`${label} · ${value}`}>
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </Field>
  );
}

export function Color({ label, value, onChange }) {
  return (
    <Field label={label}>
      <input
        type="color"
        value={value || "#000000"}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}

export function Select({ label, value, options, onChange }) {
  return (
    <Field label={label}>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => {
          const [v, l] = Array.isArray(o) ? o : [o, o];
          return (
            <option key={v} value={v}>
              {l}
            </option>
          );
        })}
      </select>
    </Field>
  );
}

export function Upload({
  label,
  accept = "image/png,image/jpeg,image/webp",
  multiple = false,
  onFiles,
  small = false,
}) {
  return (
    <label className="drop" style={small ? { padding: 12 } : undefined}>
      {label}
      <input
        type="file"
        hidden
        accept={accept}
        multiple={multiple}
        onChange={(e) => {
          if (e.target.files.length) onFiles([...e.target.files]);
          e.target.value = "";
        }}
      />
    </label>
  );
}

export function Err({ children }) {
  return children ? (
    <p className="err" role="alert">
      {children}
    </p>
  ) : null;
}

export function Empty({ children, icon }) {
  return (
    <div className="c-empty">
      <span className="tile orange">{icon}</span>
      <p>{children}</p>
    </div>
  );
}

export function Toolbar({ children }) {
  return <div className="c-toolbar">{children}</div>;
}

export function ExportBar({
  name,
  format,
  setFormat,
  formats = ["png", "jpg", "webp"],
  onExport,
  disabled,
  extra,
}) {
  return (
    <div className="c-export">
      <select value={format} onChange={(e) => setFormat(e.target.value)}>
        {formats.map((f) => (
          <option key={f}>{f}</option>
        ))}
      </select>
      <button className="primary" onClick={onExport} disabled={disabled}>
        Export
      </button>
      {extra}
      <small>Saved as {name}.{format}</small>
    </div>
  );
}
