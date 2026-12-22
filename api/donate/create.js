import { json, readJson, clientIp, sameOrigin } from "../../lib/http.js";
import {
  gateway,
  publicOrder,
  gatewayConfigured,
} from "../../lib/gateway.js";
import { parseAmount, newReference, siteUrl } from "../../lib/donation.js";
import { rateLimit } from "../../lib/security.js";

export default async function handler(req, res) {
  if (req.method !== "POST")
    return json(res, 405, { error: "Method not allowed" }, { Allow: "POST" });
  if (!sameOrigin(req))
    return json(res, 403, { error: "Cross-origin request rejected." });
  if (!rateLimit("donate:create:" + clientIp(req), 8, 60000))
    return json(res, 429, {
      error: "Too many donation attempts. Wait a minute and try again.",
    });
  if (!gatewayConfigured())
    return json(res, 503, {
      error: "Donations are not configured on this deployment yet.",
    });

  try {
    const body = await readJson(req);
    const amount = parseAmount(body.amount);
    const reference = newReference();
    const site = siteUrl();
    const payload = {
      amount,
      client_order_id: reference,
      note: "TOOLBOX donation",
    };
    // The gateway only accepts HTTPS redirect URLs and requires the host to
    // be on the merchant allowlist.
    if (site.startsWith("https://"))
      payload.redirect_url = `${site}/support?return=1`;

    const order = await gateway("/api/v1/orders", {
      method: "POST",
      body: payload,
    });
    return json(res, 201, { ...publicOrder(order), reference });
  } catch (e) {
    if (e.status) return json(res, e.status, { error: e.message });
    console.error("donation create failed:", e.message);
    return json(res, 400, {
      error: e.message || "Could not start the donation.",
    });
  }
}
