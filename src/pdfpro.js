import { load, item, canvas, blob, ocr } from "./common.js";

export const pdfjs = async () => {
  const lib = await load("pdfjs-dist");
  lib.GlobalWorkerOptions.workerSrc = "/modules/pdf.worker.min.mjs";
  return lib;
};
const cantoo = async () => (await load("@cantoo-pdf-lib")).PDFDocument;

export async function openPdf(file, password) {
  const lib = await cantoo();
  return lib.load(await file.arrayBuffer(), {
    ...(password ? { password } : { ignoreEncryption: true }),
    updateMetadata: false,
  });
}

export async function pageImage(page, scale = 1.5) {
  const vp = page.getViewport({ scale });
  const c = canvas(vp.width, vp.height);
  await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
  return c;
}

export async function textItems(file, status, allowOcr = false) {
  const lib = await pdfjs();
  const doc = await lib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false });
  const pages = [];
  try {
    for (let p = 1; p <= doc.numPages; p++) {
      status(`Reading page ${p} of ${doc.numPages}`);
      const page = await doc.getPage(p);
      const vp = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      let items = content.items
        .filter((x) => x.str && x.str.trim())
        .map((x) => ({
          text: x.str,
          x: x.transform[4],
          y: vp.height - x.transform[5],
          height: x.height || Math.hypot(x.transform[2], x.transform[3]) || 10,
          width: x.width || 0,
        }));
      if (!items.length && allowOcr) {
        const recognized = await ocr(await blob(await pageImage(page, 2)), status);
        items = recognized.split(/\r?\n/).filter(Boolean).map((line, i) => ({
          text: line,
          x: 36,
          y: 50 + i * 18,
          height: 12,
          width: vp.width - 72,
        }));
      }
      pages.push({ width: vp.width, height: vp.height, items });
    }
  } finally {
    await doc.destroy();
  }
  return pages;
}

export function linesFrom(items, gap = 12) {
  const sorted = items.slice().sort((a, b) => a.y - b.y || a.x - b.x);
  const rows = [];
  for (const item of sorted) {
    const row = rows.find((r) => Math.abs(r.y - item.y) <= Math.max(3, item.height * 0.55));
    if (row) row.items.push(item);
    else rows.push({ y: item.y, height: item.height, items: [item] });
  }
  return rows.map((r) => {
    const sortedItems = r.items.sort((a, b) => a.x - b.x);
    let text = "";
    for (const x of sortedItems) {
      const prev = sortedItems[sortedItems.indexOf(x) - 1];
      if (prev) {
        const space = x.x - (prev.x + prev.width);
        if (space > gap) text += " ".repeat(Math.min(3, Math.max(1, Math.round(space / 5))));
      }
      text += x.text;
    }
    return {
      text: text.trim(),
      x: sortedItems[0].x,
      y: r.y,
      size: Math.max(...sortedItems.map((s) => s.height)),
    };
  }).filter((r) => r.text);
}

export function paragraphs(lines, sizes) {
  const median = sizes.sort((a, b) => a - b)[Math.floor(sizes.length / 2)] || 11;
  const out = [];
  let current = [];
  let lastY = null;
  let lastSize = median;
  for (const line of lines) {
    const gap = lastY === null ? 0 : line.y - lastY;
    const heading = line.size > median * 1.28 && line.text.length < 110;
    if (current.length && (gap > line.size * 1.85 || heading || Math.abs(line.size - lastSize) > 2.5)) {
      out.push({ text: current.join(" "), size: lastSize, heading: lastSize > median * 1.28 });
      current = [];
    }
    current.push(line.text);
    lastY = line.y;
    lastSize = line.size;
  }
  if (current.length) out.push({ text: current.join(" "), size: lastSize, heading: lastSize > median * 1.28 });
  return out;
}

const sanitize = async (html) => (await load("dompurify")).default.sanitize(html, {
  FORBID_TAGS: ["script", "iframe", "object", "embed", "form"],
  FORBID_ATTR: ["onerror", "onload", "onclick"],
});

async function htmlPages(html, widthPt, heightPt, margin, status) {
  const pxPerPt = 96 / 72;
  const pageW = Math.round(widthPt * pxPerPt);
  const innerH = Math.round((heightPt - margin * 2) * pxPerPt);
  const host = document.createElement("div");
  host.style.cssText = `position:fixed;left:-99999px;top:0;background:#fff;color:#111;width:${pageW - margin * 2 * pxPerPt}px;padding:${margin}px ${margin}px;font:14px/1.55 Arial,sans-serif;box-sizing:border-box;`;
  host.innerHTML = await sanitize(html);
  document.body.appendChild(host);
  try {
    const { toPng } = await load("html-to-image");
    status("Rendering document layout");
    const data = await toPng(host, {
      backgroundColor: "#ffffff",
      pixelRatio: 1,
      cacheBust: true,
      width: pageW - margin * 2 * pxPerPt,
    });
    const rendered = new Image();
    rendered.src = data;
    await rendered.decode();
    if (rendered.height > 15000) throw Error("Document is too long for a single render. Split the source into smaller files.");
    const PDFDocument = await cantoo();
    const out = await PDFDocument.create();
    const total = Math.max(1, Math.ceil(rendered.height / innerH));
    for (let i = 0; i < total; i++) {
      status(`Page ${i + 1} of ${total}`);
      const c = canvas(pageW, innerH);
      const g = c.getContext("2d");
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, pageW, innerH);
      g.drawImage(rendered, 0, -i * innerH, pageW, rendered.height);
      const png = await out.embedPng(await blob(c));
      const page = out.addPage([widthPt, heightPt]);
      page.drawImage(png, { x: margin, y: margin, width: widthPt - margin * 2, height: heightPt - margin * 2 });
    }
    return await out.save();
  } finally {
    host.remove();
  }
}

function parseList(value, count) {
  if (!value?.trim()) return [];
  const result = [];
  for (const part of value.split(",")) {
    const token = part.trim();
    if (token === "blank") {
      result.push("blank");
      continue;
    }
    const [a, b = a] = token.split("-").map(Number);
    if (!/^\d+(?:-\d+)?$/.test(token) || a < 1 || b > count || a > b) throw Error("Invalid page selection: " + token);
    for (let n = a; n <= b; n++) result.push(n - 1);
  }
  return result;
}

async function pdfToWord(f, o, status) {
  const pages = await textItems(f, status, o.OCR === "Yes (English)");
  const lines = pages.flatMap((p) => linesFrom(p.items));
  if (!lines.length) throw Error("No extractable text found. Enable English OCR for scanned documents.");
  const blocks = paragraphs(lines, lines.map((l) => l.size));
  const { Document, Paragraph, TextRun, HeadingLevel, Packer, PageBreak } = await load("docx");
  const children = [new Paragraph({ text: "Converted from PDF by TOOLBOX — formatting is approximate.", italics: true, size: 18 })];
  pages.forEach((page, pi) => {
    if (pi && o.BreakPages === "Yes") children.push(new Paragraph({ children: [new PageBreak()] }));
    const pLines = linesFrom(page.items);
    for (const block of paragraphs(pLines, pages.flatMap((p) => p.items.map((i) => i.height)))) {
      const bullet = /^[•·\-*]\s+/.test(block.text);
      const clean = block.text.replace(/^[•·\-*]\s+/, "");
      children.push(
        new Paragraph({
          heading: block.heading ? HeadingLevel.HEADING_2 : undefined,
          bullet: bullet ? { level: 0 } : undefined,
          spacing: { after: 120 },
          children: [new TextRun({ text: clean, size: Math.min(36, Math.max(18, Math.round(block.size * 1.6))), font: "Calibri" })],
        }),
      );
    }
  });
  const doc = new Document({ sections: [{ children }] });
  return { files: [item(f.name.replace(/\.pdf$/i, ".docx"), await Packer.toBlob(doc))], text: `${blocks.length} text blocks across ${pages.length} page(s). Layout is approximate.` };
}

async function pdfToPptx(f, o, status) {
  const lib = await pdfjs();
  const doc = await lib.getDocument({ data: await f.arrayBuffer(), isEvalSupported: false });
  const PptxGenJS = (await load("pptxgenjs")).default;
  const pptx = new PptxGenJS();
  try {
    if (doc.numPages > +o.MaxSlides) throw Error(`Limit is ${o.MaxSlides} slides`);
    let widthPt = 720, heightPt = 540;
    for (let i = 1; i <= doc.numPages; i++) {
      status(`Slide ${i} of ${doc.numPages}`);
      const page = await doc.getPage(i);
      const vp = page.getViewport({ scale: 1 });
      widthPt = vp.width;
      heightPt = vp.height;
      const slide = pptx.addSlide();
      slide.background = { color: "FFFFFF" };
      if (o.Mode === "Visual fidelity (page image)") {
        const c = await pageImage(page, 1.4);
        slide.addImage({ data: c.toDataURL("image/png"), x: 0, y: 0, w: widthPt / 72, h: heightPt / 72 });
      } else {
        const content = await page.getTextContent();
        for (const x of content.items) {
          if (!x.str?.trim()) continue;
          const fontSize = Math.max(6, Math.min(96, Math.round((x.height || 11) * 0.85)));
          slide.addText(x.str, {
            x: Math.max(0, x.transform[4] / 72),
            y: Math.max(0, (vp.height - x.transform[5] - (x.height || 11)) / 72),
            w: Math.max(0.3, (x.width || 80) / 72 + 0.15),
            h: Math.max(0.2, (x.height || 11) / 72 + 0.08),
            fontSize,
            color: "222222",
            margin: 0,
          });
        }
      }
    }
    pptx.defineLayout({ name: "PDFSIZE", width: widthPt / 72, height: heightPt / 72 });
    pptx.layout = "PDFSIZE";
    return { files: [item(f.name.replace(/\.pdf$/i, ".pptx"), await pptx.write({ outputType: "blob" }))], text: `${doc.numPages} slide(s) created using ${o.Mode}.` };
  } finally {
    await doc.destroy();
  }
}

async function pdfToExcel(f, o, status) {
  const pages = await textItems(f, status);
  const X = await load("xlsx");
  const book = X.utils.book_new();
  const sheets = [];
  pages.forEach((page, pi) => {
    const lines = linesFrom(page.items, 10);
    let rows;
    if (o.Mode === "Horizontal rows") {
      rows = lines.map((l) => [l.text]);
    } else {
      const columns = [...new Set(page.items.map((i) => Math.round(i.x / 6) * 6))].sort((a, b) => a - b);
      const nearest = (x) => columns.reduce((best, c) => Math.abs(c - x) < Math.abs(best - x) ? c : best, columns[0] || 0);
      const grouped = new Map();
      for (const l of lines) {
        const key = Math.round(l.y / Math.max(8, l.size * 1.2));
        const row = grouped.get(key) || new Array(columns.length).fill("");
        for (const x of page.items.filter((i) => Math.abs(l.y - i.y) <= Math.max(3, i.height * 0.55))) {
          const ci = columns.indexOf(nearest(x.x));
          row[ci] = (row[ci] + " " + x.text).trim();
        }
        grouped.set(key, row);
      }
      rows = [...grouped.entries()].sort((a, b) => a[0] - b[0]).map(([, r]) => r);
    }
    const name = o.SeparatePages === "Yes" ? `Page ${pi + 1}` : "Extracted";
    const sheet = X.utils.aoa_to_sheet(rows.length ? rows : [["(No text found)"]]);
    if (o.SeparatePages === "Yes") X.utils.book_append_sheet(book, sheet, name.slice(0, 31));
    else sheets.push(...rows);
  });
  if (o.SeparatePages !== "Yes") X.utils.book_append_sheet(book, X.utils.aoa_to_sheet(sheets.length ? sheets : [["(No text found)"]]), "Extracted");
  return { files: [item(f.name.replace(/\.pdf$/i, ".xlsx"), new Blob([X.write(book, { type: "array", bookType: "xlsx" })], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }))], text: "Table extraction is heuristic. Review cell alignment in the workbook." };
}

async function wordToPdf(f, o, status) {
  const mammoth = (await load("mammoth")).default;
  const result = await mammoth.convertToHtml({ arrayBuffer: await f.arrayBuffer() });
  if (o.Mode === "Selectable plain text") {
    const text = (await mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() })).value;
    const PDFDocument = await cantoo();
    const doc = await PDFDocument.create();
    const font = await doc.embedFont((await load("@cantoo-pdf-lib")).StandardFonts.Helvetica);
    const wrap = (line) => {
      const out = [];
      let current = "";
      for (const word of line.split(/\s+/)) {
        if (font.widthOfTextAtSize(current + " " + word, 11) > 515 && current) {
          out.push(current);
          current = word;
        } else current = (current + " " + word).trim();
      }
      out.push(current);
      return out;
    };
    let page = doc.addPage([595, 842]);
    let y = 800;
    for (const line of text.split(/\r?\n/)) {
      for (const wrapped of wrap(line)) {
        if (y < 50) {
          page = doc.addPage([595, 842]);
          y = 800;
        }
        const safe = wrapped.replace(/[^\x20-\x7e]/g, "?");
        page.drawText(safe, { x: 40, y, size: 11, font });
        y -= 16;
      }
      y -= 5;
    }
    return { files: [item(f.name.replace(/\.docx$/i, ".pdf"), new Blob([await doc.save()], { type: "application/pdf" }))], text: "Basic selectable text PDF; formatting is not preserved." };
  }
  return { files: [item(f.name.replace(/\.docx$/i, ".pdf"), new Blob([await htmlPages(result.value, 595, 842, 40, status)], { type: "application/pdf" }))], text: "Visual layout approximation. Complex Word features may differ." };
}

async function powerpointToPdf(f, o, status) {
  const zip = await (await load("jszip")).default.loadAsync(f);
  const pres = new DOMParser().parseFromString(await zip.file("ppt/presentation.xml").async("string"), "application/xml");
  const size = pres.querySelector("sldSz");
  const widthPt = +(size?.getAttribute("cx") || 12192000) / 12700;
  const heightPt = +(size?.getAttribute("cy") || 6858000) / 12700;
  const scale = Math.max(0.5, Math.min(2, +o.Scale || 1.5));
  const names = Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => +a.match(/\d+/)[0] - +b.match(/\d+/)[0]);
  if (!names.length) throw Error("No slides found in presentation");
  const PDFDocument = await cantoo();
  const out = await PDFDocument.create();
  for (const [i, name] of names.entries()) {
    status(`Slide ${i + 1} of ${names.length}`);
    const c = canvas(Math.round(widthPt * scale), Math.round(heightPt * scale));
    const g = c.getContext("2d");
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, c.width, c.height);
    const xml = new DOMParser().parseFromString(await zip.file(name).async("string"), "application/xml");
    const bg = xml.querySelector("p:bg a:srgbClr")?.getAttribute("val");
    if (bg) {
      g.fillStyle = "#" + bg;
      g.fillRect(0, 0, c.width, c.height);
    }
    const relsName = name.replace("ppt/slides/", "ppt/slides/_rels/") + ".rels";
    const rels = zip.file(relsName) ? new DOMParser().parseFromString(await zip.file(relsName).async("string"), "application/xml") : null;
    for (const pic of xml.querySelectorAll("p:pic")) {
      const off = pic.querySelector("a:xfrm a:off"), ext = pic.querySelector("a:xfrm a:ext"), rid = pic.querySelector("a:blip")?.getAttribute("r:embed");
      const target = rels?.querySelector(`Relationship[Id="${rid}"]`)?.getAttribute("Target");
      const media = target && zip.file("ppt/" + target.replace(/^\.\.\//, ""));
      if (!off || !ext || !media) continue;
      try {
        const b = await media.async("arraybuffer");
        const bitmap = await createImageBitmap(new Blob([b]));
        g.drawImage(bitmap, (+off.getAttribute("x") / 12700) * scale, (+off.getAttribute("y") / 12700) * scale, (+ext.getAttribute("cx") / 12700) * scale, (+ext.getAttribute("cy") / 12700) * scale);
      } catch { /* skip corrupted image */ }
    }
    for (const sp of xml.querySelectorAll("p:sp")) {
      const off = sp.querySelector("a:xfrm a:off"), ext = sp.querySelector("a:xfrm a:ext");
      const parts = [...sp.querySelectorAll("a:p")].map((p) => [...p.querySelectorAll("a:t")].map((t) => t.textContent).join(""));
      const text = parts.join("\n");
      const sizeAttr = sp.querySelector("a:rPr")?.getAttribute("sz") || sp.querySelector("a:defRPr")?.getAttribute("sz") || "1800";
      const fontSize = (+sizeAttr / 100) * scale;
      const color = sp.querySelector("a:rPr a:srgbClr")?.getAttribute("val") || "222222";
      const x = off ? (+off.getAttribute("x") / 12700) * scale : 0;
      const y = off ? (+off.getAttribute("y") / 12700) * scale : 0;
      if (!text.trim()) continue;
      g.fillStyle = "#" + color;
      g.font = `${fontSize}px Arial, sans-serif`;
      g.textBaseline = "top";
      text.split("\n").forEach((line, j) => g.fillText(line, x, y + j * fontSize * 1.3, ext ? (+ext.getAttribute("cx") / 12700) * scale : c.width));
    }
    const png = await out.embedPng(await blob(c));
    out.addPage([widthPt, heightPt]).drawImage(png, { x: 0, y: 0, width: widthPt, height: heightPt });
  }
  return { files: [item(f.name.replace(/\.pptx$/i, ".pdf"), new Blob([await out.save()], { type: "application/pdf" }))], text: `${names.length} slide(s) rendered with approximate formatting.` };
}

async function excelToPdf(f, o, status) {
  const X = await load("xlsx");
  const book = X.read(await f.arrayBuffer(), { type: "array" });
  const PDFDocument = await cantoo();
  const out = await PDFDocument.create();
  const names = o.Sheet === "First sheet" ? book.SheetNames.slice(0, 1) : book.SheetNames;
  for (const name of names) {
    status(`Sheet ${name}`);
    const rows = X.utils.sheet_to_json(book.Sheets[name], { header: 1, defval: "", raw: false }).slice(0, 5000);
    const cols = Math.max(1, rows.reduce((n, r) => Math.max(n, r.length), 0));
    const landscape = o.Orientation === "Landscape" || (o.Orientation === "Auto" && cols > 8);
    const W = landscape ? 842 : 595, H = landscape ? 595 : 842;
    const font = +o.FontSize || 11;
    const colW = Math.max(65, Math.min(220, Math.floor((W - 80) / Math.min(cols, 12))));
    const rowH = font * 1.8;
    const rowsPerPage = Math.max(5, Math.floor((H - 90) / rowH)), colsPerPage = Math.max(1, Math.floor((W - 80) / colW));
    const scale = 1.4;
    for (let py = 0; py < Math.ceil(Math.max(1, rows.length) / rowsPerPage); py++) {
      for (let px = 0; px < Math.ceil(cols / colsPerPage); px++) {
        const c = canvas(W * scale, H * scale), g = c.getContext("2d");
        g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
        g.fillStyle = "#111"; g.font = `${font * scale}px Arial`; g.textBaseline = "middle";
        g.fillText(`${name} · page ${py + 1},${px + 1}`, 40 * scale, 32 * scale);
        for (let r = 0; r < rowsPerPage; r++) {
          const row = rows[py * rowsPerPage + r];
          if (!row) continue;
          const y = (60 + r * rowH) * scale;
          g.strokeStyle = "#ddd"; g.lineWidth = 1;
          for (let col = 0; col < colsPerPage; col++) {
            const x = (40 + col * colW) * scale;
            g.strokeRect(x, y, colW * scale, rowH * scale);
            g.fillText(String(row[px * colsPerPage + col] ?? "").slice(0, 60), x + 6 * scale, y + rowH * scale / 2, colW * scale - 12 * scale);
          }
        }
        const png = await out.embedPng(await blob(c));
        out.addPage([W, H]).drawImage(png, { x: 0, y: 0, width: W, height: H });
      }
    }
  }
  return { files: [item(f.name.replace(/\.xlsx?$/i, ".pdf"), new Blob([await out.save()], { type: "application/pdf" }))], text: "Cell contents are drawn onto pages for visual review." };
}

async function htmlToPdf(f, o, status) {
  return { files: [item(f.name.replace(/\.html?$/i, ".pdf"), new Blob([await htmlPages(await f.text(), o.PageSize === "Letter" ? 612 : 595, o.PageSize === "Letter" ? 792 : 842, +o.Margin || 40, status)], { type: "application/pdf" }))] };
}

async function protectPdf(f, o) {
  const password = o.Password;
  if (!password || password.length < 6) throw Error("Enter a user password of at least 6 characters");
  const doc = await openPdf(f);
  const PDFDocument = await cantoo();
  doc.encrypt({
    userPassword: password,
    ownerPassword: o.Owner || password,
    algorithm: o.Algorithm === "AES-128" ? "AES-128" : "AES-256",
  });
  const bytes = await doc.save();
  await PDFDocument.load(bytes, { password });
  return { files: [item(f.name.replace(/\.pdf$/i, "-protected.pdf"), new Blob([bytes], { type: "application/pdf" }))], text: `Encrypted with ${o.Algorithm}. Opening requires the user password.` };
}

async function organizePdf(f, o, status) {
  const doc = await openPdf(f);
  const count = doc.getPageCount();
  const deleteList = parseList(o.Delete, count);
  const rotateList = parseList(o.RotatePages, count);
  const order = o.Order?.trim() ? parseList(o.Order, count).map((v) => v === "blank" ? "blank" : deleteList.includes(v) ? null : v).filter((v) => v !== null) : Array.from({ length: count }, (_, i) => i).filter((i) => !deleteList.includes(i));
  if (!order.length) throw Error("No pages remain after deletion");
  for (const i of rotateList) doc.getPage(i)?.setRotation((doc.getPage(i).getRotation().angle + +o.Rotate) % 360);
  const PDFDocument = await cantoo();
  const out = await PDFDocument.create();
  const inserted = parseList(o.InsertBlank, order.length + 1);
  let blankCount = 0;
  for (const [i, entry] of order.entries()) {
    if (inserted.includes(i + 1)) {
      out.addPage([595, 842]);
      blankCount++;
    }
    status(`Arranging page ${i + 1}`);
    if (entry === "blank") {
      out.addPage([595, 842]);
      blankCount++;
    } else {
      const [copied] = await out.copyPages(doc, [entry]);
      out.addPage(copied);
    }
  }
  if (inserted.includes(order.length + 1)) {
    out.addPage([595, 842]);
    blankCount++;
  }
  return { files: [item(f.name.replace(/\.pdf$/i, "-organized.pdf"), new Blob([await out.save()], { type: "application/pdf" }))], text: `${out.getPageCount()} pages (${blankCount} blank inserted).` };
}

async function pdfToPdfA(f, o) {
  const doc = await openPdf(f);
  if (doc.isEncrypted) throw Error("Decrypt the PDF first. PDF/A forbids encryption.");
  doc.setTitle(doc.getTitle() || f.name.replace(/\.pdf$/i, ""));
  doc.setProducer("TOOLBOX browser PDF/A preparation");
  doc.convertToPDFA({ conformance: o.Conformance });
  const bytes = await doc.save();
  return {
    files: [item(f.name.replace(/\.pdf$/i, `-pdfa-${o.Conformance.toLowerCase()}.pdf`), new Blob([bytes], { type: "application/pdf" }))],
    text: `PDF/A-${o.Conformance} structural components added (OutputIntent, sRGB ICC, XMP, document ID). Full conformance is not certified; validate with veraPDF, especially for embedded fonts and transparency.`,
  };
}

async function repairPdf(f, o, status) {
  const PDFDocument = await cantoo();
  try {
    status("Attempting structural rebuild");
    const doc = await PDFDocument.load(await f.arrayBuffer(), { ignoreEncryption: true, updateMetadata: false });
    const bytes = await doc.save({ useObjectStreams: false });
    if (bytes.length > 500 && doc.getPageCount() > 0) {
      return { files: [item(f.name.replace(/\.pdf$/i, "-repaired.pdf"), new Blob([bytes], { type: "application/pdf" }))], text: `Rebuilt ${doc.getPageCount()} page(s) from readable PDF objects.` };
    }
  } catch (e) {
    status("Rebuild failed; trying page recovery: " + e.message.slice(0, 80));
  }
  const lib = await pdfjs();
  const doc = await lib.getDocument({ data: await f.arrayBuffer(), isEvalSupported: false, stopAtErrors: false });
  const out = await PDFDocument.create();
  let recovered = 0;
  try {
    for (let p = 1; p <= doc.numPages; p++) {
      status(`Recovering page ${p} of ${doc.numPages}`);
      try {
        const page = await doc.getPage(p);
        const c = await pageImage(page, 1.5);
        const png = await out.embedPng(await blob(c));
        out.addPage([page.getViewport({ scale: 1 }).width, page.getViewport({ scale: 1 }).height]).drawImage(png, { x: 0, y: 0, width: page.getViewport({ scale: 1 }).width, height: page.getViewport({ scale: 1 }).height });
        recovered++;
      } catch { /* unreadable page */ }
    }
  } finally {
    await doc.destroy();
  }
  if (!recovered) throw Error("Recovery unsuccessful: no readable pages or text objects could be extracted from this file.");
  return { files: [item(f.name.replace(/\.pdf$/i, "-recovered.pdf"), new Blob([await out.save()], { type: "application/pdf" }))], text: `Recovered ${recovered} page(s) as rendered images. Original editable structure could not be restored.` };
}

async function pageNumbers(f, o) {
  const doc = await openPdf(f);
  const font = await doc.embedFont((await load("@cantoo-pdf-lib")).StandardFonts.Helvetica);
  const start = Number.isFinite(+o.Start) ? +o.Start : 1;
  for (let i = 0; i < doc.getPageCount(); i++) {
    if (o.SkipFirst === "Yes" && i === 0) continue;
    const page = doc.getPage(i);
    const n = i + start;
    const label = o.Format === "Page 1" ? `Page ${n}` : o.Format === "1 / N" ? `${n} / ${doc.getPageCount()}` : String(n);
    const size = 11;
    const width = font.widthOfTextAtSize(label, size);
    const x = o.Position.includes("right") ? page.getWidth() - width - 36 : (page.getWidth() - width) / 2;
    const y = o.Position.includes("Top") ? page.getHeight() - 32 : 24;
    page.drawText(label, { x, y, size, font, color: { type: "RGB", red: 0.15, green: 0.15, blue: 0.15 } });
  }
  return { files: [item(f.name.replace(/\.pdf$/i, "-numbered.pdf"), new Blob([await doc.save()], { type: "application/pdf" }))], text: `Numbered ${doc.getPageCount()} page(s).` };
}

async function watermarkPdf(fs, o, status) {
  const f = fs[0];
  const doc = await openPdf(f);
  const pages = o.Pages ? parseList(o.Pages, doc.getPageCount()) : Array.from({ length: doc.getPageCount() }, (_, i) => i);
  const font = await doc.embedFont((await load("@cantoo-pdf-lib")).StandardFonts.HelveticaBold);
  const useImage = o.Source === "Image (second file)";
  let img = null;
  if (useImage) {
    if (!fs[1]) throw Error("Upload a PNG or JPG watermark as the second file");
    img = fs[1].type === "image/jpeg" ? await doc.embedJpg(await fs[1].arrayBuffer()) : await doc.embedPng(await fs[1].arrayBuffer());
  }
  const opacity = Math.max(0, Math.min(1, (+o.Opacity || 35) / 100));
  const rotation = ((+o.Rotation || 0) * Math.PI) / 180;
  for (const i of pages) {
    status(`Watermarking page ${i + 1}`);
    const page = doc.getPage(i);
    if (useImage) {
      const w = page.getWidth() * Math.max(5, Math.min(120, +o.Size || 48)) / 100;
      const h = w * (img.height / img.width);
      page.drawImage(img, { x: (page.getWidth() - w) / 2, y: (page.getHeight() - h) / 2, width: w, height: h, opacity, rotate: { angle: rotation } });
    } else {
      const size = Math.max(8, Math.min(180, +o.Size || 48));
      const text = o.Text || "TOOLBOX";
      const w = font.widthOfTextAtSize(text, size);
      const hex = (o.Color || "#888888").replace("#", "");
      const rgb = { type: "RGB", red: parseInt(hex.slice(0, 2), 16) / 255, green: parseInt(hex.slice(2, 4), 16) / 255, blue: parseInt(hex.slice(4, 6), 16) / 255 };
      page.drawText(text, { x: (page.getWidth() - w) / 2, y: page.getHeight() / 2 - size / 2, size, font, color: rgb, opacity, rotate: { angle: rotation } });
    }
  }
  return { files: [item(f.name.replace(/\.pdf$/i, "-watermarked.pdf"), new Blob([await doc.save()], { type: "application/pdf" }))], text: `Watermarked ${pages.length} page(s).` };
}

async function comparePdf(fs, o, status) {
  const lib = await pdfjs();
  const buffers = await Promise.all(fs.slice(0, 2).map((f) => f.arrayBuffer()));
  const [a, b] = await Promise.all(buffers.map((data) => lib.getDocument({ data, isEvalSupported: false }).promise));
  return compareLoaded(lib, a, b, o, status);
}

async function compareLoaded(lib, a, b, o, status) {
  const files = [];
  const max = Math.min(a.numPages, b.numPages);
  if (o.Output !== "Text diff only") {
    const PDFDocument = await cantoo();
    const out = await PDFDocument.create();
    for (let i = 1; i <= max; i++) {
      status(`Comparing page ${i} of ${max}`);
      const [pa, pb] = await Promise.all([a.getPage(i), b.getPage(i)]);
      const va = pa.getViewport({ scale: 1 }), vb = pb.getViewport({ scale: 1 });
      const width = Math.max(va.width, vb.width), height = Math.max(va.height, vb.height);
      const c = canvas(width * 2 + 30, height + 50), g = c.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = "#222"; g.font = "bold 16px Arial";
      g.fillText("First PDF · page " + i, 10, 24);
      g.fillText("Second PDF · page " + i, width + 20, 24);
      const ca = canvas(va.width, va.height); await pa.render({ canvasContext: ca.getContext("2d"), viewport: va }).promise;
      const cb = canvas(vb.width, vb.height); await pb.render({ canvasContext: cb.getContext("2d"), viewport: vb }).promise;
      g.drawImage(ca, 0, 40); g.drawImage(cb, width + 20, 40);
      const png = await out.embedPng(await blob(c));
      out.addPage([c.width, c.height]).drawImage(png, { x: 0, y: 0, width: c.width, height: c.height });
    }
    files.push(item("comparison.pdf", new Blob([await out.save()], { type: "application/pdf" })));
  }
  if (o.Output !== "Visual only") {
    const diff = (await load("diff")).diffWordsWithSpace;
    const getText = async (doc) => {
      let all = "";
      for (let i = 1; i <= doc.numPages; i++) {
        const content = await (await doc.getPage(i)).getTextContent();
        all += content.items.map((x) => x.str).join(" ") + "\n\n";
      }
      return all;
    };
    const parts = diff(await getText(a), await getText(b), { timeout: 3000 });
    const summary = `${a.numPages} vs ${b.numPages} pages. Differences: ${parts.filter((p) => p.added || p.removed).length}\n\n` +
      parts.map((p) => p.added ? `[+ ${p.value}]` : p.removed ? `[- ${p.value}]` : p.value).join("");
    files.push(item("text-diff.txt", summary));
  }
  await Promise.all([a.destroy(), b.destroy()]);
  return { files, text: `Compared ${a.numPages} and ${b.numPages} pages (${max} paired visually).` };
}

const glossary = {
  Spanish: { hello: "hola", world: "mundo", the: "el", and: "y", of: "de", to: "a", in: "en", for: "para", with: "con", you: "usted", document: "documento", report: "informe", summary: "resumen", page: "página", total: "total", date: "fecha", name: "nombre", thank: "gracias", please: "por favor", company: "empresa", project: "proyecto" },
  French: { hello: "bonjour", world: "monde", the: "le", and: "et", of: "de", to: "à", in: "dans", for: "pour", with: "avec", you: "vous", document: "document", report: "rapport", summary: "résumé", page: "page", total: "total", date: "date", name: "nom", thank: "merci", please: "s'il vous plaît", company: "entreprise", project: "projet" },
  German: { hello: "hallo", world: "Welt", the: "der", and: "und", of: "von", to: "zu", in: "in", for: "für", with: "mit", you: "Sie", document: "Dokument", report: "Bericht", summary: "Zusammenfassung", page: "Seite", total: "Gesamt", date: "Datum", name: "Name", thank: "danke", please: "bitte", company: "Unternehmen", project: "Projekt" },
};
const langCode = { Spanish: "es", French: "fr", German: "de" };

async function translatePdf(f, o, status) {
  const pages = await textItems(f, status);
  const source = pages.map((p) => linesFrom(p.items).map((l) => l.text).join("\n")).join("\n\n");
  if (!source.trim()) throw Error("No selectable text found to translate");
  let translated = "";
  let method = "";
  if (o.Method === "Browser Translator API") {
    if (!("Translator" in globalThis)) throw Error("This browser does not expose the local Translator API. Use Offline glossary instead. No cloud translation service is called.");
    const pair = { source: "en", target: langCode[o.Target] };
    const availability = await Translator.availability(pair);
    if (availability === "unavailable") throw Error("The local translation language pack is unavailable. Use Offline glossary.");
    status(availability === "downloadable" ? "Downloading local language pack" : "Loading local translator");
    const translator = await Translator.create(pair);
    translated = await translator.translate(source.slice(0, 60000));
    translator.destroy?.();
    method = "Chrome local Translator API";
  } else {
    let pairs = { ...glossary[o.Target] };
    if (o.PhraseMap?.trim()) {
      for (const line of o.PhraseMap.split(/\r?\n/)) {
        const [from, to] = line.split(/\s*=>\s*/);
        if (from && to) pairs[from.trim().toLowerCase()] = to.trim();
      }
    }
    let hits = 0;
    const keys = Object.keys(pairs).sort((a, b) => b.length - a.length);
    translated = source.replace(/[A-Za-z]+/g, (word) => {
      const key = word.toLowerCase();
      const value = pairs[key];
      if (!value) return word;
      hits++;
      if (word[0] === word[0].toUpperCase()) return value[0].toUpperCase() + value.slice(1);
      return value;
    });
    if (!hits) throw Error("No glossary words matched. Add phrase pairs in PhraseMap (source => translation) or use a browser with the local Translator API.");
    method = `Offline ${o.Target} glossary (${hits} word/phrase substitutions)`;
  }
  const PDFDocument = await cantoo();
  const out = await PDFDocument.create();
  const font = await out.embedFont((await load("@cantoo-pdf-lib")).StandardFonts.Helvetica);
  let page = out.addPage([595, 842]), y = 800;
  for (const para of translated.split(/\n\s*\n/)) {
    for (const raw of para.split("\n")) {
      let line = "";
      for (const word of raw.split(/\s+/)) {
        if (font.widthOfTextAtSize(line + " " + word, 11) > 515 && line) {
          const safe = line.replace(/[^\x20-\x7e]/g, "?");
          page.drawText(safe, { x: 40, y, size: 11, font });
          y -= 16;
          line = word;
          if (y < 50) { page = out.addPage([595, 842]); y = 800; }
        } else line = (line + " " + word).trim();
      }
      if (line) {
        page.drawText(line.replace(/[^\x20-\x7e]/g, "?"), { x: 40, y, size: 11, font });
        y -= 16;
      }
      if (y < 50) { page = out.addPage([595, 842]); y = 800; }
    }
    y -= 10;
  }
  const note = `${method}. Layout is reconstructed as plain text; accents and non-Latin scripts may be substituted.`;
  return {
    files: [item(f.name.replace(/\.pdf$/i, `-${o.Target.toLowerCase()}.pdf`), new Blob([await out.save()], { type: "application/pdf" })), item("translation.txt", translated + "\n\nMethod: " + note)],
    text: note,
  };
}

async function pdfToMarkdown(f, o, status) {
  const pages = await textItems(f, status);
  const sizes = pages.flatMap((p) => p.items.map((i) => i.height));
  const median = sizes.sort((a, b) => a - b)[Math.floor(sizes.length / 2)] || 11;
  const blocks = [];
  for (const [pi, page] of pages.entries()) {
    const lines = linesFrom(page.items);
    if (o.Mode === "Plain text") {
      blocks.push(lines.map((l) => l.text).join("\n"));
      continue;
    }
    let paragraph = [];
    const flush = () => {
      if (paragraph.length) {
        blocks.push(paragraph.join(" "));
        paragraph = [];
      }
    };
    for (const line of lines) {
      const bullet = /^\s*([•·\-*]|\d+[.)])\s+/.test(line.text);
      const heading = line.size > median * 1.3 && line.text.length < 120;
      if (bullet || heading) flush();
      if (heading) blocks.push(`${line.size > median * 1.7 ? "#" : "##"} ${line.text.trim()}`);
      else if (bullet) blocks.push(`- ${line.text.replace(/^\s*([•·\-*]|\d+[.)])\s+/, "").trim()}`);
      else paragraph.push(line.text.trim());
    }
    flush();
    if (pi < pages.length - 1) blocks.push("---");
  }
  const md = blocks.join("\n\n") + "\n";
  if (!md.trim() || md === "---\n") throw Error("No extractable text found. OCR is required for scanned PDFs.");
  return { text: md, ext: "md" };
}

export async function pdfPro(id, fs, o, status) {
  const f = fs[0];
  switch (id) {
    case 117: return pdfToWord(f, o, status);
    case 118: return pdfToPptx(f, o, status);
    case 119: return pdfToExcel(f, o, status);
    case 120: return wordToPdf(f, o, status);
    case 121: return powerpointToPdf(f, o, status);
    case 122: return excelToPdf(f, o, status);
    case 125: return watermarkPdf(fs, o, status);
    case 126: return htmlToPdf(f, o, status);
    case 127: return protectPdf(f, o);
    case 128: return organizePdf(f, o, status);
    case 129: return pdfToPdfA(f, o);
    case 130: return repairPdf(f, o, status);
    case 131: return pageNumbers(f, o);
    case 133: return comparePdf(fs, o, status);
    case 137: return translatePdf(f, o, status);
    case 138: return pdfToMarkdown(f, o, status);
    default: throw Error("Unsupported PDF tool");
  }
}
