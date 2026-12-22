# TOOLBOX donations

Voluntary UPI donations for TOOLBOX, using a separately hosted
[UPI Gateway](https://github.com/mynkdev-21/upi-gateway) merchant account.

> **Current Support page:** `/support` now sends supporters to the hosted
> Razorpay page at https://rzp.io/rzp/steeve. The UPI Gateway endpoints and code
> described below remain in the repository as an optional server-side
> integration, but the Support page no longer calls them.

> This is a donation feature only. It adds no subscriptions, memberships,
> paywalls or paid tool access. Every TOOLBOX tool remains free and works
> exactly as before. The donation code is isolated from the tools: the
> frontend calls `/api` and the tools never import it.

Nothing here claims that live payments work. Sandbox and production payment
testing with real provider credentials is still required (see below).

## Architecture

```
Visitor ──▶ TOOLBOX /support (React)
              │  POST /api/donate/create          (server validates amount)
              ▼
        Vercel Function ──▶ UPI Gateway POST /api/v1/orders
              │                  │  (merchant API key + secret, server only)
              │                  ▼
              │            Hosted UPI checkout / QR
              │                  │
              │                  ▼
              │            Gateway verifies with the UPI provider
              │                  │
              │  GET /api/donate/status  ◀── gateway order state
              │  POST /api/webhooks/upi  ◀── signed HMAC webhook
              ▼
        Result page (success / pending / expired / failed)
```

The browser never receives gateway credentials. Payment state shown to the
visitor always comes from the gateway through the server, never from URL
parameters.

### Files

| Path | Purpose |
| --- | --- |
| `src/Support.jsx` | Donation page, amount selection, QR/hosted checkout, result states |
| `api/donate/config.js` | Public donation settings (no secrets) |
| `api/donate/create.js` | Validates the amount, creates a unique reference and gateway order |
| `api/donate/status.js` | Reads order state from the gateway and binds it to the reference |
| `api/webhooks/upi.js` | Edge Function: raw-body HMAC verification, event dedupe, gateway re-check |
| `lib/gateway.js` | Server-only gateway client and response sanitizing |
| `lib/donation.js` | Amount validation, reference generation, patterns |
| `lib/security.js` | Constant-time HMAC verification, rate limit, idempotency |
| `lib/http.js` | JSON responses, client IP, body parsing, origin check |
| `tests/donations.mjs` | Backend tests against a mock gateway |
| `tests/support.mjs` | Browser test of the donation UI with a mocked API |

## 1. Deploy the UPI Gateway (separate PHP application)

The gateway is Laravel 12 and **must not** run inside the Vite app or as a
Vercel frontend. Use the gateway's prepared production package and its own
guides (`docs/INSTALLATION.md`, `docs/CPANEL.md`, `docs/VPS.md`).

Requirements: PHP 8.2+, MySQL/MariaDB, HTTPS, writable storage, queue worker
and scheduler.

1. Create a MySQL database and user; upload the production package outside
   the web root; point the site document root at the gateway's `public/`.
2. Open `https://pay.yourdomain.com/install` and complete the installer
   (requirements, database, migrations, administrator account).
3. Keep the installer lock enabled. Set `APP_ENV=production`,
   `APP_DEBUG=false`, `ALLOW_REGISTRATION=false` (public merchant signup is
   disabled), `SESSION_ENCRYPT=true`, and strong unique passwords.
4. Sign in as the administrator. Create **one merchant account** that TOOLBOX
   controls. Do not enable public merchant registration.
5. Add the merchant's UPI payment account. Prefer an official payment
   provider integration (Paytm PG, PhonePe PG). Do not enable the unofficial
   experimental Paytm-for-Business integration for live donations.
6. Copy the merchant **API key and secret** (Live and Sandbox are separate).
7. In the gateway dashboard, set **Allowed redirect domains** to the TOOLBOX
   hostname, e.g. `toolbox.example.com` (no scheme, path or port).
8. Configure the **webhook URL** as
   `https://toolbox.example.com/api/webhooks/upi`, copy its signing secret,
   and enable the events you need (`order.paid`, `order.expired`).
9. Run the queue worker and the scheduler
   (`php artisan queue:work`, `php artisan schedule:work` or cron
   `* * * * * php artisan schedule:run`).
10. Enable HTTPS with a valid certificate.

Use `test_key_...` / `test_sec_...` credentials while testing. Sandbox orders
are isolated test transactions and never represent real money.

## 2. Configure and deploy TOOLBOX

`.env.example` documents every variable. Set them in Vercel Project Settings
→ Environment Variables (Production, Preview and Development as needed):

```
PUBLIC_SITE_URL=https://toolbox.example.com
UPI_GATEWAY_BASE_URL=https://pay.example.com
UPI_GATEWAY_API_KEY=...
UPI_GATEWAY_API_SECRET=...
UPI_WEBHOOK_SECRET=...
DONATION_MIN_AMOUNT=1
DONATION_MAX_AMOUNT=100000
# Optional:
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
DONATION_ADMIN_WEBHOOK_URL=...
```

Never put these in `VITE_*` variables or in frontend code. Vercel deploys the
Vite site plus the functions in `api/` automatically; `vercel.json` keeps deep
links working. The webhook function uses the Edge runtime so that it can read
the exact raw request body required for HMAC verification.

For local work: `npm ci`, `npm run dev` for the UI and `vercel dev` for the
functions (or `npm run build && npm run preview` for UI-only checks).

## 3. API contract

`POST /api/donate/create`

```json
{ "amount": 100 }
```

Returns `201` with the sanitized order: `reference`, `orderId`, `amount`,
`currency`, `status`, `paymentUrl`, `upiIntent`, `expiresAt`, `test`.
Errors: `400` invalid amount, `403` cross-origin, `429` rate limited,
`503` not configured.

`GET /api/donate/status?order_id=...&ref=...` returns the same sanitized shape
after asking the gateway. A mismatched reference returns `404`.

`POST /api/webhooks/upi` (Edge) verifies
`X-Signature: t=<unix>,v1=<hex hmac>` over `<timestamp>.<raw body>`, rejects
timestamps older than five minutes, deduplicates event IDs, and re-reads the
order from the gateway before treating `order.paid` as confirmed. It returns
`401` for invalid signatures and `202` when the gateway has not confirmed the
payment yet.

## 4. Sandbox testing

Automated, no credentials needed:

```bash
node tests/donations.mjs   # amount validation, HMAC, status binding,
                           # webhook dedupe, rate limit (mock gateway)
# with the production preview running on :4173
node tests/support.mjs     # donation UI flow and forged-success rejection
node tests/editors.mjs     # creative editor audit
```

Manual sandbox test with the real gateway:

1. Use sandbox API credentials and a sandbox payment account.
2. Open `/support`, donate ₹50, confirm you are redirected to the gateway
   checkout. Use the gateway's sandbox simulation controls to mark the order
   paid, pending, failed or expired.
3. Confirm the return page shows the matching state and that
   `?status=paid` in the URL alone never shows success (the server re-checks).
4. In the gateway dashboard, replay the webhook / duplicate the event and
   confirm it is acknowledged as a duplicate. Send a tampered signature and
   confirm it is rejected with `401`.
5. Confirm `order_id`, `client_order_id`, amount and gateway transaction
   reference appear in the gateway dashboard.

Required scenario matrix before production:

| Scenario | Expected |
| --- | --- |
| Successful payment | `paid` only after gateway verification; thank-you state |
| Failed payment | failure state, no thank-you |
| Pending payment | pending state with re-check |
| Expired payment | expired state with retry |
| Duplicate webhook | second delivery acknowledged, not re-processed |
| Invalid signature | `401`, no processing |
| Stale timestamp | `401`, no processing |
| Amount/order mismatch | `404`/rejected, never success |

## 5. Administration

Use the UPI Gateway dashboard as the private administrator view: donation
reference (`client_order_id`), amount, status, transaction date and gateway
transaction reference/UTR are visible there. Keep the dashboard behind its
admin login. TOOLBOX does not publish donor or transaction information, and
collects no name, email or phone for donations.

## 6. Production security checklist

- [ ] Gateway on HTTPS, `APP_ENV=production`, `APP_DEBUG=false`.
- [ ] Public registration disabled; a single administrator-controlled merchant.
- [ ] Official provider integration only for live payments; sandbox tested.
- [ ] API secrets only in server environment variables.
- [ ] Redirect host allowlist contains only the TOOLBOX domain.
- [ ] Webhook secret configured; signature and timestamp checks pass.
- [ ] Duplicate event handling verified.
- [ ] Queue worker and scheduler running; webhook retries observed.
- [ ] Database and gateway backups configured.
- [ ] Vercel rate limits/firewall configured for `/api/donate/*` (the built-in
      limiter is per serverless instance).
- [ ] Upstash (or another shared store) configured if strict cross-instance
      deduplication is required.
- [ ] Amount limits and minimum donation reviewed.
- [ ] Real-device tests with GPay, PhonePe, Paytm and BHIM completed with a
      small live donation before announcing the feature.
- [ ] Monitor the gateway dashboard for mismatched amounts or references.

## 7. Known limitations

- Live payment integration is **not** claimed to work until real gateway
  credentials and device tests are completed.
- Vercel's rate limiter and event dedupe are per instance unless Upstash is
  configured. Payment state is still safe because the server always re-reads
  it from the gateway and never trusts webhook bodies.
- The gateway's own dashboard and provider integrations determine how a UPI
  payment is verified. TOOLBOX does not store card/UPI credentials.
- The default Paytm-for-Business integration in the gateway is unofficial and
  experimental; do not use it for live donations.
