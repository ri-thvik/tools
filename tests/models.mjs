import chrome from "@sparticuz/chromium";
import { chromium } from "playwright";
import { PDFDocument } from "pdf-lib";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const b = await chromium.launch({
  args: chrome.args.filter((a) => !a.includes("disable-web-security")),
  executablePath: await chrome.executablePath(),
});
const p = await b.newPage({ ignoreHTTPSErrors: true });
p.setDefaultTimeout(85000);
p.on("pageerror", (e) => console.log("browser error", e.message));
p.on("requestfailed", (r) =>
  console.log("failed", r.url().slice(0, 120), r.failure()),
);
const base = "http://localhost:4173/tools/";
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
let mask;
const results = [];
try {
  for (const route of [
    "image-to-text",
    "pdf-ocr",
    "ai-background-remover",
    "text-behind-image",
    "background-changer",
    "background-blur",
  ]) {
    try {
      await p.goto(base + route);
      const input = p.locator("input[type=file]").first();
      if (["image-to-text", "pdf-ocr"].includes(route)) {
        const png = Buffer.from(
          await p.evaluate(() => {
            let c = document.createElement("canvas");
            c.width = 680;
            c.height = 170;
            const g = c.getContext("2d");
            g.fillStyle = "white";
            g.fillRect(0, 0, 680, 170);
            g.fillStyle = "black";
            g.font = "bold 82px sans-serif";
            g.fillText("HELLO WORLD", 25, 110);
            return c.toDataURL().split(",")[1];
          }),
          "base64",
        );
        const pdf = await PDFDocument.create();
        pdf
          .addPage([680, 170])
          .drawImage(await pdf.embedPng(png), { x: 0, y: 0 });
        const f =
          route === "pdf-ocr"
            ? {
                name: "scan.pdf",
                mimeType: "application/pdf",
                buffer: Buffer.from(await pdf.save()),
              }
            : { name: "text.png", mimeType: "image/png", buffer: png };
        await input.setInputFiles(f);
        await click("Process");
        await p.locator("pre,.err").first().waitFor();
        const text = await p.locator("pre,.err").first().textContent();
        console.log(route, text);
        assert.match(text, /HELLO WORLD/);
      } else {
        await input.setInputFiles(process.env.PORTRAIT || "/tmp/portrait.jpg");
        await click("Detect subject");
        await p
          .locator(".err, .work p")
          .filter({ hasText: /ready|unavailable|error/i })
          .first()
          .waitFor();
        const message = await p.locator(".work").innerText();
        if (!message.includes("mask ready")) throw Error(message.slice(-400));
        const dl = p.waitForEvent("download");
        await click("Download");
        const data = await fs.readFile(await (await dl).path());
        const pix = await p.evaluate(
          async ({ base64, mask, photo64 }) => {
            const img = new Image();
            img.src = "data:image/png;base64," + base64;
            await img.decode();
            const c = document.createElement("canvas");
            c.width = img.width;
            c.height = img.height;
            const g = c.getContext("2d");
            g.drawImage(img, 0, 0);
            const p = g.getImageData(0, 0, c.width, c.height).data;
            let clear = 0,
              solid = 0;
            for (let i = 3; i < p.length; i += 4) {
              if (p[i] === 0) clear++;
              if (p[i] > 245) solid++;
            }
            let stable = 0,
              changed = 0,
              overlap = 0;
            if (mask) {
              const m = new Image();
              m.src = "data:image/png;base64," + mask;
              await m.decode();
              g.clearRect(0, 0, c.width, c.height);
              g.drawImage(m, 0, 0);
              const alpha = g.getImageData(0, 0, c.width, c.height).data;
              const photo = await (
                await fetch("data:image/jpeg;base64," + photo64)
              ).blob();
              g.drawImage(await createImageBitmap(photo), 0, 0);
              const src = g.getImageData(0, 0, c.width, c.height).data;
              const live = document
                .querySelector("canvas")
                .getContext("2d")
                .getImageData(0, 0, c.width, c.height).data;
              for (let i = 0; i < p.length; i += 4) {
                const diff =
                  Math.abs(p[i] - src[i]) +
                  Math.abs(p[i + 1] - src[i + 1]) +
                  Math.abs(p[i + 2] - src[i + 2]);
                if (alpha[i + 3] > 245 && diff < 12) stable++;
                if (alpha[i + 3] < 8 && diff > 30) changed++;
                if (
                  p[i] !== live[i] ||
                  p[i + 1] !== live[i + 1] ||
                  p[i + 2] !== live[i + 2]
                )
                  overlap++;
              }
            }
            return { clear, solid, stable, changed, overlap };
          },
          {
            base64: data.toString("base64"),
            mask,
            photo64: (
              await fs.readFile(process.env.PORTRAIT || "/tmp/portrait.jpg")
            ).toString("base64"),
          },
        );
        console.log("measure", route, pix);
        if (mask) {
          assert(pix.stable > 1000 && pix.changed > 100);
          assert.equal(pix.overlap, 0);
        } else mask = data.toString("base64");
        console.log(route, pix);
        if (route === "ai-background-remover")
          assert(pix.clear > 500 && pix.solid > 500);
      }
      results.push(route);
    } catch (e) {
      console.log(route, e.message.slice(0, 460));
      if (route === "ai-background-remover") break;
    }
  }
  console.log("Verified:", results);
  assert.equal(results.length, 6);
} finally {
  await b.close();
}
