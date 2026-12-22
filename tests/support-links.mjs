/*
 * Razorpay support CTA: placement, link target, new-tab behavior, themes
 * and mobile layout. Run against `npm run preview` (port 4173):
 *   node tests/support-links.mjs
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
page.setDefaultTimeout(15000);
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const base = "http://localhost:4173";
const SUPPORT_URL = "https://rzp.io/rzp/steeve";

const button = (root = page) => root.locator(".support-btn").first();
async function assertLink(locator, where) {
  await locator.waitFor();
  assert.equal(await locator.getAttribute("href"), SUPPORT_URL, where);
  assert.equal(await locator.getAttribute("target"), "_blank", where);
  assert.match(await locator.getAttribute("rel"), /noopener/, where);
  assert.match((await locator.innerText()).toLowerCase(), /support toolbox/, where);
}

try {
  // Homepage: CTA near the bottom plus the footer entry.
  await page.goto(base + "/");
  await page.locator(".support-strip").last().waitFor();
  assert.equal(await page.locator(".support-strip .support-btn").count(), 1);
  assert.equal(await page.locator("footer .support-btn").count(), 1);
  await assertLink(page.locator(".support-strip .support-btn"), "home strip");
  await assertLink(page.locator("footer .support-btn"), "footer");
  assert.equal(
    await page.locator('footer a[href="/support"]').count(),
    1,
    "footer support page link",
  );
  console.log("Homepage and footer support buttons verified");

  // The button opens the Razorpay page in a new tab.
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    page.locator(".support-strip .support-btn").click(),
  ]);
  await popup.waitForTimeout(400);
  const popupUrl = popup.url();
  assert.match(
    popupUrl,
    /^https:\/\/(rzp\.io\/rzp\/steeve|pages\.razorpay\.com\/steeve)/,
    "popup url",
  );
  await popup.close();
  console.log("New-tab Razorpay link verified:", popupUrl);

  // About page.
  await page.goto(base + "/about");
  await page.locator(".support-strip").waitFor();
  await assertLink(page.locator(".support-strip .support-btn"), "about strip");
  await assertLink(page.locator("footer .support-btn"), "about footer");
  console.log("About page support button verified");

  // Light and dark themes both render the CTA with theme-specific colors.
  const colorOf = async (theme) => {
    await page.goto(base + "/about");
    await page.evaluate((t) => {
      localStorage.theme = t;
      document.documentElement.dataset.theme = t;
    }, theme);
    await page.waitForTimeout(150);
    return button().evaluate((el) => getComputedStyle(el).backgroundColor);
  };
  const dark = await colorOf("dark");
  const light = await colorOf("light");
  assert.notEqual(dark, light);
  console.log("Theme colors verified:", dark, "/", light);

  // Mobile layout: button visible and fitting the viewport.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/");
  const mobile = page.locator(".support-strip .support-btn");
  await mobile.scrollIntoViewIfNeeded();
  await mobile.waitFor();
  const box = await mobile.boundingBox();
  assert(box && box.width <= 390 && box.height > 0, "mobile support button fits");
  assert.equal(await mobile.evaluate((el) => getComputedStyle(el).display), "flex");
  console.log("Mobile layout verified");

  assert.equal(errors.length, 0, errors.join("; "));
  console.log("Support CTA tests passed.");
} finally {
  await browser.close();
}
