import chrome from "@sparticuz/chromium";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch(
  process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : {
        args: chrome.args.filter((a) => !a.includes("disable-web-security")),
        executablePath: await chrome.executablePath(),
      },
);
const p = await b.newPage();
p.setDefaultTimeout(5000);
const $ = (s) => p.locator(s),
  base = "http://localhost:4173";
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
try {
  await p.goto(base + "/categories");
  await $(".cat").first().waitFor();
  assert.equal(await $(".cat").count(), 8);
  await $(".cat").last().click();
  await $("article").first().waitFor();
  assert.equal(await $("article").count(), 16);
  await p.keyboard.press("/");
  await p.waitForTimeout(150);
  await p.keyboard.type("PDF");
  await click("PDF Tools");
  // The PDF category also contains the PDF conversion tools (ids 117+).
  assert.equal(await $("article").count(), 34);
  await p.keyboard.press("Escape");
  await $("article a").first().click();
  await $(".drop").waitFor();
  await p.reload();
  await $(".drop").waitFor();
  assert.equal(await $("h1").textContent(), "PDF Merger");
  await $("input[type=file]").setInputFiles({
    name: "bad.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("not a pdf"),
  });
  await $(".err").waitFor();
  await click("Reset");
  assert.equal(await $(".err").count(), 0);
  await click("Process");
  await $(".err").waitFor();
  await p.goto(base + "/recent");
  await $("article").first().waitFor();
  assert.equal(await $("h3").first().textContent(), "PDF Merger");
  await p.goto(base + "/tools/json-validator");
  await $("textarea").fill("{");
  await click("Process");
  await $(".err").waitFor();
  await click("Reset");
  assert.equal(await $("textarea").inputValue(), "");
  await p.goto(base + "/no-tool");
  await p.getByText(/Page not found/).waitFor();
  console.log(
    "Categories, keyboard, refresh, recent list, invalid inputs, reset, 404 verified",
  );
} finally {
  await b.close();
}
