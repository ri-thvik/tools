export const minAmount = () =>
  Math.max(1, Number(process.env.DONATION_MIN_AMOUNT) || 1);
export const maxAmount = () =>
  Math.min(100000, Number(process.env.DONATION_MAX_AMOUNT) || 100000);

const invalid = (message) => {
  const e = Error(message);
  e.status = 400;
  return e;
};

/** Server-side amount validation. Returns a normalized number of rupees. */
export function parseAmount(value) {
  const n = typeof value === "string" ? Number(value.trim()) : value;
  if (typeof n !== "number" || !Number.isFinite(n))
    throw invalid("Enter a valid donation amount.");
  if (n < minAmount() || n > maxAmount())
    throw invalid(
      `Donations must be between ₹${minAmount()} and ₹${maxAmount()}.`,
    );
  const paise = Math.round(n * 100);
  if (Math.abs(n * 100 - paise) > 1e-6)
    throw invalid("Donations can have at most two decimal places.");
  return paise / 100;
}

/** Unique, gateway-safe merchant reference. */
export function newReference() {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  const suffix = Array.from(bytes, (b) => b.toString(36).padStart(2, "0"))
    .join("")
    .slice(0, 8)
    .toUpperCase();
  return `TBX-${Date.now().toString(36).toUpperCase()}-${suffix}`;
}

export const referencePattern = /^TBX-[A-Z0-9-]{6,60}$/;
export const orderIdPattern = /^[A-Za-z0-9_-]{4,40}$/;

export function siteUrl() {
  const raw = (process.env.PUBLIC_SITE_URL || "").replace(/\/+$/, "");
  if (!raw) return "";
  try {
    return new URL(raw).origin;
  } catch {
    return raw;
  }
}

export function formatInr(n) {
  return "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}
