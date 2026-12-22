/*
 * Support page: hosted Razorpay link, amount validation and honest states.
 * Run against `npm run preview` (port 4173):
 *   node tests/support.mjs
 */
import { chromium } from "playwright";
import assert from "node:assert/strict";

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
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
page.setDefaultTimeout(20000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const base = "http://localhost:4173";
const summary = async () =>
  (await page.locator(".donation-summary strong").innerText()).replace(/\s/g, "");
const link = () => page.getByRole("link", { name: /Continue to payment/ });
const razorpay = /^https:\/\/(rzp\.io\/rzp\/steeve|pages\.razorpay\.com\/steeve)/;

async function openRazorpay() {
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    link().click(),
  ]);
  await popup.waitForTimeout(500);
  const url = popup.url();
  await popup.close();
  return url;
}

try {
  await page.goto(base + "/support");

  // The old gateway-configuration blocker is gone.
  assert.equal(await page.getByText(/not configured on this deployment/).count(), 0);
  await page.getByText(/not sent automatically/i).waitFor();

  // Each preset updates the summary and opens the Razorpay page.
  for (const n of [50, 100, 200]) {
    await page.getByRole("button", { name: `₹${n}`, exact: true }).click();
    assert.equal(await summary(), `₹${n}`);
    assert.equal(await link().getAttribute("aria-disabled"), "false");
    const url = await openRazorpay();
    assert.match(url, razorpay, `preset ${n}: ${url}`);
  }
  console.log("₹50, ₹100 and ₹200 open Razorpay");

  // Custom amount.
  await page.locator(".amount-input input").fill("75.5");
  assert.equal(await summary(), "₹75.50");
  const customUrl = await openRazorpay();
  assert.match(customUrl, razorpay);
  console.log("Custom amount opens Razorpay");

  // Invalid amounts never navigate.
  for (const bad of ["0", "-20", "10.999", "100001"]) {
    await page.locator(".amount-input input").fill(bad);
    assert.equal(await link().getAttribute("aria-disabled"), "true", bad);
    await link().click({ force: true });
    await page.locator(".err").waitFor();
    assert.equal(page.url(), base + "/support", bad);
  }
  console.log("Empty, zero, negative, over-limit and over-precision amounts blocked");

  // Clearing the custom field leaves no amount selected.
  await page.locator(".amount-input input").fill("");
  assert.equal(await link().getAttribute("aria-disabled"), "true");
  await link().click({ force: true });
  await page.locator(".err").waitFor();
  await page.getByRole("button", { name: "₹100", exact: true }).click();
  assert.equal(await link().getAttribute("aria-disabled"), "false");

  // After opening, the page stays neutral: no fake success state.
  await page.getByRole("button", { name: "₹100", exact: true }).click();
  await openRazorpay();
  await page.getByText(/cannot confirm whether a payment was made/).waitFor();
  assert.equal(await page.getByText(/Thank you for supporting/).count(), 0);
  console.log("No fake payment-success state");

  assert.equal(errors.length, 0, errors.join("; "));
  console.log("Support page tests passed.");
} finally {
  await browser.close();
}
