const base = () =>
  (process.env.UPI_GATEWAY_BASE_URL || "").replace(/\/+$/, "");

export function gatewayConfigured() {
  return Boolean(
    base() &&
      process.env.UPI_GATEWAY_API_KEY &&
      process.env.UPI_GATEWAY_API_SECRET,
  );
}

export class GatewayError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

/** Call the UPI Gateway merchant API. Credentials stay on the server. */
export async function gateway(pathname, { method = "GET", body } = {}) {
  if (!gatewayConfigured())
    throw new GatewayError("Donations are not configured on this deployment.", 503);
  let res;
  try {
    res = await fetch(base() + pathname, {
      method,
      headers: {
        "X-Api-Key": process.env.UPI_GATEWAY_API_KEY,
        "X-Api-Secret": process.env.UPI_GATEWAY_API_SECRET,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new GatewayError("The payment gateway is unreachable. Try again.", 502);
  }
  const text = await res.text();
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new GatewayError("The payment gateway returned an invalid response.", 502);
  }
  if (!res.ok || !payload.success) {
    const detail =
      payload.message ||
      (payload.errors ? Object.values(payload.errors).flat()[0] : "") ||
      "The payment gateway rejected the request.";
    throw new GatewayError(
      res.status === 401 || res.status === 403
        ? "The donation gateway credentials are not accepted."
        : String(detail),
      res.status >= 500 ? 502 : 400,
    );
  }
  return payload.data;
}

/** Only fields that are safe to show to the visitor. */
export function publicOrder(order) {
  return {
    reference: order.client_order_id,
    orderId: order.order_id,
    amount: Number(order.amount),
    currency: order.currency || "INR",
    status: order.status,
    paidAt: order.paid_at || null,
    expiresAt: order.expires_at || null,
    createdAt: order.created_at || null,
    test: Boolean(order.test),
    paymentUrl: order.payment_url || null,
    upiIntent: order.upi_intent || null,
  };
}
