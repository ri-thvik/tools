import { useEffect, useRef, useState } from "react";
import {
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
  Num,
  Err,
  downloadCanvas,
} from "./kit";

const PLATFORMS = {
  "Instagram post": [1080, 1080],
  "Instagram portrait": [1080, 1350],
  "Instagram story": [1080, 1920],
  "X / Twitter post": [1600, 900],
  "X / Twitter header": [1500, 500],
  "LinkedIn post": [1200, 627],
  "LinkedIn banner": [1584, 396],
  "YouTube thumbnail": [1280, 720],
  "YouTube banner": [2560, 1440],
  "Facebook post": [1200, 630],
  Custom: [1200, 630],
};

export default function SocialPostMaker() {
  const [platform, setPlatform] = useState("Instagram post");
  const [custom, setCustom] = useState({ w: 1200, h: 630 });
  const [bgMode, setBgMode] = useState("Gradient");
  const [color1, setColor1] = useState("#ff782f");
  const [color2, setColor2] = useState("#5b2a86");
  const [angle, setAngle] = useState(135);
  const [bgImage, setBgImage] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [photoScale, setPhotoScale] = useState(100);
  const [photoX, setPhotoX] = useState(50);
  const [photoY, setPhotoY] = useState(50);
  const [photoOpacity, setPhotoOpacity] = useState(100);
  const [headline, setHeadline] = useState("Make something great");
  const [subline, setSubline] = useState("A short supporting line for context.");
  const [handle, setHandle] = useState("@toolbox");
  const [textColor, setTextColor] = useState("#ffffff");
  const [size, setSize] = useState(64);
  const [align, setAlign] = useState("left");
  const [textY, setTextY] = useState(58);
  const [overlay, setOverlay] = useState(25);
  const [format, setFormat] = useState("png");
  const [error, setError] = useState("");
  const ref = useRef();

  const [w, h] = platform === "Custom" ? [custom.w, custom.h] : PLATFORMS[platform];

  function paint(g, width, height) {
    g.clearRect(0, 0, width, height);
    if (bgMode === "Solid") {
      g.fillStyle = color1;
      g.fillRect(0, 0, width, height);
    } else if (bgMode === "Gradient") {
      const rad = (angle * Math.PI) / 180;
      const x = Math.cos(rad),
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
    } else if (bgImage) drawCover(g, bgImage, 0, 0, width, height);
    else {
      g.fillStyle = color1;
      g.fillRect(0, 0, width, height);
    }

    if (photo) {
      g.save();
      g.globalAlpha = photoOpacity / 100;
      const scale = Math.max(width / photo.width, height / photo.height) * (photoScale / 100);
      const dw = photo.width * scale,
        dh = photo.height * scale;
      g.drawImage(
        photo,
        (width - dw) * (photoX / 100),
        (height - dh) * (photoY / 100),
        dw,
        dh,
      );
      g.restore();
    }
    if (overlay > 0) {
      const shade = g.createLinearGradient(0, 0, 0, height);
      shade.addColorStop(0, `rgba(0,0,0,${overlay / 400})`);
      shade.addColorStop(0.4, `rgba(0,0,0,${overlay / 300})`);
      shade.addColorStop(1, `rgba(0,0,0,${overlay / 100})`);
      g.fillStyle = shade;
      g.fillRect(0, 0, width, height);
    }

    const pad = width * 0.07;
    const x = align === "left" ? pad : align === "right" ? width - pad : width / 2;
    const y = height * (textY / 100);
    g.textAlign = align;
    g.textBaseline = "top";
    let after = y;
    if (headline.trim()) {
      g.font = `800 ${(size / 100) * width}px Inter, Arial, sans-serif`;
      const lh = (size / 100) * width * 1.08;
      const lines = wrap(g, headline, width * 0.86).slice(0, 4);
      lines.forEach((lineText, i) => {
        g.fillStyle = "rgba(0,0,0,.28)";
        g.fillText(lineText, x + 3, y + 3 + i * lh);
        g.fillStyle = textColor;
        g.fillText(lineText, x, y + i * lh);
      });
      after = y + lines.length * lh + width * 0.02;
    }
    if (subline.trim()) {
      g.font = `500 ${Math.round((size / 100) * width * 0.32)}px Inter, Arial, sans-serif`;
      g.fillStyle = "rgba(255,255,255,.84)";
      wrap(g, subline, width * 0.78)
        .slice(0, 3)
        .forEach((lineText, i) =>
          g.fillText(lineText, x, after + i * (size / 100) * width * 0.42),
        );
    }
    if (handle.trim()) {
      g.font = `600 ${Math.round(width * 0.022)}px Inter, Arial, sans-serif`;
      const tw = g.measureText(handle).width;
      const bh = width * 0.055,
        bw = tw + bh;
      const bx = align === "left" ? pad : align === "right" ? width - pad - bw : width / 2 - bw / 2;
      const by = height - pad - bh;
      path(g, bx, by, bw, bh, bh / 2);
      g.fillStyle = "rgba(255,255,255,.16)";
      g.fill();
      g.strokeStyle = "rgba(255,255,255,.35)";
      g.stroke();
      g.fillStyle = textColor;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(handle, bx + bw / 2, by + bh / 2);
      g.textAlign = align;
      g.textBaseline = "top";
    }
  }

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.width = w;
    c.height = h;
    paint(c.getContext("2d"), w, h);
  });

  async function exportImage() {
    try {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      paint(c.getContext("2d"), w, h);
      await downloadCanvas(c, platform.toLowerCase().replace(/[^a-z0-9]+/g, "-"), format);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }

  const upload = (setter) => async (f) => {
    try {
      setter(await loadImage(f[0]));
      setError("");
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="panel work creative">
      <Toolbar>
        <Upload small label="Photo" onFiles={upload(setPhoto)} />
        {photo && <button onClick={() => setPhoto(null)}>Remove photo</button>}
        <Upload small label="Background image" onFiles={upload(setBgImage)} />
        {bgImage && (
          <button
            onClick={() => {
              setBgImage(null);
              setBgMode("Gradient");
            }}
          >
            Remove background
          </button>
        )}
        <span className="c-size">
          {w} × {h}
        </span>
      </Toolbar>
      <Err>{error}</Err>
      <div className="c-editor">
        <section className="c-stage">
          <canvas ref={ref} className="c-canvas" style={{ maxHeight: 620 }} />
          <small>Exports at the exact platform dimensions shown above.</small>
        </section>
        <aside className="c-inspector">
          <div className="c-block">
            <strong>Platform & size</strong>
            <Select
              label="Preset"
              value={platform}
              options={Object.keys(PLATFORMS)}
              onChange={setPlatform}
            />
            {platform === "Custom" && (
              <div className="row">
                <Num label="Width" value={custom.w} min={64} max={5000} onChange={(v) => setCustom({ ...custom, w: v })} />
                <Num label="Height" value={custom.h} min={64} max={5000} onChange={(v) => setCustom({ ...custom, h: v })} />
              </div>
            )}
          </div>
          <div className="c-block">
            <strong>Background</strong>
            <Select
              label="Mode"
              value={bgMode}
              options={["Gradient", "Solid", "Image"]}
              onChange={setBgMode}
            />
            {bgMode !== "Image" && <Color label="Color" value={color1} onChange={setColor1} />}
            {bgMode === "Gradient" && (
              <>
                <Color label="Second color" value={color2} onChange={setColor2} />
                <Slider label="Angle" value={angle} min={0} max={360} onChange={setAngle} />
              </>
            )}
            {bgMode === "Image" && !bgImage && (
              <Upload small label="Choose background image" onFiles={upload(setBgImage)} />
            )}
          </div>
          <div className="c-block">
            <strong>Photo placement</strong>
            {photo ? (
              <>
                <Slider label="Scale %" value={photoScale} min={20} max={300} onChange={setPhotoScale} />
                <Slider label="Horizontal %" value={photoX} min={0} max={100} onChange={setPhotoX} />
                <Slider label="Vertical %" value={photoY} min={0} max={100} onChange={setPhotoY} />
                <Slider label="Opacity" value={photoOpacity} min={0} max={100} onChange={setPhotoOpacity} />
              </>
            ) : (
              <small>Add a photo to place it behind the text.</small>
            )}
          </div>
          <div className="c-block">
            <strong>Text</strong>
            <Field label="Headline">
              <textarea rows={2} value={headline} onChange={(e) => setHeadline(e.target.value)} />
            </Field>
            <Field label="Supporting line">
              <input value={subline} onChange={(e) => setSubline(e.target.value)} />
            </Field>
            <Field label="Handle">
              <input value={handle} onChange={(e) => setHandle(e.target.value)} />
            </Field>
            <Slider label="Headline size" value={size} min={20} max={140} onChange={setSize} />
            <Select label="Alignment" value={align} options={["left", "center", "right"]} onChange={setAlign} />
            <Color label="Text color" value={textColor} onChange={setTextColor} />
            <Slider label="Text position" value={textY} min={10} max={90} onChange={setTextY} />
            <Slider label="Dark overlay" value={overlay} min={0} max={100} onChange={setOverlay} />
          </div>
          <ExportBar name="social-post" format={format} setFormat={setFormat} onExport={exportImage} />
        </aside>
      </div>
    </div>
  );
}
