import { useState, useEffect, useRef } from "react";
import { load, canvas, blob, item, read, save } from "./common.js";
import { pdfjs, openPdf, pageImage } from "./pdfpro.js";

const rgb = (hex = "#222222") => {
  const h = hex.replace("#", "");
  return { type: "RGB", red: parseInt(h.slice(0, 2), 16) / 255, green: parseInt(h.slice(2, 4), 16) / 255, blue: parseInt(h.slice(4, 6), 16) / 255 };
};
const base64Blob = async (url) => {
  const r = await fetch(url);
  return r.blob();
};
function usePdfDocument(file, active) {
  const [doc, S] = useState(null), [count, C] = useState(0), [err, E] = useState("");
  useEffect(() => {
    if (!active || !file) return;
    let alive = true, instance = null;
    (async () => {
      try {
        const lib = await pdfjs();
        instance = await lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false, stopAtErrors: false }).promise;
        if (alive) { S(instance); C(instance.numPages); }
        else instance.destroy();
      } catch (e) { if (alive) E(e.message); }
    })();
    return () => { alive = false; instance?.destroy?.(); };
  }, [file, active]);
  return [doc, count, err, E];
}
function PageCanvas({ doc, page, scale = 1, draw, onPointer, cursor }) {
  const ref = useRef();
  useEffect(() => {
    if (!doc) return;
    let alive = true, current = null;
    (async () => {
      const pg = await doc.getPage(page);
      current = pg;
      const c = await pageImage(pg, scale);
      if (!alive) return;
      if (ref.current) {
        ref.current.width = c.width;
        ref.current.height = c.height;
        draw?.(ref.current.getContext("2d"), c.width, c.height, pg.getViewport({ scale: 1 }));
      }
    })();
    return () => { alive = false; current?.cleanup?.(); };
  }, [doc, page, scale, draw]);
  return <canvas ref={ref} className="preview" style={{ cursor, width: "min(100%, 720px)" }} onPointerDown={onPointer?.down} onPointerMove={onPointer?.move} onPointerUp={onPointer?.up} onPointerCancel={onPointer?.up} />;
}
export default function PdfStudio({ id, file }) {
  return id === 132 ? <ScanTool /> : <PdfEditorTool id={id} file={file} />;
}

function ScanTool() {
  const video = useRef(), stream = useRef(), [shots, T] = useState([]), [err, E] = useState(""), [status, S] = useState(""), [busy, B] = useState(false);
  useEffect(() => () => stream.current?.getTracks().forEach((t) => t.stop()), []);
  async function start() {
    E("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Error("Camera access is unavailable in this browser or context. Use HTTPS or localhost, or upload photos.");
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      video.current.srcObject = stream.current;
      await video.current.play();
      S("Camera active");
    } catch (e) { E(e.message); }
  }
  function stop() { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; S("Camera stopped"); }
  function capture() {
    if (!video.current?.videoWidth) return E("Start the camera first");
    const c = canvas(video.current.videoWidth, video.current.videoHeight);
    c.getContext("2d").drawImage(video.current, 0, 0);
    T([...shots, c.toDataURL("image/jpeg", 0.9)]);
    E("");
  }
  async function exportPdf() {
    if (!shots.length) return E("Capture or upload at least one page");
    B(true); E("");
    try {
      const { PDFDocument } = await load("@cantoo-pdf-lib");
      const out = await PDFDocument.create();
      for (const [i, url] of shots.entries()) {
        S(`Adding page ${i + 1}`);
        const bitmap = await createImageBitmap(await base64Blob(url));
        const c = canvas(1190, 1684), g = c.getContext("2d");
        g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
        const k = Math.min((c.width - 60) / bitmap.width, (c.height - 60) / bitmap.height);
        g.drawImage(bitmap, (c.width - bitmap.width * k) / 2, (c.height - bitmap.height * k) / 2, bitmap.width * k, bitmap.height * k);
        const jpg = await out.embedJpg(await blob(c, "jpg", 0.9));
        out.addPage([595, 842]).drawImage(jpg, { x: 0, y: 0, width: 595, height: 842 });
      }
      save(new Blob([await out.save()], { type: "application/pdf" }), "scan.pdf");
    } catch (e) { E(e.message); } finally { B(false); S(""); }
  }
  return <section className="panel work">
    <small>Capture pages with your device camera, or add photos. Images are assembled locally into a multi-page PDF. Camera access requires HTTPS or localhost and your permission.</small>
    <div className="row"><button onClick={start}>Start camera</button><button onClick={capture}>Capture page</button><button onClick={stop}>Stop camera</button><label className="drop" style={{ padding: 12 }}>Add photos<input hidden type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={async (e) => { T([...shots, ...await Promise.all([...e.target.files].map(read))]); e.target.value = ""; }} /></label></div>
    <video ref={video} muted playsInline style={{ width: "min(100%, 480px)", background: "#000", display: shots.length ? "none" : "block" }} />
    {status && <p>{status}</p>}{err && <p className="err">{err}</p>}
    <div className="row">{shots.map((url, i) => <div key={i}><img src={url} alt={`Page ${i + 1}`} style={{ width: 110, border: "1px solid var(--line)" }} /><div className="row"><button onClick={() => T(shots.map((x, j) => j === i ? undefined : x).filter(Boolean))}>Remove</button>{i > 0 && <button onClick={() => { const a = shots.slice(); [a[i - 1], a[i]] = [a[i], a[i - 1]]; T(a); }}>↑</button>}</div></div>)}</div>
    <div className="row"><button className="primary" disabled={busy || !shots.length} onClick={exportPdf}>{busy ? status : "Export PDF"}</button><button onClick={() => T([])}>Reset</button></div>
  </section>;
}

function PdfEditorTool({ id, file }) {
  const [doc, count, loadErr, setLoadErr] = usePdfDocument(file, true);
  const [page, P] = useState(1), [items, I] = useState([]), [selected, X] = useState(null), [text, ET] = useState("Sample text"), [color, EC] = useState("#222222"), [size, ES] = useState(16), [opacity, EO] = useState(100), [crop, CR] = useState(null), [margins, M] = useState({ Left: 36, Right: 36, Top: 36, Bottom: 36 }), [rects, RT] = useState({}), [signature, SG] = useState(""), [sigWidth, SW] = useState(180), [fields, FL] = useState([]), [values, V] = useState({}), [fieldName, FN] = useState("Field 1"), [fieldType, FT] = useState("Text"), [options, OP] = useState("Yes, No"), [err, E] = useState(""), [status, S] = useState(""), [busy, B] = useState(false), [mode, MD] = useState(id === 136 ? "Fill existing" : "Edit");
  const drag = useRef(null), signPad = useRef();
  const scale = 1;
  useEffect(() => { if (doc) CR({ x: +margins.Left, y: +margins.Top, w: Math.max(20, doc.getPage(page)?.getViewport({ scale: 1 }).width - margins.Left - margins.Right), h: Math.max(20, 0) }); }, [doc, page]);
  useEffect(() => { CR({ x: +margins.Left, y: +margins.Top, w: (doc?.getPage(page)?.getViewport({ scale: 1 }).width || 595) - margins.Left - margins.Right, h: (doc?.getPage(page)?.getViewport({ scale: 1 }).height || 842) - margins.Top - margins.Bottom }); }, [margins, doc, page]);
  useEffect(() => {
    if (id !== 136 || !file) return;
    (async () => {
      try {
        const d = await openPdf(file);
        const list = d.getForm().getFields().map((f) => ({ name: f.getName(), type: f.constructor.name, value: f.getText?.() || (f.isChecked?.() ? "Yes" : "") || f.getSelected?.() || "" }));
        FL(list); V(Object.fromEntries(list.map((f) => [f.name, f.value])));
      } catch (e) { E(e.message); }
    })();
  }, [id, file]);
  const currentRects = rects[page] || [];
  const currentItems = items.filter((x) => x.page === page);
  const draw = (g, w, h, vp) => {
    const boxes = id === 134 ? currentRects : [];
    for (const r of boxes) { g.fillStyle = "#000"; g.fillRect(r.x * scale, r.y * scale, r.w * scale, r.h * scale); }
    if (id === 135 && crop) {
      g.fillStyle = "#0007";
      g.fillRect(0, 0, w, crop.y * scale);
      g.fillRect(0, (crop.y + crop.h) * scale, w, h - (crop.y + crop.h) * scale);
      g.fillRect(0, crop.y * scale, crop.x * scale, crop.h * scale);
      g.fillRect((crop.x + crop.w) * scale, crop.y * scale, w - (crop.x + crop.w) * scale, crop.h * scale);
      g.strokeStyle = "#ff782f"; g.lineWidth = 2; g.strokeRect(crop.x * scale, crop.y * scale, crop.w * scale, crop.h * scale);
    }
    if (id === 123 || id === 124) for (const x of currentItems) {
      if (x.type === "rect") { g.fillStyle = x.color + "44"; g.strokeStyle = x.color; g.strokeRect(x.x * scale, x.y * scale, x.w * scale, x.h * scale); }
      else if (x.type === "text" || x.type === "note") {
        if (x.type === "note") { g.fillStyle = "#ffe57a"; g.fillRect(x.x * scale, x.y * scale, 160 * scale, 40 * scale); }
        g.fillStyle = x.color; g.font = `${x.size * scale}px Arial`; g.textBaseline = "top";
        g.fillText((x.type === "note" ? "Note: " : "") + x.text, x.x * scale + 4, x.y * scale + 4, x.w * scale - 8);
      } else if (x.type === "image" && x.bitmap) g.drawImage(x.bitmap, x.x * scale, x.y * scale, x.w * scale, x.h * scale);
      if (x === currentItems.find((v) => v === selected)) { g.strokeStyle = "#ff782f"; g.setLineDash([5, 4]); g.strokeRect(x.x * scale - 2, x.y * scale - 2, x.w * scale + 4, x.h * scale + 4); g.setLineDash([]); }
    }
  };
  const pos = (e) => {
    const r = e.currentTarget.getBoundingClientRect(), w = e.currentTarget.width, h = e.currentTarget.height;
    return { x: (e.clientX - r.left) * w / r.width / scale, y: (e.clientY - r.top) * h / r.height / scale };
  };
  function down(e) {
    if (id !== 123 && id !== 124 && id !== 134 && id !== 135 && !(id === 136 && mode === "Create form")) return;
    const pt = pos(e); e.currentTarget.setPointerCapture(e.pointerId);
    if (id === 134 || id === 135 || (id === 136 && mode === "Create form")) {
      drag.current = { start: pt, kind: "rect" };
      return;
    }
    const hit = currentItems.slice().reverse().find((x) => pt.x >= x.x && pt.x <= x.x + x.w && pt.y >= x.y && pt.y <= x.y + x.h);
    if (hit) { X(hit); drag.current = { start: pt, item: hit, ox: hit.x, oy: hit.y }; }
    else X(null);
  }
  function move(e) {
    if (!drag.current) return;
    const pt = pos(e), d = drag.current;
    if (d.kind === "rect") {
      const box = { x: Math.min(pt.x, d.start.x), y: Math.min(pt.y, d.start.y), w: Math.abs(pt.x - d.start.x), h: Math.abs(pt.y - d.start.y) };
      if (id === 134) RT({ ...rects, [page]: [...currentRects.filter((_, i) => i !== (d.index ?? -1)), box] });
      else CR(box);
    } else {
      d.item.x = Math.max(0, d.ox + pt.x - d.start.x);
      d.item.y = Math.max(0, d.oy + pt.y - d.start.y);
      I([...items]);
    }
  }
  function up() { drag.current = null; }
  function addItem(type, data = {}) {
    const vpW = page ? (doc?.getPage(page)?.getViewport({ scale: 1 }).width || 595) : 595;
    const obj = { id: Date.now() + Math.random(), page, type, x: 80, y: 120, w: type === "image" ? sigWidth : 200, h: type === "image" ? 60 : 30, text, color, size, opacity, ...data };
    I([...items, obj]); X(obj);
  }
  function signPadDown(e) { const r = signPad.current.getBoundingClientRect(), g = signPad.current.getContext("2d"); g.strokeStyle = "#111"; g.lineWidth = 2.5; g.lineCap = "round"; g.beginPath(); g.moveTo((e.clientX - r.left) * signPad.current.width / r.width, (e.clientY - r.top) * signPad.current.height / r.height); signPad.current.setPointerCapture(e.pointerId); drag.current = { kind: "ink" }; }
  function signPadMove(e) { if (drag.current?.kind !== "ink") return; const r = signPad.current.getBoundingClientRect(), g = signPad.current.getContext("2d"); g.lineTo((e.clientX - r.left) * signPad.current.width / r.width, (e.clientY - r.top) * signPad.current.height / r.height); g.stroke(); }
  async function placeSignature() {
    if (!signature) return E("Draw or upload a signature first");
    const bmp = await createImageBitmap(await base64Blob(signature));
    addItem("image", { bitmap: bmp, dataUrl: signature, w: sigWidth, h: Math.max(30, sigWidth * bmp.height / bmp.width) });
  }
  async function exportPdf() {
    B(true); E("");
    try {
      const cantoo = await load("@cantoo-pdf-lib");
      const { PDFDocument, StandardFonts } = cantoo;
      if (id === 136 && mode === "Create form") {
        const d = await openPdf(file);
        const form = d.getForm();
        const x = crop?.x || 50, yTop = crop?.y || 50, w = crop?.w || 180, h = Math.max(18, crop?.h || 22);
        let field;
        if (fieldType === "Checkbox") field = form.createCheckBox(fieldName);
        else if (fieldType === "Dropdown") { field = form.createDropdown(fieldName); field.addOptions(options.split(",").map((s) => s.trim()).filter(Boolean)); }
        else field = form.createTextField(fieldName);
        field.addToPage(d.getPage(page - 1), { x, y: (d.getPage(page - 1).getHeight() - yTop - h), width: w, height: h, borderColor: rgb("#888888"), backgroundColor: rgb("#ffffff") });
        save(new Blob([await d.save()], { type: "application/pdf" }), "form-created.pdf");
        return;
      }
      if (id === 136) {
        const d = await openPdf(file);
        const form = d.getForm();
        for (const f of form.getFields()) {
          const v = values[f.getName()];
          if (v === undefined) continue;
          if (f.setText) f.setText(String(v));
          else if (f.check) v === true || String(v).toLowerCase() === "yes" ? f.check() : f.uncheck();
          else if (f.select && v) f.select(String(v));
        }
        save(new Blob([await d.save()], { type: "application/pdf" }), "form-filled.pdf");
        return;
      }
      if (id === 134) {
        if (!Object.keys(rects).length) throw Error("Drag at least one redaction box on a page");
        const lib = await pdfjs();
        const src = await lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
        const out = await PDFDocument.create();
        try {
          for (let p = 1; p <= src.numPages; p++) {
            S(`Redacting page ${p}`);
            const pg = await src.getPage(p), vp = pg.getViewport({ scale: 1 }), vp2 = pg.getViewport({ scale: 2 });
            const c = await pageImage(pg, 2), g = c.getContext("2d");
            g.fillStyle = "#000";
            for (const r of rects[p] || []) g.fillRect(r.x * 2, r.y * 2, r.w * 2, r.h * 2);
            const jpg = await out.embedJpg(await blob(c, "jpg", 0.93));
            out.addPage([vp.width, vp.height]).drawImage(jpg, { x: 0, y: 0, width: vp.width, height: vp.height });
          }
        } finally { await src.destroy(); }
        save(new Blob([await out.save()], { type: "application/pdf" }), "redacted.pdf");
        return;
      }
      if (id === 135) {
        if (!crop || crop.w < 10 || crop.h < 10) throw Error("Drag a crop rectangle or enter valid margins");
        const lib = await pdfjs();
        const src = await lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
        const out = await PDFDocument.create();
        try {
          for (let p = 1; p <= src.numPages; p++) {
            S(`Cropping page ${p}`);
            const pg = await src.getPage(p), vp = pg.getViewport({ scale: 1 });
            const x = Math.max(0, crop.x), y = Math.max(0, crop.y), w = Math.min(crop.w, vp.width - x), h = Math.min(crop.h, vp.height - y);
            const full = await pageImage(pg, 2), cut = canvas(Math.round(w * 2), Math.round(h * 2));
            cut.getContext("2d").drawImage(full, x * 2, y * 2, w * 2, h * 2, 0, 0, w * 2, h * 2);
            const png = await out.embedPng(await blob(cut));
            out.addPage([w, h]).drawImage(png, { x: 0, y: 0, width: w, height: h });
          }
        } finally { await src.destroy(); }
        save(new Blob([await out.save()], { type: "application/pdf" }), "cropped.pdf");
        return;
      }
      const d = await openPdf(file);
      const font = await d.embedFont(StandardFonts.Helvetica);
      for (const x of items) {
        const pg = d.getPage(x.page - 1);
        const y = pg.getHeight() - x.y - x.h;
        const alpha = (x.opacity ?? 100) / 100;
        if (x.type === "rect") pg.drawRectangle({ x: x.x, y, width: x.w, height: x.h, color: rgb(x.color), opacity: alpha * 0.25, borderColor: rgb(x.color), borderWidth: 1, borderOpacity: alpha });
        else if (x.type === "note") { pg.drawRectangle({ x: x.x, y, width: 160, height: 40, color: rgb("#ffe57a"), opacity: alpha }); pg.drawText("Note: " + x.text, { x: x.x + 4, y: y + 24, size: 9, font }); }
        else if (x.type === "text") pg.drawText(x.text, { x: x.x + 4, y: y + Math.max(0, x.h - x.size), size: x.size, font, color: rgb(x.color), opacity: alpha });
        else if (x.type === "image" && x.dataUrl) {
          const b = await base64Blob(x.dataUrl);
          const img = b.type === "image/jpeg" ? await d.embedJpg(await b.arrayBuffer()) : await d.embedPng(await b.arrayBuffer());
          pg.drawImage(img, { x: x.x, y, width: x.w, height: x.h, opacity: alpha });
        }
      }
      save(new Blob([await d.save()], { type: "application/pdf" }), id === 124 ? "signed.pdf" : "edited.pdf");
    } catch (e) { E(e.message); } finally { B(false); S(""); }
  }
  const tooltips = {
    123: "Add text, notes, shapes or images, then drag them into position on any page.",
    124: "Draw or upload a signature, place it on the page and drag to position.",
    134: "Drag a rectangle over text or images to permanently redact them. The rebuilt PDF contains only the flattened page image.",
    135: "Drag a crop area or set margins. Flatten mode removes all cropped-out content.",
    136: "Fill existing AcroForm fields, or drag a region and create a new text, checkbox or dropdown field.",
  };
  return <section className="panel work">
    <small>{tooltips[id]} · {loadErr ? "Could not render preview: " + loadErr : `${count || "…"} page(s)`}</small>
    {id === 136 && <div className="row"><button className={mode === "Fill existing" ? "primary" : ""} onClick={() => MD("Fill existing")}>Fill existing</button><button className={mode === "Create form" ? "primary" : ""} onClick={() => MD("Create form")}>Create form</button></div>}
    {id === 124 && <div className="row"><canvas ref={signPad} width={420} height={130} style={{ background: "#fff", touchAction: "none", width: "100%", maxWidth: 420, border: "1px solid var(--line)" }} onPointerDown={signPadDown} onPointerMove={signPadMove} onPointerUp={up} /><div className="row"><button onClick={() => { signPad.current.getContext("2d").clearRect(0, 0, 420, 130); SG(""); }}>Clear pad</button><label className="drop" style={{ padding: 10 }}>Upload signature<input hidden type="file" accept="image/png,image/jpeg" onChange={async (e) => { SG(await read(e.target.files[0])); e.target.value = ""; }} /></label><button onClick={placeSignature}>Place signature</button><label>Width<input type="number" min="40" max="400" value={sigWidth} onChange={(e) => SW(+e.target.value)} /></label></div></div>}
    {id === 123 && <div className="row"><button onClick={() => addItem("text")}>+ Text</button><button onClick={() => addItem("note", { w: 160, h: 40 })}>+ Sticky note</button><button onClick={() => addItem("rect", { w: 140, h: 80 })}>+ Rectangle</button><label className="drop" style={{ padding: 10 }}>+ Image<input hidden type="file" accept="image/png,image/jpeg" onChange={async (e) => { const url = await read(e.target.files[0]), bmp = await createImageBitmap(await base64Blob(url)); addItem("image", { dataUrl: url, bitmap: bmp, w: 220, h: Math.round(220 * bmp.height / bmp.width) }); e.target.value = ""; }} /></label></div>}
    {(id === 123 || id === 124) && selected && <div className="row"><label>Text<textarea value={text} onChange={(e) => { ET(e.target.value); I(items.map((x) => x === selected ? { ...x, text: e.target.value } : x)); }} /></label><label>Color<input type="color" value={color} onChange={(e) => { EC(e.target.value); I(items.map((x) => x === selected ? { ...x, color: e.target.value } : x)); }} /></label><label>Size<input type="number" value={size} onChange={(e) => { ES(+e.target.value); I(items.map((x) => x === selected ? { ...x, size: +e.target.value } : x)); }} /></label><label>Opacity<input type="number" value={opacity} onChange={(e) => { EO(+e.target.value); I(items.map((x) => x === selected ? { ...x, opacity: +e.target.value } : x)); }} /></label><button onClick={() => { I(items.filter((x) => x !== selected)); X(null); }}>Delete layer</button></div>}
    {id === 135 && <div className="row">{["Left", "Right", "Top", "Bottom"].map((k) => <label key={k}>{k}<input type="number" min="0" value={margins[k]} onChange={(e) => M({ ...margins, [k]: Math.max(0, +e.target.value) })} /></label>)}</div>}
    {id === 136 && mode === "Create form" && <div className="row"><label>Field name<input value={fieldName} onChange={(e) => FN(e.target.value)} /></label><label>Type<select value={fieldType} onChange={(e) => FT(e.target.value)}>{["Text", "Checkbox", "Dropdown"].map((x) => <option key={x}>{x}</option>)}</select></label>{fieldType === "Dropdown" && <label>Options (comma-separated)<input value={options} onChange={(e) => OP(e.target.value)} /></label>}<small>Drag a rectangle on the page to define field size.</small></div>}
    {id === 136 && mode === "Fill existing" && <div className="row">{fields.length ? fields.map((f) => <label key={f.name}>{f.name} · {f.type}{["PDFCheckBox"].includes(f.type) ? <input type="checkbox" checked={values[f.name] === true || values[f.name] === "Yes"} onChange={(e) => V({ ...values, [f.name]: e.target.checked })} /> : ["PDFDropdown"].includes(f.type) ? <select value={values[f.name] || ""} onChange={(e) => V({ ...values, [f.name]: e.target.value })}>{f.options || ["Yes", "No"]}</select> : <input value={values[f.name] || ""} onChange={(e) => V({ ...values, [f.name]: e.target.value })} />}</label>) : <small>No AcroForm fields detected. Switch to Create form to add some.</small>}</div>}
    <div className="row"><button disabled={page <= 1} onClick={() => { P(page - 1); X(null); }}>← Previous</button>Page {page} / {count || 1}<button disabled={page >= count} onClick={() => { P(page + 1); X(null); }}>Next →</button>{id === 134 && <button onClick={() => RT({ ...rects, [page]: [] })}>Clear boxes on page</button>}{id === 134 && !!currentRects.length && <button onClick={() => RT({ ...rects, [page]: currentRects.slice(0, -1) })}>Undo last box</button>}</div>
    {doc && <PageCanvas doc={doc} page={page} scale={scale} draw={draw} onPointer={{ down, move, up }} cursor={[134, 135, 136].includes(id) || (selected && id !== 123 && id !== 124) ? "crosshair" : "default"} />}
    {err && <p className="err">{err}</p>}{status && <p>{status}</p>}
    <div className="row"><button className="primary" disabled={busy || !count} onClick={exportPdf}>{busy ? status : "Export PDF"}</button><button onClick={() => { I([]); RT({}); CR(null); V({}); SG(""); E(""); }}>Reset edits</button></div>
  </section>;
}
