export const config = { runtime: "edge" };

import {
  verifySignature,
  eventSeen,
  markEvent,
} from "../../lib/security.js";
import { gateway, publicOrder } from "../../lib/gateway.js";

const reply = (status, data) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });

/**
 * UPI Gateway webhook receiver.
 * Verifies the timestamped HMAC-SHA256 signature over the exact raw body,
 * deduplicates event IDs, and re-reads the order from the gateway before
 * treating a payment as confirmed. It never trusts the webhook body alone.
 */
export default async function handler(request) {
  if (request.method !== "POST") return reply(405, { error: "Method not allowed" });
  const secret = process.env.UPI_WEBHOOK_SECRET;
  if (!secret) return reply(503, { error: "Webhook is not configured." });

  const raw = await request.text();
  const signature = request.headers.get("x-signature") || "";
  if (!(await verifySignature(raw, signature, secret)))
    return reply(401, { error: "Invalid signature." });

  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    return reply(400, { error: "Invalid JSON." });
  }
  if (!event || typeof event.event_id !== "string")
    return reply(400, { error: "Missing event id." });

  if (await eventSeen(event.event_id))
    return reply(200, { received: true, duplicate: true });

  const payloadOrder = event.data || {};
  let verified = null;
  if (payloadOrder.order_id) {
    try {
      verified = publicOrder(
        await gateway(
          `/api/v1/orders/${encodeURIComponent(payloadOrder.order_id)}`,
        ),
      );
    } catch {
      verified = null;
    }
  }

  // A signed "paid" event is not enough: only the gateway's current order
  // state can confirm the payment.
  if (event.event === "order.paid" && verified?.status !== "paid")
    return reply(202, {
      received: true,
      note: "Payment not confirmed by the gateway yet.",
    });

  const notify = process.env.DONATION_ADMIN_WEBHOOK_URL;
  if (notify && event.event === "order.paid" && verified) {
    try {
      const res = await fetch(notify, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "toolbox",
          event: event.event,
          eventId: event.event_id,
          reference: verified.reference,
          orderId: verified.orderId,
          amount: verified.amount,
          paidAt: verified.paidAt,
          test: verified.test,
        }),
      });
      if (!res.ok)
        return reply(502, { received: true, note: "Notification relay failed." });
    } catch {
      return reply(502, { received: true, note: "Notification relay failed." });
    }
  }

  await markEvent(event.event_id);
  return reply(200, { received: true });
}
