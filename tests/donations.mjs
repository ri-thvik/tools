/*
 * Donation backend tests against an in-process mock UPI Gateway.
 * No real credentials or network access are required.
 *
 *   node tests/donations.mjs
 */
import http from "node:http";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { parseAmount, newReference, referencePattern } from "../lib/donation.js";
import { verifySignature } from "../lib/security.js";
import createDonation from "../api/donate/create.js";
import donationStatus from "../api/donate/status.js";
import upiWebhook from "../api/webhooks/upi.js";

const API_KEY = "test_key_local";
const API_SECRET = "test_sec_local";
const WEBHOOK_SECRET = "test_webhook_secret";

const orders = new Map();
const server = http.createServer(async (req, res) => {
  let body = "";
  for await (const chunk of req) body += chunk;
  const send = (status, data) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(data));
  };
  if (
    req.headers["x-api-key"] !== API_KEY ||
    req.headers["x-api-secret"] !== API_SECRET
  )
    return send(401, { success: false, message: "Unauthorized" });
  if (req.method === "POST" && req.url === "/api/v1/orders") {
    const data = JSON.parse(body || "{}");
    if (!(data.amount >= 1) || !data.client_order_id)
      return send(422, { success: false, message: "Invalid order" });
    const order = {
      order_id: "ORD" + Math.random().toString(36).slice(2, 10).toUpperCase(),
      client_order_id: data.client_order_id,
      amount: Number(data.amount).toFixed(2),
      currency: "INR",
      status: "pending",
      environment: "sandbox",
      test: true,
      utr: null,
      submitted_utr: null,
      payment_url: "https://gateway.example.test/pay/" + data.client_order_id,
      upi_intent: "upi://pay?pa=merchant@upi&am=" + data.amount,
      customer: { name: null, email: null, mobile: null },
      paid_at: null,
      expires_at: new Date(Date.now() + 900000).toISOString(),
      created_at: new Date().toISOString(),
      redirect_url: data.redirect_url || null,
    };
    orders.set(order.order_id, order);
    return send(201, { success: true, data: order });
  }
  if (req.method === "GET" && req.url.startsWith("/api/v1/orders/")) {
    const id = decodeURIComponent(req.url.split("/").pop());
    const order =
      orders.get(id) ||
      [...orders.values()].find((o) => o.client_order_id === id);
    return order
      ? send(200, { success: true, data: order })
      : send(404, { success: false, message: "Not found" });
  }
  return send(404, { success: false, message: "Not found" });
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;
process.env.UPI_GATEWAY_BASE_URL = `http://127.0.0.1:${port}`;
process.env.UPI_GATEWAY_API_KEY = API_KEY;
process.env.UPI_GATEWAY_API_SECRET = API_SECRET;
process.env.UPI_WEBHOOK_SECRET = WEBHOOK_SECRET;
process.env.PUBLIC_SITE_URL = "https://toolbox.example.test";

function response() {
  return {
    statusCode: 0,
    headers: {},
    body: "",
    setHeader(k, v) {
      this.headers[k.toLowerCase()] = v;
    },
    end(data) {
      this.body = data;
    },
  };
}
const request = (method, extra = {}) => ({
  method,
  headers: { host: "toolbox.example.test", ...extra.headers },
  body: extra.body,
  url: extra.url,
  socket: {},
});
const json = (res) => JSON.parse(res.body || "{}");

function sign(body, timestamp = Math.floor(Date.now() / 1000), secret = WEBHOOK_SECRET) {
  return `t=${timestamp},v1=${createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex")}`;
}
const webhook = (body, signature = sign(body)) =>
  upiWebhook(
    new Request("https://toolbox.example.test/api/webhooks/upi", {
      method: "POST",
      headers: { "x-signature": signature, "content-type": "application/json" },
      body,
    }),
  );

try {
  // Amount validation
  assert.equal(parseAmount(150), 150);
  assert.equal(parseAmount("49.5"), 49.5);
  for (const bad of [0, -5, 100001, "abc", "", null, 10.999])
    assert.throws(() => parseAmount(bad), undefined, `accepted ${bad}`);
  const ref = newReference();
  assert.match(ref, referencePattern);
  assert.notEqual(ref, newReference());
  console.log("Amount validation and reference format verified");

  // Signature verification
  const raw = '{"hello":"world"}';
  const ts = Math.floor(Date.now() / 1000);
  assert.equal(await verifySignature(raw, sign(raw), WEBHOOK_SECRET), true);
  assert.equal(await verifySignature(raw, sign(raw), "wrong"), false);
  assert.equal(await verifySignature(raw + " ", sign(raw), WEBHOOK_SECRET), false);
  assert.equal(await verifySignature(raw, sign(raw, ts - 400), WEBHOOK_SECRET), false);
  assert.equal(await verifySignature(raw, "t=abc,v1=zz", WEBHOOK_SECRET), false);
  console.log("HMAC signature checks verified");

  // Create order through the API handler
  const created = response();
  await createDonation(
    request("POST", { body: { amount: 150 } }),
    created,
  );
  assert.equal(created.statusCode, 201, created.body);
  const order = json(created);
  assert.equal(order.amount, 150);
  assert.equal(order.status, "pending");
  assert.match(order.reference, referencePattern);
  const stored = orders.get(order.orderId);
  assert.equal(
    stored.redirect_url,
    "https://toolbox.example.test/support?return=1",
  );
  console.log("Order creation and HTTPS return URL verified");

  // Invalid amount is rejected server-side
  const invalid = response();
  await createDonation(request("POST", { body: { amount: 10.999 } }), invalid);
  assert.equal(invalid.statusCode, 400);
  console.log("Server-side invalid amount rejected");

  // Status lookup binds the order to the reference
  const status = response();
  await donationStatus(
    request("GET", {
      url: `/api/donate/status?order_id=${order.orderId}&ref=${order.reference}`,
    }),
    status,
  );
  assert.equal(status.statusCode, 200, status.body);
  assert.equal(json(status).status, "pending");
  const mismatch = response();
  await donationStatus(
    request("GET", {
      url: `/api/donate/status?order_id=${order.orderId}&ref=TBX-WRONG-REF`,
    }),
    mismatch,
  );
  assert.equal(mismatch.statusCode, 404);
  const badId = response();
  await donationStatus(
    request("GET", { url: "/api/donate/status?order_id=../etc&ref=TBX-BAD" }),
    badId,
  );
  assert.equal(badId.statusCode, 400);
  console.log("Status verification and reference binding verified");

  // Webhook: invalid and stale signatures are rejected
  const body = JSON.stringify({
    event_id: "evt_test_1",
    event: "order.paid",
    data: { order_id: order.orderId },
  });
  assert.equal((await webhook(body, "t=1,v1=" + "0".repeat(64))).status, 401);
  assert.equal(
    (await webhook(body, sign(body, Math.floor(Date.now() / 1000) - 400))).status,
    401,
  );
  // Valid signature, but the gateway still reports pending: not confirmed.
  const early = await webhook(body);
  assert.equal(early.status, 202);
  // Gateway confirms the payment: the signed event is accepted.
  orders.get(order.orderId).status = "paid";
  orders.get(order.orderId).paid_at = new Date().toISOString();
  assert.equal((await webhook(body)).status, 200);
  // Duplicate event id is acknowledged, not processed again.
  const duplicate = await webhook(body);
  assert.equal(duplicate.status, 200);
  assert.equal((await duplicate.json()).duplicate, true);
  console.log("Webhook signature, server verification and idempotency verified");

  // Rate limiting eventually kicks in for the create endpoint.
  let limited = false;
  for (let i = 0; i < 20 && !limited; i++) {
    const res = response();
    await createDonation(request("POST", { body: { amount: 10 } }), res);
    limited = res.statusCode === 429;
  }
  assert.equal(limited, true);
  console.log("Create endpoint rate limit verified");

  console.log("Donation backend passed.");
} finally {
  server.close();
}
