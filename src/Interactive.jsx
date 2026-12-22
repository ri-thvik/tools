import { load } from "./common.js";
import { useState, useRef, useEffect } from "react";
import { canvas, image, colors, save, blob } from "./common";
import { cover } from "./images";
function project(img, points) {
  const [[a, b], [c, d], [e, f], [g, h]] = points;
  const W = Math.round(Math.hypot(c - a, d - b)),
    H = Math.round(Math.hypot(g - a, h - b)),
    out = canvas(W, H),
    ctx = out.getContext("2d"),
    pixels = ctx.createImageData(W, H),
    source = canvas(img.width, img.height).getContext("2d");
  source.drawImage(img, 0, 0);
  const src = source.getImageData(0, 0, img.width, img.height).data,
    dx = c - e,
    dy = d - f,
    ex = g - e,
    ey = h - f,
    sx = a - c + e - g,
    sy = b - d + f - h,
    det = dx * ey - ex * dy;
  if (!det) throw Error("Corners overlap");
  const u = (sx * ey - ex * sy) / det,
    v = (dx * sy - sx * dy) / det;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = x / W,
        j = y / H,
        k = u * i + v * j + 1,
        X = Math.floor(((c - a + u * c) * i + (g - a + v * g) * j + a) / k),
        Y = Math.floor(((d - b + u * d) * i + (h - b + v * h) * j + b) / k),
        s = (Y * img.width + X) * 4;
      for (let n = 0; n < 4; n++) pixels.data[(y * W + x) * 4 + n] = src[s + n];
    }
  ctx.putImageData(pixels, 0, 0);
  return out;
}
const presets = {
  "Cinematic Poster": {
    Font: "Impact",
    Size: 16,
    Spacing: 4,
    Shadow: 10,
    Y: 42,
  },
  "Magazine Cover": { Font: "Georgia", Size: 18, Y: 18 },
  "Editorial Typography": { Font: "Times New Roman", Italic: true, Y: 35 },
  "Minimal Design": { Font: "Arial", Bold: false, Size: 8, Spacing: 8 },
  "Social Media Design": { Gradient: true, Size: 18, Rotation: -8 },
};
export function compose(c, img, mask, bg, o, id) {
  const w = img.width,
    h = img.height,
    g = c.getContext("2d");
  c.width = w;
  c.height = h;
  const grad = g.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, o.Color);
  grad.addColorStop(1, o.Second);
  if (id === 90) {
    g.drawImage(img, 0, 0);
    g.save();
    g.translate((w * o.X) / 100, (h * o.Y) / 100);
    g.rotate((o.Rotation * Math.PI) / 180);
    g.font = `${o.Italic ? "italic " : ""}${o.Bold ? "bold " : ""}${(w * o.Size) / 100}px ${o.Font}`;
    g.letterSpacing = o.Spacing + "px";
    g.textAlign = o.Align;
    g.textBaseline = "middle";
    g.globalAlpha = o.Opacity / 100;
    g.shadowColor = "black";
    g.shadowBlur = +o.Shadow;
    g.fillStyle = o.Gradient ? grad : o.Color;
    g.lineWidth = +o.Outline;
    g.strokeStyle = o.Second;
    o.Text.split("\n").forEach((line, i) => {
      let y = (i * w * o.Size * o.Leading) / 10000;
      if (+o.Outline) g.strokeText(line, 0, y);
      g.fillText(line, 0, y);
    });
    g.restore();
  }
  if (id === 91 || id === 92) {
    g.save();
    g.filter = `blur(${o.Blur}px)`;
    if (id === 92) {
      g.save();
      g.filter = "none";
      g.drawImage(img, 0, 0);
      g.restore();
      cover(g, img, 0, 0, w, h, 1.1);
    } else if (bg)
      cover(
        g,
        bg,
        0,
        0,
        w,
        h,
        o.Scale / 100,
        (w * (o.X - 50)) / 100,
        (h * (o.Y - 50)) / 100,
      );
    else {
      g.fillStyle = o.Gradient ? grad : o.Color;
      g.fillRect(0, 0, w, h);
    }
    g.restore();
  }
  const layer = canvas(w, h),
    l = layer.getContext("2d");
  l.drawImage(img, 0, 0);
  l.globalCompositeOperation = "destination-in";
  l.filter = `blur(${Math.max(0, o.Softness)}px)`;
  l.drawImage(mask, 0, 0);
  const threshold = Math.min(120, Math.max(0, +o.Threshold));
  if (threshold) {
    const pixels = l.getImageData(0, 0, w, h);
    for (let i = 3; i < pixels.data.length; i += 4) {
      pixels.data[i] =
        ((pixels.data[i] - threshold) * 255) / (255 - 2 * threshold);
    }
    l.putImageData(pixels, 0, 0);
  }
  g.drawImage(layer, 0, 0);
}
export default function Interactive({ file, id }) {
  const ref = useRef(),
    mask = useRef(),
    pointer = useRef(null),
    undo = useRef([]),
    redo = useRef([]),
    source = useRef(),
    [img, I] = useState(),
    [bg, B] = useState(),
    [ready, R] = useState(false),
    [before, V] = useState(false),
    [output, U] = useState(),
    [status, S] = useState(""),
    [error, E] = useState(""),
    [busy, P] = useState(false),
    [points, H] = useState([]),
    [o, O] = useState({
      Text: "EXPLORE",
      Color: id === 91 ? "#ff8344" : "#ffffff",
      Second: "#ff4422",
      Gradient: false,
      Font: "Arial",
      Size: 16,
      Spacing: 1,
      Leading: 105,
      Align: "center",
      Bold: true,
      Italic: false,
      X: 50,
      Y: id === 91 ? 50 : 40,
      Rotation: 0,
      Opacity: 100,
      Shadow: 0,
      Outline: 0,
      Scale: 100,
      Blur: id === 92 ? 18 : 0,
      Softness: 1,
      Threshold: 8,
      Brush: 40,
      Mode: id === 93 ? "Set source" : "Erase",
      Aspect: "Free",
      Format: "png",
    });
  const ai = [23, 90, 91, 92].includes(id),
    crop = id === 16 || id === 97;
  useEffect(() => {
    image(file)
      .then((i) => {
        mask.current = canvas(i.width, i.height);
        if (id === 93) mask.current.getContext("2d").drawImage(i, 0, 0);
        H([
          [0, 0],
          [i.width, 0],
          [i.width, i.height],
          [0, i.height],
        ]);
        I(i);
      })
      .catch((e) => E(e.message));
  }, [file]);
  function draw() {
    if (!img || !ref.current) return;
    const c = ref.current,
      w = img.width,
      h = img.height;
    const g = c.getContext("2d");
    c.width = w;
    c.height = h;
    if (before) g.drawImage(img, 0, 0);
    else if (output) {
      c.width = output.width;
      c.height = output.height;
      g.drawImage(output, 0, 0);
    } else if (ai && ready) compose(c, img, mask.current, bg, o, id);
    else if (id === 93) g.drawImage(mask.current, 0, 0);
    else {
      g.drawImage(img, 0, 0);
      if (crop) {
        g.beginPath();
        points.forEach(([x, y]) => g.lineTo(x, y));
        g.closePath();
        g.strokeStyle = "#ff7722";
        g.lineWidth = Math.max(2, w / 300);
        g.stroke();
        for (const [x, y] of points) {
          g.beginPath();
          g.arc(x, y, Math.max(7, w / 55), 0, 7);
          g.fillStyle = "white";
          g.fill();
          g.stroke();
        }
      }
    }
  }
  useEffect(draw, [img, o, bg, before, points, ready, output]);
  async function segment() {
    P(true);
    S("Loading local ISNet model (~40 MB)…");
    E("");
    try {
      const { removeBackground } = await load("@imgly/background-removal");
      const result = await removeBackground(file, {
        model: "isnet_quint8",
        device: "cpu",
        progress: (k, n, t) =>
          S(k + " " + (t ? Math.floor((n * 100) / t) + "%" : n)),
      });
      const cut = await image(result);
      mask.current.width = img.width;
      mask.current.getContext("2d").drawImage(cut, 0, 0, img.width, img.height);
      undo.current = [];
      R(true);
      V(false);
      S("Subject mask ready");
      draw();
    } catch (e) {
      E(
        "Segmentation unavailable: " +
          e.message +
          ". Retry or paint a mask manually.",
      );
      S("");
    } finally {
      P(false);
    }
  }
  function snapshot() {
    return mask.current
      .getContext("2d")
      .getImageData(0, 0, img.width, img.height);
  }
  function history(a, b) {
    if (a.length) {
      b.push(snapshot());
      mask.current.getContext("2d").putImageData(a.pop(), 0, 0);
      draw();
    }
  }
  function paint(e, start) {
    if (!img || before || output || (!start && pointer.current === null))
      return;
    const c = ref.current,
      r = c.getBoundingClientRect(),
      w = c.width,
      h = c.height,
      x = Math.min(w, Math.max(0, ((e.clientX - r.left) * w) / r.width)),
      y = Math.min(h, Math.max(0, ((e.clientY - r.top) * h) / r.height));
    if (start) {
      c.setPointerCapture(e.pointerId);
      pointer.current = {
        x,
        y,
        index: points
          .map(([a, b], i) => [Math.hypot(a - x, b - y), i])
          .sort((a, b) => a[0] - b[0])[0][1],
      };
    }
    if (id === 21) {
      colors(
        Array.from(
          c
            .getContext("2d")
            .getImageData(Math.min(w - 1, x), Math.min(h - 1, y), 1, 1)
            .data.slice(0, 3),
        ),
      ).then(S);
      return;
    }
    if (crop) {
      const i = pointer.current.index;
      if (id === 97) H(points.map((p, j) => (j === i ? [x, y] : p)));
      else {
        let [a, b] = points[(i + 2) % 4],
          dx = x - a,
          dy = y - b;
        if (o.Aspect !== "Free") {
          const ratio = +o.Aspect.split(":")[0] / +o.Aspect.split(":")[1];
          dx =
            Math.sign(dx) *
            Math.min(Math.abs(dx), (dy < 0 ? b : h - b) * ratio);
          dy = ((dy < 0 ? -1 : 1) * Math.abs(dx)) / ratio;
        }
        H([
          [Math.min(a, a + dx), Math.min(b, b + dy)],
          [Math.max(a, a + dx), Math.min(b, b + dy)],
          [Math.max(a, a + dx), Math.max(b, b + dy)],
          [Math.min(a, a + dx), Math.max(b, b + dy)],
        ]);
      }
      return;
    }
    if (ai && !ready) return;
    if (o.Mode === "Set source") {
      source.current = [x, y];
      S(`Source set at ${Math.round(x)}, ${Math.round(y)}`);
      O({ ...o, Mode: "Clone" });
      pointer.current = null;
      return;
    }
    if (start) {
      if (
        undo.current.length >=
        Math.min(15, Math.max(1, Math.floor(60000000 / (w * h * 4))))
      )
        undo.current.shift();
      undo.current.push(snapshot());
      redo.current = [];
    }
    const g = mask.current.getContext("2d");
    g.save();
    g.beginPath();
    g.arc(x, y, Math.max(0.5, +o.Brush / 2), 0, 7);
    g.clip();
    if (id === 93) {
      if (o.Mode === "Restore") g.drawImage(img, 0, 0);
      else if (source.current)
        g.drawImage(
          img,
          pointer.current.x - source.current[0],
          pointer.current.y - source.current[1],
        );
      else E("Choose Set source first.");
    } else if (o.Mode === "Erase") g.clearRect(0, 0, w, h);
    else g.fillRect(0, 0, w, h);
    g.restore();
    draw();
  }
  function fields(names) {
    return names.map((k) => {
      const val = o[k],
        opts = {
          Mode:
            id === 93
              ? ["Set source", "Clone", "Restore"]
              : ["Erase", "Restore"],
          Font: ["Arial", "Impact", "Georgia", "Times New Roman", "monospace"],
          Aspect: ["Free", "1:1", "4:3", "16:9", "9:16"],
          Align: ["left", "center", "right"],
          Format: id === 23 ? ["png"] : ["png", "jpg"],
        }[k],
        prop = {
          value: val,
          onChange: (e) =>
            O({
              ...o,
              [k]:
                e.target.type === "checkbox"
                  ? e.target.checked
                  : e.target.value,
            }),
        };
      return (
        <label key={k}>
          {k}
          {opts ? (
            <select {...prop}>
              {opts.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          ) : typeof val === "boolean" ? (
            <input type="checkbox" checked={val} onChange={prop.onChange} />
          ) : k === "Text" ? (
            <textarea {...prop} />
          ) : (
            <input
              type={["Color", "Second"].includes(k) ? "color" : "number"}
              {...prop}
            />
          )}
        </label>
      );
    });
  }
  return (
    <>
      {img && (
        <small>
          {img.width} × {img.height} ·{" "}
          {ai
            ? `Download local model weights to detect the subject, or paint the foreground manually. CPU / WASM mode · ${"gpu" in navigator ? "WebGPU API detected" : "WebGPU unavailable"}.`
            : crop
              ? "Drag corners to select the area, then preview."
              : id === 93
                ? "Manual cloning: click a source point, then paint over the object."
                : "Select a pixel for HEX, RGB and HSL."}
        </small>
      )}
      {ai && (
        <div className="row">
          <button className="primary" disabled={busy || !img} onClick={segment}>
            Detect subject
          </button>
          <button
            disabled={!img || busy}
            onClick={() => {
              mask.current.width = img.width;
              R(true);
              O({ ...o, Mode: "Restore" });
              S("Restore brush adds foreground pixels.");
            }}
          >
            Manual mask
          </button>
        </div>
      )}
      {status && <p>{status}</p>}
      {error && <p className="err">{error}</p>}
      <canvas
        className="preview"
        ref={ref}
        onPointerDown={(e) => paint(e, true)}
        onPointerMove={(e) => paint(e, false)}
        onPointerUp={() => (pointer.current = null)}
        onPointerCancel={() => (pointer.current = null)}
      />
      <div className="row">
        {id === 16 && fields(["Aspect"])}
        {crop && (
          <button
            onClick={() => {
              try {
                U(output ? null : project(img, points));
                E("");
              } catch (e) {
                E(e.message);
              }
            }}
          >
            {output ? "Adjust corners" : "Preview selection"}
          </button>
        )}
        {(ready || id === 93) && (
          <>
            {fields([
              "Mode",
              "Brush",
              ...(ai ? ["Softness", "Threshold"] : []),
            ])}
            <button onClick={() => history(undo.current, redo.current)}>
              Undo
            </button>
            <button onClick={() => history(redo.current, undo.current)}>
              Redo
            </button>
            <button
              onClick={() => {
                mask.current.width = img.width;
                if (id === 93)
                  mask.current.getContext("2d").drawImage(img, 0, 0);
                draw();
              }}
            >
              Clear edits
            </button>
          </>
        )}
        {id === 90 && ready && (
          <>
            <select
              defaultValue=""
              onChange={(e) => O({ ...o, ...presets[e.target.value] })}
            >
              <option value="" disabled>
                Preset
              </option>
              {Object.keys(presets).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            {fields([
              "Text",
              "Font",
              "Size",
              "X",
              "Y",
              "Color",
              "Second",
              "Gradient",
              "Bold",
              "Italic",
              "Align",
              "Spacing",
              "Leading",
              "Rotation",
              "Opacity",
              "Shadow",
              "Outline",
            ])}
          </>
        )}
        {id === 91 && ready && (
          <>
            <label>
              Background photo
              <input
                type="file"
                accept="image/*"
                onChange={(e) =>
                  image(e.target.files[0])
                    .then(B)
                    .catch((e) => E(e.message))
                }
              />
            </label>
            {bg && (
              <button onClick={() => B(null)}>Remove background photo</button>
            )}
            {fields(["Color", "Second", "Gradient", "Scale", "X", "Y", "Blur"])}
          </>
        )}
        {id === 92 && ready && fields(["Blur"])}
      </div>
      {(ready || output || id === 93) && (
        <div className="row">
          <button onClick={() => V(!before)}>
            {before ? "After" : "Before"}
          </button>
          {fields(["Format"])}
          <button
            className="primary"
            disabled={before}
            onClick={async () => {
              try {
                save(await blob(ref.current, o.Format), "edited." + o.Format);
              } catch (e) {
                E(e.message);
              }
            }}
          >
            Download
          </button>
        </div>
      )}
      {id === 21 && status && (
        <button onClick={() => save(new Blob([status]), "color.txt")}>
          Download colors
        </button>
      )}
    </>
  );
}
