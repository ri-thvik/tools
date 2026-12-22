export const load = (name) =>
  typeof window === "undefined"
    ? import(/* @vite-ignore */ name)
    : import(/* @vite-ignore */ "/modules/" + name.replace(/\//g, "-") + ".js");
export function save(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name.replace(/[\\/:*?"<>|]/g, "_");
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export const size = (n) =>
  n < 1024
    ? n + " B"
    : n < 1048576
      ? (n / 1024).toFixed(1) + " KB"
      : (n / 1048576).toFixed(2) + " MB";
export function canvas(w, h) {
  if (!(w > 0 && h > 0) || w * h > 32000000 || Math.max(w, h) > 16000)
    throw Error(
      "Unsupported dimensions (maximum 32 megapixels and 16000 px per side)",
    );
  const c = document.createElement("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  return c;
}
export const blob = (c, f = "png", q = 0.9) =>
  new Promise((resolve, reject) =>
    c.toBlob(
      (b) => (b ? resolve(b) : reject(Error("Image export failed"))),
      f === "jpg" ? "image/jpeg" : "image/" + f,
      q,
    ),
  );
export async function zip(items) {
  const Z = (await load("jszip")).default,
    z = new Z();
  items.forEach(({ name, data }) => {
    const base = name.replace(/[\\/:*?"<>|]/g, "_");
    let safe = base;
    let count = 1;
    while (z.file(safe)) safe = count++ + "-" + base;
    z.file(safe, data);
  });
  return z.generateAsync({ type: "blob" });
}
export const item = (name, data) => ({
  name,
  data:
    typeof data === "string" ? new Blob([data], { type: "text/plain" }) : data,
});
export const read = (f) =>
  new Promise((res, rej) => {
    let r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(f);
  });
export const image = async (f) => {
  if (!f) throw Error("Choose an image");
  const i = await createImageBitmap(f);
  if (i.width * i.height > 32000000) throw Error("Image exceeds 32 megapixels");
  return i;
};
export const digest = async (buffer, algorithm = "SHA-256") =>
  Array.from(
    new Uint8Array(await crypto.subtle.digest(algorithm, buffer)),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
export async function colors(v) {
  const c = (await load("chroma-js")).default(v);
  return [c.hex(), c.css(), c.css("hsl")].join(" · ");
}
export async function ocr(f, status) {
  const { recognize } = (await load("tesseract.js")).default;
  return (
    await recognize(f, "eng", {
      logger: (m) =>
        status(m.status + " " + Math.round(m.progress * 100) + "%"),
    })
  ).data.text;
}
