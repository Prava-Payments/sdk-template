# Prava SDK Playground

A minimal Next.js app demonstrating the **Prava SDK** integration — session creation, PCI-compliant card collection via iframe, and polling for tokenized payment credentials.

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env.local
# Then edit .env.local with your credentials

# 3. Run
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment Variables

Create `.env.local` with:

```env
MERCHANT_SECRET_KEY=sk_test_your_key_here
NEXT_PUBLIC_PUBLISHABLE_KEY=pk_test_your_key_here
NEXT_PUBLIC_BACKEND_URL=https://sandbox.api.prava.space
```

### Sandbox vs. production — keys and URL are a matched pair

| Environment | Backend URL | Keys |
|-------------|-------------|------|
| **Sandbox** | `https://sandbox.api.prava.space` | `sk_test_*` / `pk_test_*` |
| **Production** | `https://api.prava.space` | `sk_live_*` / `pk_live_*` |

> ⚠️ `sk_test_` keys only work against the **sandbox** URL, `sk_live_` only against
> **production** — a mismatch fails with `401`. This app **refuses to create a session
> on a mismatch** and shows the active environment as a badge in the header, so a test
> run can't silently hit production. Switch the URL and the keys **together** when going live.

Contact [support@prava.space](mailto:support@prava.space) for sandbox credentials and test card details. The first run on a new browser also shows a one-time-code screen (device binding) — the sandbox test code is `456789`.

## Architecture

This template has **3 key files** — that's the entire integration:

```
src/
├── app/
│   ├── actions.ts          # Server actions: create session, poll result
│   └── page.tsx            # Main page: config, checkout flow, result display
└── components/
    └── PravaCardForm.tsx   # SDK wrapper: mounts PCI iframe
```

### How the flow works

1. **`actions.ts`** — Server-side only. Creates sessions via `POST /v1/sessions` using your secret key. Polls `GET /v1/sessions/{id}/payment-result` for completion, and exposes `reportPaymentStatus` for the (required) `report-status` call after you charge the credential. Refuses to run if your keys and backend URL are from different environments.

2. **`page.tsx`** — Client-side orchestrator. Calls the server action to create a session, passes it to the card form, and polls for the result.

3. **`PravaCardForm.tsx`** — Thin wrapper around `@prava-sdk/core`. Takes a pre-created session, initializes `PravaSDK`, and calls `sdk.collectPAN()` to mount the secure iframe.

### Key integration pattern

```typescript
// Server: Create session (actions.ts)
const session = await createPravaSession({ userId, userEmail, amount });

// Client: Mount iframe (PravaCardForm.tsx)
const sdk = new PravaSDK({ publishableKey: PUBLISHABLE_KEY });
await sdk.collectPAN({
  sessionToken: session.session_token,
  iframeUrl: session.iframe_url,
  container: document.getElementById('card-form'),
  onReady: () => { /* iframe loaded */ },
  onSuccess: () => { /* card enrolled */ },
  onError: (err) => { /* handle error */ },
});

// Server: Poll for result (actions.ts)
const result = await pollPaymentResult(session.session_id);
// Credentials live on the LINE ITEMS, not the transaction:
// result.transactions[0].line_items[0].token       → network token
// result.transactions[0].line_items[0].dynamic_cvv → one-time CVV
// result.transactions[0].line_items[0].txn_ref_id  → keep for report-status

// Server: After charging the credential, report the outcome (required in a
// real integration — APPROVED or DECLINED, every time)
await reportPaymentStatus(session.session_id, lineItem.txn_ref_id, 'APPROVED');
```

## Two Checkout Modes

- **Embed in Page** — iframe mounts directly in the page
- **New Tab** — opens the Prava-hosted checkout in a new browser tab

Both modes poll for the payment result on the server side.

## Tech Stack

- [Next.js 16](https://nextjs.org/) (App Router + Server Actions)
- [@prava-sdk/core](https://www.npmjs.com/package/@prava-sdk/core)
- [Tailwind CSS 4](https://tailwindcss.com/)
