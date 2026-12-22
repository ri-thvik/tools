import { load } from "./common.js";
import { image, blob, canvas, item, read, ocr, colors } from "./common";
export function cover(g, img, x, y, w, h, zoom = 1, dx = 0, dy = 0) {
  const k = Math.max(w / img.width, h / img.height) * zoom;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.drawImage(
    img,
    x + (w - img.width * k) / 2 + dx,
    y + (h - img.height * k) / 2 + dy,
    img.width * k,
    img.height * k,
  );
  g.restore();
}
const avg = (img) => {
  const ctx = canvas(1, 1).getContext("2d");
  ctx.drawImage(img, 0, 0, 1, 1);
  return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)];
};
function adjust(g, w, h, id, o) {
  const d = g.getImageData(0, 0, w, h),
    p = d.data,
    src = p.slice(),
    step = 256 / Math.max(2, o.Levels || 6),
    mix = o.Intensity / 100;
  for (let i = 0; i < p.length; i += 4) {
    let light = src[i] * 0.299 + src[i + 1] * 0.587 + src[i + 2] * 0.114;
    if (id === 24) {
      if (light > o.Threshold === (o.Mode === "Dark text")) p[i + 3] = 0;
      continue;
    }
    const noise = (Math.random() - 0.5) * 90;
    for (let k = 0; k < 3; k++) {
      const j = i + k,
        x = p[j];
      if (id === 25 && i >= w * 4 && i < p.length - w * 4 - 4)
        p[j] +=
          (o.Sharpness / 100) *
          (4 * x - src[j - 4] - src[j + 4] - src[j - 4 * w] - src[j + 4 * w]);
      if (id === 95)
        p[j] +=
          Number([o.Red, o.Green, o.Blue][k]) +
          [+o.Temperature, -o.Tint, -o.Temperature][k] +
          o.Highlights * (light / 255) ** 2 +
          o.Shadows * (1 - light / 255) ** 2;
      if (id === 96) p[j] = x + noise * mix;
      if (id === 100) p[j] = Math.round(x / step) * step;
      if (id === 99) {
        const edge =
          Math.abs(src[i] - src[i + 4]) + Math.abs(src[i] - src[i + w * 4]);
        p[j] =
          x * (1 - mix) +
          mix * (edge > o.Edge ? 0 : Math.round(x / step) * step);
      }
    }
  }
  g.putImageData(d, 0, 0);
}
export async function images(id, fs, o, s, status) {
  let f = fs[0],
    files = [],
    text,
    format = o.Format || "png";
  if (id === 19) return { text: await read(f) };
  if (id === 20) {
    const data = Uint8Array.from(atob(s.replace(/^data:[^,]+,/, "")), (x) =>
      x.charCodeAt(0),
    );
    f = new Blob([data]);
  }
  if (id === 27) return { text: await ocr(f, status) };
  const img = await image(f),
    W = img.width,
    H = img.height;
  let w = W,
    h = H;
  const mode = o.Mode,
    S = +o.Spacing || 0,
    vert = mode === "Vertical",
    list = [88, 110, 116].includes(id)
      ? await Promise.all(fs.map(image))
      : [img];
  if (id === 22 || id === 114) {
    let tags = await (
      await load("exifr")
    ).default
      .parse(f, { tiff: true, ifd0: true, jfif: true })
      .catch(() => null);
    text = JSON.stringify(
      {
        width: W,
        height: H,
        type: f.type,
        bytes: f.size,
        metadata: tags || "No readable metadata",
      },
      null,
      2,
    );
    if (id === 22) return { text };
  }
  if (id === 14) {
    w = +o.Width;
    h = mode === "Keep ratio" ? Math.round((w * H) / W) : +o.Height;
  }
  if (id === 17 && +mode % 180) [w, h] = [h, w];
  if (id === 94) {
    w *= +mode;
    h *= +mode;
  }
  if (id === 98) {
    if (mode === "Horizontal") w = 2 * W + S;
    else h = 2 * H + S;
  }
  if (id === 107 && mode === "Outer") {
    w += 2 * o.Border;
    h += 2 * o.Border;
  }
  if (id === 88) {
    w = +o.Columns * 260;
    h = Math.ceil(list.length / o.Columns) * 210;
  }
  if (id === 110) {
    const widths = list.map((i) =>
        o.Resize > 0
          ? vert
            ? +o.Resize
            : Math.round((i.width * o.Resize) / i.height)
          : i.width,
      ),
      heights = list.map((i) =>
        o.Resize > 0
          ? vert
            ? Math.round((i.height * o.Resize) / i.width)
            : +o.Resize
          : i.height,
      );
    w = vert
      ? Math.max(...widths)
      : widths.reduce((a, b) => a + b) + S * (list.length - 1);
    h = vert
      ? heights.reduce((a, b) => a + b) + S * (list.length - 1)
      : Math.max(...heights);
    o = { ...o, widths, heights };
  }
  if (id === 113) {
    [w, h] =
      mode === "US 2 × 2 in"
        ? [600, 600]
        : mode === "Canada 50 × 70 mm"
          ? [591, 827]
          : [413, 531];
  }
  const c = canvas(w, h),
    g = c.getContext("2d");
  g.imageSmoothingQuality = "high";
  if (format === "jpg" || [88, 110, 113].includes(id)) {
    g.fillStyle = o.Background || "#ffffff";
    g.fillRect(0, 0, w, h);
  }
  const draw = () => g.drawImage(img, 0, 0, w, h);
  if (id === 94 && o.Engine === "ESRGAN Slim") {
    await (await import("./upscale.js")).upscale(img, g, +mode, status);
  } else if (id === 17) {
    g.translate(w / 2, h / 2);
    g.rotate((+mode * Math.PI) / 180);
    g.scale(o.Flip === "Horizontal" ? -1 : 1, o.Flip === "Vertical" ? -1 : 1);
    g.drawImage(img, -W / 2, -H / 2);
  } else if ([95, 25].includes(id)) {
    g.filter = `brightness(${o.Brightness}%) contrast(${o.Contrast}%) saturate(${o.Saturation}%)`;
    draw();
    adjust(g, w, h, id, o);
  } else if (id === 96) {
    draw();
    const looks = [
      "grayscale(1) contrast(2)",
      "sepia(1)",
      "sepia(.45) contrast(.85)",
      "grayscale(1)",
      "contrast(1.3) saturate(.7) hue-rotate(15deg)",
      "hue-rotate(-35deg) contrast(1.3)",
      "none",
      "sepia(.4) saturate(1.5)",
      "hue-rotate(28deg)",
      "contrast(1.8)",
      "blur(6px) brightness(1.3)",
    ];
    if (mode === "Film grain") adjust(g, w, h, id, o);
    else {
      g.globalAlpha = o.Intensity / 100;
      g.filter =
        looks[
          [
            "Black and white",
            "Sepia",
            "Vintage",
            "Grayscale",
            "Cinematic",
            "Retro",
            "Film grain",
            "Warm",
            "Cool",
            "High contrast",
            "Soft glow",
          ].indexOf(mode)
        ];
      draw();
    }
  } else if (id === 88 || id === 110) {
    let pos = 0;
    list.forEach((i, j) => {
      if (id === 88)
        cover(
          g,
          i,
          (j % o.Columns) * 260 + 5,
          Math.floor(j / o.Columns) * 210 + 5,
          250,
          200,
        );
      else {
        const x = o.widths[j],
          y = o.heights[j],
          k = o.Align === "Start" ? 0 : o.Align === "End" ? 1 : 0.5;
        g.drawImage(
          i,
          vert ? (w - x) * k : pos,
          vert ? pos : (h - y) * k,
          x,
          y,
        );
        pos += S + (vert ? y : x);
      }
    });
  } else if (id === 98) {
    g.drawImage(img, 0, 0);
    const r = canvas(W, H),
      a = r.getContext("2d"),
      side = mode === "Horizontal";
    a.save();
    a.translate(side ? W : 0, side ? 0 : H);
    a.scale(side ? -1 : 1, side ? 1 : -1);
    a.drawImage(img, 0, 0);
    a.restore();
    const grad = a.createLinearGradient(0, 0, side ? W : 0, side ? 0 : H);
    grad.addColorStop(0, "black");
    grad.addColorStop(1, `rgba(0,0,0,${1 - o.Fade / 100})`);
    a.globalCompositeOperation = "destination-in";
    a.fillStyle = grad;
    a.fillRect(0, 0, W, H);
    g.globalAlpha = o.Opacity / 100;
    if (mode === "Water")
      for (let y = 0; y < H; y++)
        g.drawImage(r, 0, y, W, 1, Math.sin(y * 0.3) * 5, H + S + y, W, 1);
    else g.drawImage(r, side ? W + S : 0, side ? 0 : H + S);
  } else if (id === 100) {
    const n = Math.max(1, +o.Pixel),
      r = canvas(Math.ceil(w / n), Math.ceil(h / n));
    r.getContext("2d").drawImage(img, 0, 0, r.width, r.height);
    g.imageSmoothingEnabled = false;
    g.drawImage(r, 0, 0, w, h);
    adjust(g, w, h, id, o);
    if (mode === "Grid") {
      g.fillStyle = "#0004";
      for (let x = 0; x < w; x += w / r.width) g.fillRect(x, 0, 1, h);
      for (let y = 0; y < h; y += h / r.height) g.fillRect(0, y, w, 1);
    }
  } else if (id === 107 || id === 108) {
    g.beginPath();
    g.roundRect(
      0,
      0,
      w,
      h,
      id === 107 ? +o.Radius : [+o.TL, +o.TR, +o.BR, +o.BL],
    );
    g.clip();
    if (id === 108) draw();
    else {
      let b = +o.Border;
      const pad = mode === "Outer" ? b : 0;
      g.drawImage(img, pad, pad);
      g.strokeStyle = o.Color;
      g.lineWidth = b * 2;
      if (o.Style === "Dashed") g.setLineDash([3 * b, 2 * b]);
      g.stroke();
    }
  } else if (id === 109 || id === 111) {
    const rows = +o.Rows,
      cols = +o.Columns;
    if (
      id === 109 &&
      (rows * cols > 400 || rows > h || cols > w || rows < 1 || cols < 1)
    )
      throw Error("Choose up to 400 nonempty tiles");
    for (const [i, n] of (id === 111
      ? [16, 32, 48, 64, 128, 180, 192, 512]
      : Array.from({ length: rows * cols })
    ).entries()) {
      const x = Math.round(((i % cols) * w) / cols),
        y = Math.round((Math.floor(i / cols) * h) / rows),
        tw = n || Math.round((((i % cols) + 1) * w) / cols) - x,
        th = n || Math.round(((Math.floor(i / cols) + 1) * h) / rows) - y,
        r = canvas(tw, th);
      if (n) r.getContext("2d").drawImage(img, 0, 0, n, n);
      else r.getContext("2d").drawImage(img, x, y, tw, th, 0, 0, tw, th);
      files.push(
        item(n ? `favicon-${n}.png` : `tile-${i + 1}.png`, await blob(r)),
      );
    }
    if (id === 111) {
      const data = files[1].data,
        header = new DataView(new ArrayBuffer(22));
      header.setUint16(2, 1, true);
      header.setUint16(4, 1, true);
      header.setUint8(6, 32);
      header.setUint8(7, 32);
      header.setUint16(10, 1, true);
      header.setUint16(12, 32, true);
      header.setUint32(14, data.size, true);
      header.setUint32(18, 22, true);
      files.push(
        item(
          "favicon.ico",
          new Blob([header.buffer, data], { type: "application/octet-stream" }),
        ),
      );
    }
    return {
      files,
      text:
        id === 111
          ? '<link rel="icon" href="favicon-32.png" sizes="32x32">'
          : undefined,
    };
  } else if (id === 112) {
    const a = canvas(160, 160).getContext("2d");
    a.drawImage(img, 0, 0, 160, 160);
    const p = a.getImageData(0, 0, 160, 160).data,
      bins = {};
    for (let i = 0; i < p.length; i += 4) {
      if (!p[i + 3]) continue;
      const key = [p[i] >> 5, p[i + 1] >> 5, p[i + 2] >> 5].join();
      let b = (bins[key] ||= [0, 0, 0, 0]);
      for (let j = 0; j < 3; j++) b[j] += p[i + j];
      b[3]++;
    }
    const palette = await Promise.all(
      Object.values(bins)
        .sort((a, b) => b[3] - a[3])
        .slice(0, +mode)
        .map((b) => colors(b.slice(0, 3).map((v) => Math.round(v / b[3])))),
    );
    return { palette, text: palette.join("\n") };
  } else if (id === 113) {
    cover(g, img, 0, 0, w, h, o.Zoom / 100, +o.X, +o.Y);
    if (o.Sheet === "4 × 6 inches") {
      const sheet = canvas(1200, 1800),
        ctx = sheet.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, 1200, 1800);
      for (let y = 0; y + h <= 1800; y += h)
        for (let x = 0; x + w <= 1200; x += w) ctx.drawImage(c, x, y);
      return {
        files: [
          item(
            "sheet.png",
            await (
              await load("changedpi")
            ).default.changeDpiBlob(await blob(sheet), 300),
          ),
        ],
      };
    }
  } else if (id === 116) {
    const tiles = list.slice(1).map((i) => [i, avg(i)]),
      n = Math.max(4, +o.Tile),
      a = canvas(Math.ceil(w / n), Math.ceil(h / n)).getContext("2d");
    if (a.canvas.width * a.canvas.height * tiles.length > 4e6)
      throw Error("Increase tile size");
    a.drawImage(img, 0, 0, a.canvas.width, a.canvas.height);
    const data = a.getImageData(0, 0, a.canvas.width, a.canvas.height).data;
    let j = 0;
    for (let y = 0; y < h; y += n)
      for (let x = 0; x < w; x += n) {
        let best,
          dist = Infinity;
        for (const [tile, col] of tiles) {
          const d = col.reduce((sum, v, k) => sum + (v - data[j + k]) ** 2, 0);
          if (d < dist) {
            best = tile;
            dist = d;
          }
        }
        cover(g, best, x, y, n, n);
        j += 4;
      }
    g.globalAlpha = 0.25;
    draw();
  } else {
    draw();
    if (id === 24 || id === 99) adjust(g, w, h, id, o);
    if (id === 18) {
      g.font = `bold ${o.Size}px sans-serif`;
      g.fillStyle = o.Color;
      g.globalAlpha = o.Opacity / 100;
      g.fillText(o.Text, +o.X, +o.Y);
    }
  }
  let data = await blob(c, format, (+o.Quality || 85) / 100);
  if (id === 114 || id === 113)
    data = await (
      await load("changedpi")
    ).default.changeDpiBlob(data, +o.DPI || 300);
  return {
    text,
    files: [
      item(`${f.name?.split(".")[0] || "image"}-${w}x${h}.${format}`, data),
    ],
  };
}
