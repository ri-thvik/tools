import { json, clientIp } from "../../lib/http.js";
import { gateway, publicOrder } from "../../lib/gateway.js";
import { orderIdPattern, referencePattern } from "../../lib/donation.js";
import { rateLimit } from "../../lib/security.js";

export default async function handler(req, res) {
  if (req.method !== "GET")
    return json(res, 405, { error: "Method not allowed" }, { Allow: "GET" });
  if (!rateLimit("donate:status:" + clientIp(req), 60, 60000))
    return json(res, 429, { error: "Too many status checks. Wait a moment." });

  const url = new URL(req.url, `https://${req.headers.host || "localhost"}`);
  const orderId = url.searchParams.get("order_id") || "";
  const reference = url.searchParams.get("ref") || "";
  if (!orderIdPattern.test(orderId) || !referencePattern.test(reference))
    return json(res, 400, { error: "A valid donation reference is required." });

  try {
    // The gateway is the source of truth. The frontend's query string is
    // never trusted for payment state.
    const order = await gateway(
      `/api/v1/orders/${encodeURIComponent(orderId)}`,
    );
    if (order.client_order_id !== reference)
      return json(res, 404, { error: "Donation not found." });
    return json(res, 200, publicOrder(order));
  } catch (e) {
    return json(res, e.status || 502, {
      error: e.message || "Could not check the donation status.",
    });
  }
}
