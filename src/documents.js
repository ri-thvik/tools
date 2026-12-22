import { load } from "./common.js";
import { item, canvas, blob, image, ocr, digest } from "./common.js";
import { compare } from "./utilities.js";
export function pages(value, count) {
  if (!value?.trim()) return Array.from({ length: count }, (_, i) => i);
  const result = [];
  for (const range of value.split(",")) {
    const [a, b = a] = range.trim().split("-").map(Number);
    if (
      !/^\d+(?:-\d+)?$/.test(range.trim()) ||
      a < 1 ||
      b > count ||
      a > b ||
      result.length + b - a > 9999
    )
      throw Error("Invalid page range");
    for (let n = a; n <= b; n++) result.push(n - 1);
  }
  return result;
}
export async function render(file, o, status) {
  const lib = await load("pdfjs-dist");
  lib.GlobalWorkerOptions.workerSrc = "/modules/pdf.worker.min.mjs";
  const pdf = await lib.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
  }).promise;
  const list = pages(o.Pages, pdf.numPages),
    files = [],
    text = [];
  try {
    for (const i of list) {
      status(`Page ${i + 1} of ${pdf.numPages}`);
      const page = await pdf.getPage(i + 1);
      if (o.id === 10)
        text.push(
          (await page.getTextContent()).items
            .map((t) => t.str + (t.hasEOL ? "\n" : " "))
            .join(""),
        );
      else {
        const viewport = page.getViewport({ scale: o.id === 8 ? 0.23 : 1.8 }),
          c = canvas(viewport.width, viewport.height);
        await page.render({ canvasContext: c.getContext("2d"), viewport })
          .promise;
        if (o.id === 11) text.push(await ocr(c, status));
        else files.push(item(`page-${i + 1}.${o.Mode}`, await blob(c, o.Mode)));
      }
    }
    return text.length ? { text: text.join("\n\n") } : { files };
  } finally {
    await pdf.destroy();
  }
}
export async function documents(id, fs, o, status) {
  const f = fs[0],
    files = [];
  if (id <= 12) {
    if ([4, 10, 11].includes(id)) return render(f, { ...o, id }, status);
    const { PDFDocument, degrees } = await load("pdf-lib");
    let out = await PDFDocument.create();
    const emit = async (doc, name = "document") =>
      files.push(
        item(
          name + ".pdf",
          new Blob([await doc.save({ useObjectStreams: true })], {
            type: "application/pdf",
          }),
        ),
      );
    if (id === 5) {
      for (const file of fs) {
        const img = await image(file),
          c = canvas(img.width, img.height);
        c.getContext("2d").drawImage(img, 0, 0);
        const ref = await out.embedPng(await (await blob(c)).arrayBuffer()),
          w = o.Mode === "A4" ? 595 : img.width,
          h = o.Mode === "A4" ? 842 : img.height,
          k = Math.min(w / img.width, h / img.height),
          width = k * img.width,
          height = k * img.height;
        out
          .addPage([w, h])
          .drawImage(ref, {
            x: (w - width) / 2,
            y: (h - height) / 2,
            width,
            height,
          });
      }
    } else
      for (const file of fs) {
        const doc = await PDFDocument.load(await file.arrayBuffer(), {
          ignoreEncryption: id === 12,
          updateMetadata: false,
        });
        if (id === 12)
          return {
            text: doc.isEncrypted
              ? "Encrypted PDF. Unlock with the authorized password in your PDF reader before editing."
              : "No encryption detected. Local editing is supported.",
          };
        if (id === 9)
          return {
            text: JSON.stringify(
              {
                pages: doc.getPageCount(),
                title: doc.getTitle(),
                author: doc.getAuthor(),
                subject: doc.getSubject(),
                keywords: doc.getKeywords(),
                created: doc.getCreationDate(),
                modified: doc.getModificationDate(),
                creator: doc.getCreator(),
                producer: doc.getProducer(),
              },
              null,
              2,
            ),
          };
        const indices = pages(o.Pages, doc.getPageCount());
        if (id === 2) {
          const groups =
            o.Mode === "Individual"
              ? indices.map((i) => [i])
              : (o.Pages || `1-${doc.getPageCount()}`)
                  .split(",")
                  .map((r) => pages(r, doc.getPageCount()));
          for (const group of groups) {
            const part = await PDFDocument.create();
            (await part.copyPages(doc, group)).forEach((p) => part.addPage(p));
            await emit(part, "part-" + (files.length + 1));
          }
          return { files };
        }
        if (id === 6) {
          indices.forEach((i) => {
            const p = doc.getPage(i);
            p.setRotation(
              degrees((p.getRotation().angle + Number(o.Mode)) % 360),
            );
          });
          out = doc;
        } else
          (await out.copyPages(doc, indices)).forEach((p) => out.addPage(p));
      }
    await emit(out);
    if (id === 3 && files[0].data.size >= f.size)
      return {
        text: "No reduction possible with lossless page repacking. Original retained.",
        files: [item(f.name, f)],
      };
    return { files };
  }
  if (id >= 60 && id <= 67) {
    const papa = (await load("papaparse")).default;
    if (id === 65 || id === 66 || id === 67) {
      const X = await load("xlsx");
      if (id === 67) {
        const book = X.utils.book_new();
        X.utils.book_append_sheet(
          book,
          X.utils.aoa_to_sheet(papa.parse(await f.text()).data),
          "Data",
        );
        return {
          files: [
            item(
              "data.xlsx",
              new Blob([X.write(book, { type: "array", bookType: "xlsx" })]),
            ),
          ],
        };
      }
      const book = X.read(await f.arrayBuffer(), {
        sheetRows: id === 65 ? 1000 : 0,
      });
      const sheets = book.SheetNames.map((name) => ({
        name,
        rows: X.utils.sheet_to_json(book.Sheets[name], {
          header: 1,
          defval: "",
          raw: false,
        }),
      }));
      return {
        sheets,
        files: sheets.map((t) =>
          item(t.name + ".csv", papa.unparse(t.rows, { escapeFormulae: true })),
        ),
      };
    }
    const rows = papa.parse(await f.text(), { skipEmptyLines: true }).data,
      seen = new Set(),
      clean = [],
      duplicates = [];
    for (const r of rows) {
      const cells = r.map((x) => x.trim()),
        key = JSON.stringify(cells);
      if (cells.some(Boolean)) (seen.has(key) ? duplicates : clean).push(cells);
      seen.add(key);
    }
    if (id === 62)
      return {
        text: JSON.stringify(
          {
            rows: rows.length,
            columns: rows.reduce((n, r) => Math.max(n, r.length), 0),
            emptyCells: rows.flat().filter((s) => !s.trim()).length,
            duplicates: duplicates.length,
          },
          null,
          2,
        ),
      };
    const data = id === 61 ? clean : id === 63 ? duplicates : rows;
    return {
      sheets: [{ name: "Data", rows: data }],
      text: papa.unparse(data, { escapeFormulae: true }),
      ext: "csv",
    };
  }
  if (id === 89) return compare(await f.text(), await fs[1].text());
  if (id === 85) {
    const z = await (await load("jszip")).default.loadAsync(f);
    let total = 0;
    for (const e of Object.values(z.files)) {
      if (e.dir) continue;
      total += e._data.uncompressedSize;
      if (total > 150e6 || files.length >= 1000)
        throw Error("Archive exceeds extraction limits");
      files.push(item(e.name, await e.async("blob")));
    }
    if (!files.length) throw Error("Empty archive");
    return { files };
  }
  const groups = new Map(),
    rows = [];
  for (const [i, file] of fs.entries()) {
    status(`File ${i + 1} of ${fs.length}`);
    if (id === 83 || id === 84) {
      const ext = file.name.includes(".")
        ? "." + file.name.split(".").pop()
        : "";
      files.push(
        item(
          id === 84
            ? file.name
            : (o.Pattern || "file-#")
                .replace(/#/g, String(i + 1))
                .replace(
                  /\{name\}/g,
                  file.name.slice(0, file.name.length - ext.length),
                ) + ext,
          file,
        ),
      );
    } else if (id === 81)
      rows.push({
        name: file.name,
        type: file.type,
        size: file.size,
        modified: new Date(file.lastModified),
      });
    else if (id === 87)
      rows.push({
        name: file.name,
        detected:
          (await (await load("file-type")).fileTypeFromBlob(file)) ||
          "Unknown binary or plain text",
      });
    else {
      const hash = await digest(await file.arrayBuffer());
      groups.set(hash, [...(groups.get(hash) || []), file.name]);
    }
  }
  return files.length
    ? { files, archive: true }
    : {
        text: JSON.stringify(
          groups.size
            ? Object.fromEntries(
                [...groups].filter(
                  ([, names]) => id !== 86 || names.length > 1,
                ),
              )
            : rows,
          null,
          2,
        ),
      };
}
