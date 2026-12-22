import chrome from "@sparticuz/chromium";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const b = await chromium.launch(
  process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : {
        args: chrome.args.filter((a) => !a.includes("disable-web-security")),
        executablePath: await chrome.executablePath(),
      },
);
const p = await b.newPage();
p.setDefaultTimeout(40000);
p.on("pageerror", (e) => console.log("error:", e.message));
const base = "http://localhost:4173/tools/";
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
async function inspect(btn) {
  const task = p.waitForEvent("download");
  await click(btn);
  const data = await fs.readFile(await (await task).path());
  return p.evaluate(async (base64) => {
    const i = new Image();
    i.src = "data:image/png;base64," + base64;
    await i.decode();
    const c = document.createElement("canvas");
    c.width = i.width;
    c.height = i.height;
    const g = c.getContext("2d");
    g.drawImage(i, 0, 0);
    const d = g.getImageData(0, 0, i.width, i.height).data;
    let red = 0,
      green = 0,
      white = 0;
    for (let n = 0; n < d.length; n += 4) {
      if (d[n] > 220 && d[n + 1] < 30) red++;
      if (d[n] < 30 && d[n + 1] > 220) green++;
      if (d[n] > 220 && d[n + 1] > 220 && d[n + 2] > 220) white++;
    }
    return { w: i.width, h: i.height, red, green, white };
  }, data.toString("base64"));
}
try {
  await p.goto(base + "photo-collage-maker");
  const files = await Promise.all(
    ["#ff0000", "#00ff00"].map(async (color) => ({
      name: color + ".png",
      mimeType: "image/png",
      buffer: Buffer.from(
        await p.evaluate((col) => {
          const c = document.createElement("canvas");
          c.width = 48;
          c.height = 32;
          const g = c.getContext("2d");
          g.fillStyle = col;
          g.fillRect(0, 0, 48, 32);
          return c.toDataURL().split(",")[1];
        }, color),
        "base64",
      ),
    })),
  );
  const upload = async (f) => {
    await p.locator("input[type=file]").first().setInputFiles(f);
    await p.waitForTimeout(300);
  };
  await upload(files);
  const collage = await inspect("Export");
  console.log("Collage:", collage);
  assert(collage.red > 10000 && collage.green > 10000);
  await p.goto(base + "youtube-thumbnail-maker");
  await upload(files[0]);
  await click("+ Text");
  const thumb = await inspect("Export");
  console.log("Thumbnail:", thumb);
  assert(
    thumb.red > 10000 &&
      thumb.white > 100 &&
      thumb.w === 1280 &&
      thumb.h === 720,
  );
  await click("Undo");
  await p.waitForTimeout(250);
  const undone = await inspect("Export");
  assert.equal(undone.white, 0);
  await click("Redo");
  await p.waitForTimeout(250);
  assert((await inspect("Export")).white > 100);
  console.log("Undo and redo verified");
  for (const k of [2, 4]) {
    await p.goto(base + "image-upscaler");
    await upload(files[0]);
    await p.getByLabel("Engine").selectOption("ESRGAN Slim");
    await p
      .getByLabel("Mode", { exact: false })
      .first()
      .selectOption(String(k));
    await click("Process");
    await p.locator(".work h2,.err").first().waitFor();
    if (await p.locator(".err").count())
      throw Error(await p.locator(".err").textContent());
    const info = await inspect(
      await p.getByRole("button", { name: /^Download/ }).innerText(),
    );
    console.log("ESRGAN", k, info);
    assert(info.w === 48 * k && info.h === 32 * k && info.red > 500);
  }
} finally {
  await b.close();
}
