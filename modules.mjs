import { build } from "esbuild";
import { copyFile, mkdir } from "node:fs/promises";
const modules = [
  "@imgly/background-removal",
  "mathjs",
  "xlsx",
  "pdf-lib",
  "pdfjs-dist",
  "sql-formatter",
  "prettier/standalone",
  "prettier/plugins/html",
  "prettier/plugins/postcss",
  "prettier/plugins/babel",
  "prettier/plugins/estree",
  "tesseract.js",
  "exifr",
  "file-type",
  "jszip",
  "chroma-js",
  "papaparse",
  "qrcode",
  "highlight.js/lib/core",
  "highlight.js/lib/languages/javascript",
  "changedpi",
  "marked",
  "diff",
  "dompurify",
  "@cantoo/pdf-lib",
  "docx",
  "mammoth",
  "pptxgenjs",
  "html-to-image",
];
await mkdir("public/modules", { recursive: true });
for (const name of modules) {
  const file = name.replace(/\//g, "-");
  await build({
    entryPoints: [name],
    bundle: true,
    platform: "browser",
    format: "esm",
    minify: true,
    outfile: `public/modules/${file}.js`,
    target: "es2020",
    legalComments: "eof",
  });
}
await copyFile(
  "node_modules/pdfjs-dist/build/pdf.worker.min.mjs",
  "public/modules/pdf.worker.min.mjs",
);
await build({
  entryPoints: ["@tensorflow/tfjs"],
  bundle: true,
  platform: "browser",
  format: "esm",
  minify: true,
  outfile: "public/modules/tf.js",
  target: "es2020",
});
for (const scale of [2, 4]) {
  await mkdir(`public/modules/x${scale}`, { recursive: true });
  for (const name of ["model.json", "group1-shard1of1.bin"])
    await copyFile(
      `node_modules/@upscalerjs/esrgan-slim/models/x${scale}/${name}`,
      `public/modules/x${scale}/${name}`,
    );
}
