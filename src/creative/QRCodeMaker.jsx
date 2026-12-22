import { useEffect, useRef, useState } from "react";
import { load, save } from "../common";
import {
  Select,
  Color,
  Slider,
  Field,
  Toolbar,
  ExportBar,
  Err,
} from "./kit";

const TYPES = ["Text / URL", "Email", "Wi-Fi", "Contact"];
const LEVELS = [
  ["L", "L · 7% recovery"],
  ["M", "M · 15% recovery"],
  ["Q", "Q · 25% recovery"],
  ["H", "H · 30% recovery"],
];

function escapeWifi(value) {
  return value.replace(/([\\;,:"])/g, "\\$1");
}

export default function QRCodeMaker() {
  const [type, setType] = useState("Text / URL");
  const [text, setText] = useState("https://toolbox.example.com");
  const [email, setEmail] = useState("hello@example.com");
  const [subject, setSubject] = useState("");
  const [ssid, setSsid] = useState("");
  const [password, setPassword] = useState("");
  const [encryption, setEncryption] = useState("WPA");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [color, setColor] = useState("#111111");
  const [background, setBackground] = useState("#ffffff");
  const [size, setSize] = useState(512);
  const [margin, setMargin] = useState(2);
  const [level, setLevel] = useState("M");
  const [format, setFormat] = useState("png");
  const [error, setError] = useState("");
  const ref = useRef();

  const payload =
    type === "Text / URL"
      ? text.trim()
      : type === "Email"
        ? email.trim()
          ? `mailto:${email.trim()}${subject.trim() ? `?subject=${encodeURIComponent(subject.trim())}` : ""}`
          : ""
        : type === "Wi-Fi"
          ? ssid.trim()
            ? `WIFI:T:${encryption};S:${escapeWifi(ssid)};P:${escapeWifi(password)};;`
            : ""
          : contactName.trim() || phone.trim() || contactEmail.trim()
            ? [
                "BEGIN:VCARD",
                "VERSION:3.0",
                `FN:${contactName}`,
                phone ? `TEL:${phone}` : "",
                contactEmail ? `EMAIL:${contactEmail}` : "",
                "END:VCARD",
              ]
                .filter(Boolean)
                .join("\n")
            : "";

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (!payload) {
          const c = ref.current;
          if (c) {
            c.width = size;
            c.height = size;
            const g = c.getContext("2d");
            g.fillStyle = background;
            g.fillRect(0, 0, size, size);
          }
          setError("");
          return;
        }
        const QR = (await load("qrcode")).default;
        if (!alive || !ref.current) return;
        await QR.toCanvas(ref.current, payload, {
          width: size,
          margin,
          errorCorrectionLevel: level,
          color: { dark: color, light: background },
        });
        setError("");
      } catch (e) {
        if (alive) setError(e.message);
      }
    })();
    return () => {
      alive = false;
    };
  }, [payload, size, margin, level, color, background]);

  async function download() {
    try {
      if (!payload) throw Error("Enter QR content first.");
      const QR = (await load("qrcode")).default;
      if (format === "svg") {
        const svg = await QR.toString(payload, {
          type: "svg",
          margin,
          errorCorrectionLevel: level,
          color: { dark: color, light: background },
        });
        save(new Blob([svg], { type: "image/svg+xml" }), "qr-code.svg");
      } else {
        const blob = await new Promise((resolve, reject) =>
          ref.current.toBlob(
            (b) => (b ? resolve(b) : reject(Error("Export failed"))),
            "image/png",
          ),
        );
        save(blob, "qr-code.png");
      }
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="panel work creative">
      <Toolbar>
        <span className="c-size">
          {size} × {size}
        </span>
      </Toolbar>
      <Err>{error}</Err>
      <div className="c-editor">
        <section className="c-stage">
          <canvas ref={ref} className="c-canvas qr-preview" />
          <small>
            Live preview. Scannability depends on size, contrast and the amount
            of data; higher error correction survives more damage but produces a
            denser code.
          </small>
        </section>
        <aside className="c-inspector">
          <div className="c-block">
            <strong>QR content</strong>
            <Select label="Type" value={type} options={TYPES} onChange={setType} />
            {type === "Text / URL" && (
              <Field label="Text or URL">
                <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} />
              </Field>
            )}
            {type === "Email" && (
              <>
                <Field label="Email address">
                  <input value={email} onChange={(e) => setEmail(e.target.value)} />
                </Field>
                <Field label="Subject (optional)">
                  <input value={subject} onChange={(e) => setSubject(e.target.value)} />
                </Field>
              </>
            )}
            {type === "Wi-Fi" && (
              <>
                <Field label="Network name (SSID)">
                  <input value={ssid} onChange={(e) => setSsid(e.target.value)} />
                </Field>
                <Field label="Password">
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
                </Field>
                <Select label="Security" value={encryption} options={["WPA", "WEP", "nopass"]} onChange={setEncryption} />
              </>
            )}
            {type === "Contact" && (
              <>
                <Field label="Full name">
                  <input value={contactName} onChange={(e) => setContactName(e.target.value)} />
                </Field>
                <Field label="Phone">
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} />
                </Field>
                <Field label="Email">
                  <input value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} />
                </Field>
              </>
            )}
          </div>
          <div className="c-block">
            <strong>Style</strong>
            <Color label="Foreground" value={color} onChange={setColor} />
            <Color label="Background" value={background} onChange={setBackground} />
            <Slider label="Size (px)" value={size} min={128} max={1024} onChange={setSize} />
            <Slider label="Quiet margin" value={margin} min={0} max={8} onChange={setMargin} />
            <Select label="Error correction" value={level} options={LEVELS} onChange={setLevel} />
            {color.toLowerCase() === background.toLowerCase() && (
              <small className="err">Foreground and background must differ.</small>
            )}
          </div>
          <ExportBar
            name="qr-code"
            format={format}
            setFormat={setFormat}
            formats={["png", "svg"]}
            onExport={download}
            disabled={!payload}
          />
        </aside>
      </div>
    </div>
  );
}
