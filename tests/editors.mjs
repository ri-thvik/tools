/*
 * Creative editor audit: every editor route must open without page errors,
 * expose controls specific to its purpose, and produce a real download.
 *
 * Run against `npm run preview` (port 4173):
 *   node tests/editors.mjs
 * On Windows/macOS set CHROMIUM_PATH to a local Chrome executable, otherwise
 * the Linux @sparticuz/chromium build is used.
 */
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";

const exe = process.env.CHROMIUM_PATH;
let launch = { executablePath: exe };
if (!exe) {
  const chrome = (await import("@sparticuz/chromium")).default;
  launch = {
    args: chrome.args.filter((a) => !a.includes("disable-web-security")),
    executablePath: await chrome.executablePath(),
  };
}
const browser = await chromium.launch(launch);
const page = await browser.newPage();
await page.setViewportSize({ width: 1440, height: 1000 });
page.setDefaultTimeout(30000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const base = "http://localhost:4173/tools/";

async function imageFile(color = "#ff0000", w = 320, h = 200) {
  const base64 = await page.evaluate(
    ({ color, w, h }) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const g = c.getContext("2d");
      g.fillStyle = color;
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#fff";
      g.font = "bold 40px sans-serif";
      g.fillText("TEST", 20, h / 2);
      return c.toDataURL().split(",")[1];
    },
    { color, w, h },
  );
  return {
    name: "test.png",
    mimeType: "image/png",
    buffer: Buffer.from(base64, "base64"),
  };
}

async function upload(file) {
  await page.locator("input[type=file]").first().setInputFiles(file);
  await page.waitForTimeout(250);
}

async function exportAndRead(name) {
  const task = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const download = await task;
  const data = await fs.readFile(await download.path());
  const info = await page.evaluate(async (base64) => {
    const img = new Image();
    img.src = "data:image/png;base64," + base64;
    await img.decode();
    return { w: img.width, h: img.height, bytes: base64.length };
  }, data.toString("base64"));
  console.log(name, download.suggestedFilename(), info);
  assert(info.w > 0 && info.h > 0);
}

try {
  const cases = [
    ["text-on-image", "layering typography", "Layout"],
    ["photo-collage-maker", "Layout", "Typography"],
    ["meme-generator", "Captions", "Platform & size"],
    ["youtube-thumbnail-maker", "Copy", "Captions"],
    ["social-media-post-maker", "Platform & size", "Typography"],
    ["simple-logo-maker", "Brand", "Captions"],
    ["image-overlay-tool", "Layers", "Layout"],
    ["screenshot-editor", "Frame", "Captions"],
    ["qr-code-generator", "QR content", "Typography"],
  ];

  for (const [route, own, foreign] of cases) {
    await page.goto(base + route);
    await page.locator(".panel.work").waitFor();
    const body = (await page.locator(".panel.work").innerText()).toLowerCase();
    assert(body.includes(own.toLowerCase()), `${route} is missing its ${own} section`);
    assert(
      !body.includes(foreign.toLowerCase()),
      `${route} unexpectedly shows ${foreign}`,
    );
    assert.equal(errors.length, 0, `${route}: ${errors.join("; ")}`);
    console.log(route, "interface ok");
  }

  // Text on Image: upload, add a layer, export.
  await page.goto(base + "text-on-image");
  await upload(await imageFile());
  await page.getByRole("button", { name: "+ Add text layer" }).click();
  await exportAndRead("text-on-image");

  // Collage: two photos must both be placed automatically.
  await page.goto(base + "photo-collage-maker");
  await page.locator("input[type=file]").first().setInputFiles([
    await imageFile("#ff0000"),
    await imageFile("#00ff00"),
  ]);
  await page.waitForTimeout(300);
  const thumb = page.locator(".c-thumbs img").first();
  await thumb.waitFor();
  assert(await thumb.evaluate((i) => i.naturalWidth > 0), "collage thumbnail failed to load");
  await exportAndRead("photo-collage-maker");

  // Meme: upload and export.
  await page.goto(base + "meme-generator");
  await upload(await imageFile("#3355ff"));
  await exportAndRead("meme-generator");

  // Thumbnail: + Text, undo, redo, export.
  await page.goto(base + "youtube-thumbnail-maker");
  await upload(await imageFile("#cc2222", 640, 360));
  await page.getByRole("button", { name: "+ Text", exact: true }).click();
  await exportAndRead("youtube-thumbnail-maker");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Redo", exact: true }).click();

  // Social post.
  await page.goto(base + "social-media-post-maker");
  await page.locator("input[type=file]").first().setInputFiles(await imageFile("#8844aa"));
  await page.waitForTimeout(250);
  await exportAndRead("social-media-post-maker");

  // Logo needs no upload.
  await page.goto(base + "simple-logo-maker");
  await exportAndRead("simple-logo-maker");

  // QR code generator: live preview and PNG export.
  await page.goto(base + "qr-code-generator");
  await page.waitForFunction(
    () => document.querySelector(".qr-preview")?.width === 512,
  );
  await exportAndRead("qr-code-generator");

  // Overlay: two stacked images.
  await page.goto(base + "image-overlay-tool");
  await page.locator("input[type=file]").first().setInputFiles([
    await imageFile("#ff8800"),
    await imageFile("#0088ff"),
  ]);
  await page.waitForTimeout(300);
  await exportAndRead("image-overlay-tool");

  // Screenshot mockup with a drawn redaction annotation.
  await page.goto(base + "screenshot-editor");
  await upload(await imageFile("#444444", 800, 500));
  await page.getByRole("button", { name: "Redact", exact: true }).click();
  const box = await page.locator(".c-canvas").boundingBox();
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.35);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.5, { steps: 5 });
  await page.mouse.up();
  await page.getByText("1 annotation(s)").waitFor();
  await exportAndRead("screenshot-editor");

  assert.equal(errors.length, 0, errors.join("; "));
  console.log("All creative editors passed.");
} finally {
  await browser.close();
}
