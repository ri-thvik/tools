const encoder = new TextEncoder();

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++)
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/**
 * Verify the gateway's timestamped HMAC-SHA256 signature.
 * Header format: `t=<unix-seconds>,v1=<hex-hmac>`.
 * The signed message is `<timestamp>.<raw request body>`.
 * crypto.subtle.verify performs the comparison in constant time.
 */
export async function verifySignature(
  rawBody,
  header,
  secret,
  toleranceSeconds = 300,
) {
  const match = /^t=(\d+),v1=([a-f0-9]{64})$/.exec(header || "");
  if (!match || !secret) return false;
  const timestamp = Number(match[1]);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(timestamp) || Math.abs(now - timestamp) > toleranceSeconds)
    return false;
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  return crypto.subtle.verify(
    "HMAC",
    key,
    hexToBytes(match[2]),
    encoder.encode(`${match[1]}.${rawBody}`),
  );
}

/* Best-effort fixed-window rate limiting. Vercel runs many isolated
   instances, so this protects a single instance; pair it with platform
   firewall rules or a shared store for hard limits. */
const buckets = new Map();

export function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  const hits = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    buckets.set(key, hits);
    return false;
  }
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 5000)
    for (const [k, v] of buckets)
      if (!v.length || now - v.at(-1) > 600000) buckets.delete(k);
  return true;
}

/* Webhook idempotency. Uses Upstash Redis REST when configured so event
   IDs are shared across instances; otherwise keeps an in-memory set. The
   handler is also idempotent by design because it never trusts the webhook
   payload for payment state. */
const seen = new Map();

function upstash() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/+$/, ""), token } : null;
}

export async function eventSeen(eventId, ttlSeconds = 86400) {
  const store = upstash();
  if (store) {
    try {
      const key = encodeURIComponent(`tbx:webhook:${eventId}`);
      const res = await fetch(`${store.url}/get/${key}`, {
        headers: { Authorization: `Bearer ${store.token}` },
      });
      if (!res.ok) return false;
      const data = await res.json();
      return Boolean(data.result);
    } catch {
      return false;
    }
  }
  const expiry = seen.get(eventId);
  return Boolean(expiry && expiry > Date.now());
}

export async function markEvent(eventId, ttlSeconds = 86400) {
  const store = upstash();
  if (store) {
    try {
      const key = encodeURIComponent(`tbx:webhook:${eventId}`);
      await fetch(`${store.url}/set/${key}?EX=${ttlSeconds}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${store.token}` },
      });
    } catch {
      /* The handler is idempotent; a failed marker only loses dedupe. */
    }
    return;
  }
  seen.set(eventId, Date.now() + ttlSeconds * 1000);
  if (seen.size > 10000) {
    const now = Date.now();
    for (const [k, v] of seen) if (v < now) seen.delete(k);
  }
}
