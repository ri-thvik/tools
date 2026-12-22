import JSZip from "jszip";
import { readFile, readdir, writeFile } from "node:fs/promises";
const z = new JSZip();
async function add(path) {
  if (path === "public/toolbox-source.zip") return;
  const dir = await readdir(path).catch(() => null);
  if (dir) {
    for (const child of dir.sort()) await add(path + "/" + child);
  } else z.file(path, await readFile(path));
}
for (const file of [
  "src",
  "api",
  "lib",
  "public",
  "tests",
  "LICENSES",
  "README.md",
  "PROGRESS.md",
  "CREATIVE-AUDIT.md",
  "DONATIONS.md",
  "package.json",
  "package-lock.json",
  "vite.config.ts",
  "tsconfig.json",
  "index.html",
  "modules.mjs",
  "package-source.mjs",
  "netlify.toml",
  "vercel.json",
  ".env.example",
  ".gitignore",
])
  await add(file);
const out = await z.generateAsync({
  type: "nodebuffer",
  compression: "DEFLATE",
});
const check = await JSZip.loadAsync(out, { checkCRC32: true });
console.log(
  "Checked source archive",
  Object.keys(check.files).length,
  "entries",
  out.length,
  "bytes",
);
await writeFile("public/toolbox-source.zip", out);
