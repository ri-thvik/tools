import { json } from "../../lib/http.js";
import { gatewayConfigured } from "../../lib/gateway.js";
import { minAmount, maxAmount } from "../../lib/donation.js";

export default function handler(req, res) {
  if (req.method !== "GET")
    return json(res, 405, { error: "Method not allowed" }, { Allow: "GET" });
  return json(res, 200, {
    configured: gatewayConfigured(),
    currency: "INR",
    presets: [50, 100, 200],
    min: minAmount(),
    max: maxAmount(),
  });
}
