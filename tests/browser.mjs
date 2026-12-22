import chromium from "@sparticuz/chromium";
import { chromium as pw } from "playwright";
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";
import JSZip from "jszip";
const browser = await pw.launch(
  process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : {
        args: chromium.args,
        executablePath: await chromium.executablePath(),
      },
);
const page = await browser.newPage({
  viewport: { width: 1440, height: 980 },
  acceptDownloads: true,
});
page.setDefaultTimeout(8000);
page.on("pageerror", (e) => console.log("BROWSER ERROR", e.message));
const $ = (s) => page.locator(s),
  click = (t) =>
    page.getByRole("button", { name: t, exact: true }).first().click();
const base = "http://localhost:4173";
const done = [],
  failed = [];
try {
  await page.goto(base);
  await $("article").first().waitFor();
  assert.equal(await $("article").count(), 12);
  assert.equal(await $("html").getAttribute("data-theme"), "dark");
  await click("Switch theme");
  await page.reload();
  await page.waitForSelector("html[data-theme=light]");
  await click("Switch theme");
  await $("article .star").first().click();
  await $(".search input").fill("JSON Formatter");
  assert.equal(await $("article").count(), 1);
  await page.setViewportSize({ width: 390, height: 844 });
  await click("Menu");
  await page.getByText("Favorites", { exact: true }).click();
  assert.equal(await $("article").count(), 1);
  await page.setViewportSize({ width: 1440, height: 980 });
  await page.getByText("All Tools", { exact: true }).click();
  await page.waitForTimeout(100);
  const paths = await $("article a").evaluateAll((els) =>
    els.map((e) => e.pathname),
  );
  assert.equal(new Set(paths).size, 138);
  console.log(
    "Navigation, theme persistence, favorites, search and mobile menu passed",
  );
  const pdf = await PDFDocument.create();
  pdf.addPage([300, 400]);
  const pf = {
      name: "a.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(await pdf.save()),
    },
    png = await page.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 160;
      c.height = 120;
      const g = c.getContext("2d");
      g.fillStyle = "#ff0000";
      g.fillRect(0, 0, 160, 120);
      return c.toDataURL().split(",")[1];
    }),
    pic = {
      name: "red.png",
      mimeType: "image/png",
      buffer: Buffer.from(png, "base64"),
    },
    csv = {
      name: "a.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("x,y\n1,2\n3,4\n"),
    },
    zip = {
      name: "a.zip",
      mimeType: "application/zip",
      buffer: await new JSZip()
        .file("a.txt", "abc")
        .generateAsync({ type: "nodebuffer" }),
    };
  const xlsx = {
    name: "a.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: Buffer.from(
      await page.evaluate(async () => {
        let X = await import("/modules/xlsx.js");
        let b = X.utils.book_new();
        X.utils.book_append_sheet(
          b,
          X.utils.aoa_to_sheet([["A"], ["test"]]),
          "Test",
        );
        return [
          ...new Uint8Array(X.write(b, { type: "array", bookType: "xlsx" })),
        ];
      }),
    ),
  };
  const extra = {
    20: png,
    41: '{"a":2}',
    42: "{}",
    43: "{}",
    44: '{"x":1}',
    45: "{}",
    46: "a,b\nx,y",
    47: '[{"x":2}]',
    48: "<div>test</div>",
    49: "a{color:red}",
    50: "let a=1;",
    51: "select x from y",
    56: "e30.e30.x",
    57: "#ffaa11",
    76: "2+3",
  };
  for (let i = 1; i <= 116; i++) {
    try {
      await page.evaluate(
        (p) => {
          history.pushState({}, "", p);
          window.dispatchEvent(new PopStateEvent("popstate"));
        },
        paths[i - 1],
      );
      await $(".work").first().waitFor();
      await page.waitForTimeout(50);
      if ([11, 27].includes(i)) continue;
      if ([26, 68, 101, 102, 103, 104, 105, 106, 115].includes(i)) {
        // Dedicated creative editors are exercised by tests/editors.mjs.
        await $(".c-toolbar").first().waitFor();
        done.push(i);
        continue;
      }
      if ([77, 78].includes(i)) {
        await click("Start");
        await click("Pause");
        done.push(i);
        continue;
      }
      if (await $("input[type=file]").count()) {
        const f =
          i <= 12 && i !== 5
            ? pf
            : [65, 66].includes(i)
              ? xlsx
              : i === 85
                ? zip
                : i >= 60 && i <= 89 && i !== 88
                  ? csv
                  : pic;
        await $("input[type=file]")
          .first()
          .setInputFiles(
            [1, 89, 116].includes(i)
              ? [f, { ...f, name: "copy." + f.name.split(".")[1] }]
              : f,
          );
      }
      if ([16, 21, 23, 90, 91, 92, 93, 97].includes(i)) {
        await page.waitForTimeout(100);
        if (i === 16 || i === 97) await click("Preview selection");
        if ([23, 90, 91, 92].includes(i)) await click("Manual mask");
        await $("canvas").first().click();
        if (i === 93) await $("canvas").first().click();
        if (i === 21)
          await page
            .getByText(/#ff0000/i)
            .first()
            .waitFor();
        else {
          const dl = page.waitForEvent("download");
          await click("Download");
          await dl;
        }
        done.push(i);
        continue;
      }
      if (await $("textarea").count())
        await $("textarea")
          .first()
          .fill(extra[i] || "Example text");
      if ([31, 45].includes(i))
        await $("textarea")
          .nth(1)
          .fill(i === 45 ? '{"z":1}' : "new");
      if (i === 32) await $(".work input").first().fill("Example");
      await $(".work button.primary").first().click();
      await $(".work h2,.err").first().waitFor();
      if (await $(".err").count())
        throw Error(await $(".err").first().textContent());
      if (i === 112) assert.match(await $(".work").textContent(), /#ff0000/i);
      if ([4, 13, 68, 84, 109, 114].includes(i)) {
        const dl = page.waitForEvent("download");
        await $(".work button").filter({ hasText: "Download" }).first().click();
        await dl;
      }
      done.push(i);
    } catch (e) {
      console.log("FAIL", i, e.message.slice(0, 170));
      failed.push(i);
    }
  }
  await page.reload();
  await $(".work").waitFor();
  console.log("Routes: 138 registry, 116 smoke-tested. Passed", done.length, "Failures", failed);
  assert.equal(failed.length, 0);
} finally {
  await browser.close();
}
