'use server';

// ── Configuration ─────────────────────────────────────────
// Sandbox by default. Production is https://api.prava.space — switch the URL
// and the keys (sk_live_/pk_live_) TOGETHER; they only work as a matched pair.
const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'https://sandbox.api.prava.space';
const MERCHANT_SECRET_KEY = process.env.MERCHANT_SECRET_KEY;

/**
 * Refuse to run with a key/URL environment mismatch. sk_test_ keys only work
 * against sandbox, sk_live_ only against production — a mismatch means every
 * call fails with 401, or worse, a test run silently targets production.
 */
function assertEnvironmentMatch() {
  if (!MERCHANT_SECRET_KEY) return; // separate "not configured" error below
  const isSandboxUrl = BACKEND_URL.includes('sandbox.');
  if (MERCHANT_SECRET_KEY.startsWith('sk_test_') && !isSandboxUrl) {
    throw new Error(
      'Environment mismatch: sk_test_ (sandbox) key pointed at the PRODUCTION API.\n' +
      `  NEXT_PUBLIC_BACKEND_URL=${BACKEND_URL}\n` +
      'Sandbox keys only work against https://sandbox.api.prava.space — update .env.local.'
    );
  }
  if (MERCHANT_SECRET_KEY.startsWith('sk_live_') && isSandboxUrl) {
    throw new Error(
      'Environment mismatch: sk_live_ (production) key pointed at the SANDBOX API.\n' +
      `  NEXT_PUBLIC_BACKEND_URL=${BACKEND_URL}\n` +
      'Live keys only work against https://api.prava.space — update .env.local.'
    );
  }
}

// ── Types ──────────────────────────────────────────────────

export interface SessionResponse {
  session_id: string;
  session_token: string;
  expires_at: string;
  iframe_url: string;
  order_id: string;
}

interface CreateSessionParams {
  userId: string;
  userEmail: string;
  amount?: string;
  currency?: string;
  description?: string;
  merchantName?: string;
  merchantUrl?: string;
  merchantCountry?: string;
}

// Credentials live on the LINE ITEMS, not on the transaction itself:
// result.transactions[0].line_items[0].token
export interface PaymentLineItem {
  txn_ref_id: string;   // keep this — needed for report-status
  merchant_name: string;
  merchant_url: string | null;
  total_amount: string;
  status: string;
  token: string | null;
  dynamic_cvv: string | null;
  expiry_month: string | null;
  expiry_year: string | null;
}

export interface PaymentTransaction {
  txn_id: string;
  status: 'pending' | 'awaiting_result' | 'completed' | 'failed' | string;
  line_items: PaymentLineItem[];
  error?: {
    code: string;
    message: string;
  };
}

export interface PaymentResultResponse {
  session_id: string;
  order_id: string | null;
  status: 'pending' | 'awaiting_result' | 'completed' | 'failed' | string;
  transactions: PaymentTransaction[];
}

// ── Server Actions ─────────────────────────────────────────

export async function createPravaSession({
  userId,
  userEmail,
  amount = '99.99',
  currency = 'USD',
  description,
  // The DESTINATION merchant — the real store the user is buying from, NOT your app.
  // Example uses a real merchant; replace with the actual merchant of the purchase.
  merchantName = 'Zara',
  merchantUrl = 'https://www.zara.com',
  merchantCountry = 'US',
}: CreateSessionParams): Promise<SessionResponse> {
  if (!MERCHANT_SECRET_KEY || MERCHANT_SECRET_KEY.includes('YOUR_SECRET_KEY')) {
    throw new Error(
      'MERCHANT_SECRET_KEY not configured. Add it to .env.local:\n' +
      'MERCHANT_SECRET_KEY=sk_test_your_key_here'
    );
  }
  assertEnvironmentMatch();

  const res = await fetch(`${BACKEND_URL}/v1/sessions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${MERCHANT_SECRET_KEY}`,
    },
    body: JSON.stringify({
      user_id: userId,
      user_email: userEmail,
      total_amount: amount,
      currency,
      description: description || 'Test Purchase',
      purchase_context: [
        {
          merchant_details: {
            name: merchantName,
            url: merchantUrl,
            country_code_iso2: merchantCountry,
            category_code: '5651',   // that merchant's MCC (5651 = apparel)
            category: 'Apparel',
          },
          product_details: [
            {
              description: description || 'Test Purchase',
              unit_price: amount,
              quantity: 1,
            },
          ],
          effective_until_minutes: 15,
        },
      ],
    }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ error: { message: 'Unknown error' } }));
    throw new Error(errorData.error?.message || `Failed to create session (HTTP ${res.status})`);
  }

  return res.json();
}

export async function pollPaymentResult(sessionId: string): Promise<PaymentResultResponse> {
  if (!MERCHANT_SECRET_KEY) {
    throw new Error('MERCHANT_SECRET_KEY not configured.');
  }
  assertEnvironmentMatch();

  const res = await fetch(`${BACKEND_URL}/v1/sessions/${sessionId}/payment-result?_t=${Date.now()}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${MERCHANT_SECRET_KEY}`,
    },
    cache: 'no-store',
    next: { revalidate: 0 },
  });

  if (!res.ok) {
    if (res.status === 404) {
      throw new Error('Session not found');
    }
    const errorData = await res.json().catch(() => ({ error: { message: 'Unknown error' } }));
    throw new Error(errorData.error?.message || `Failed to poll result (HTTP ${res.status})`);
  }

  return res.json();
}

/**
 * Report the payment outcome after charging the credential — REQUIRED in a real
 * integration (APPROVED or DECLINED, every time). Unreported checkouts stay
 * stuck in `awaiting_result`. This playground doesn't charge the credential,
 * so it never calls this; wire it into your checkout once you do.
 */
export async function reportPaymentStatus(
  sessionId: string,
  txnRefId: string, // line_items[].txn_ref_id from the payment result
  txnStatus: 'APPROVED' | 'DECLINED',
): Promise<{ status: string }> {
  if (!MERCHANT_SECRET_KEY) {
    throw new Error('MERCHANT_SECRET_KEY not configured.');
  }
  assertEnvironmentMatch();

  const res = await fetch(`${BACKEND_URL}/v1/sessions/${sessionId}/report-status`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${MERCHANT_SECRET_KEY}`,
    },
    body: JSON.stringify({ txn_ref_id: txnRefId, txn_status: txnStatus }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({ error: { message: 'Unknown error' } }));
    throw new Error(errorData.error?.message || `Failed to report status (HTTP ${res.status})`);
  }

  return res.json();
}

export async function checkPravaHealth(): Promise<{ healthy: boolean }> {
  try {
    const res = await fetch(`${BACKEND_URL}/health`, { cache: 'no-store' });
    return { healthy: res.ok };
  } catch {
    return { healthy: false };
  }
}
