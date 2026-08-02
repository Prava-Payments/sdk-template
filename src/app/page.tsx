'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import PravaCardForm from '@/components/PravaCardForm';
import { createPravaSession, checkPravaHealth, pollPaymentResult } from '@/app/actions';
import type { PaymentResultResponse, PaymentTransaction, PaymentLineItem, SessionResponse } from '@/app/actions';

type Approach = 'embed' | 'newtab';

// NEXT_PUBLIC_ vars are inlined at build time, so the environment is visible client-side
const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'https://sandbox.api.prava.space';
const IS_SANDBOX = BACKEND_URL.includes('sandbox.');

export default function HomePage() {
  const [healthy, setHealthy] = useState<boolean | null>(null);
  const [userId, setUserId] = useState('test_user_001');
  const [userEmail, setUserEmail] = useState('test@example.com');
  const [amount, setAmount] = useState('49.99');
  const [description, setDescription] = useState('Test Purchase');
  const [approach, setApproach] = useState<Approach>('embed');

  // Flow state
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [paymentResult, setPaymentResult] = useState<PaymentResultResponse | null>(null);
  const [showRawJson, setShowRawJson] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);

  // Polling state
  const [polling, setPolling] = useState(false);
  const [pollCount, setPollCount] = useState(0);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const addLog = (msg: string) => {
    const ts = new Date().toLocaleTimeString();
    setLogs((prev) => [`[${ts}] ${msg}`, ...prev]);
  };

  useEffect(() => {
    checkPravaHealth().then(({ healthy: h }) => setHealthy(h));
  }, []);

  const started = !!session;

  // ── Polling ────────────────────────────────────────────────

  const stopPolling = useCallback(() => {
    if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }
    setPolling(false);
  }, []);

  const startPolling = useCallback((sid: string) => {
    setPolling(true);
    setPollCount(0);
    addLog(`🔄 Polling for session: ${sid.slice(0, 12)}…`);
  }, []);

  useEffect(() => {
    if (!polling || !session) return;

    const doPoll = async () => {
      try {
        setPollCount((c) => c + 1);
        const result = await pollPaymentResult(session.session_id);

        if (result.status === 'completed') {
          setPaymentResult(result);
          stopPolling();
          addLog('✅ Payment completed! Credential generated.');
          // Credentials live on the line items, not on the transaction itself
          const li = result.transactions[0]?.line_items?.[0];
          if (li) {
            addLog(`   Token: ${li.token?.slice(0, 12)}…`);
            addLog(`   Dynamic CVV: ${li.dynamic_cvv}`);
          }
        } else if (result.status === 'failed') {
          setPaymentResult(result);
          stopPolling();
          addLog(`❌ Payment failed: ${result.transactions[0]?.error?.message || 'Unknown'}`);
        }
      } catch (err) {
        addLog(`⚠️ Poll error: ${err instanceof Error ? err.message : 'Unknown'}`);
      }
    };

    doPoll();
    pollingRef.current = setInterval(doPoll, 3000);
    return () => { if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; } };
  }, [polling, session, stopPolling]);

  // ── Actions ────────────────────────────────────────────────

  const handleBuy = async () => {
    setLoading(true);
    setPaymentResult(null);
    addLog(`Starting ${approach} flow — User: ${userId}, Amount: $${amount}`);

    try {
      const s = await createPravaSession({ userId, userEmail, amount, currency: 'USD', description });
      addLog(`Session created — ${s.session_id.slice(0, 12)}…`);
      setSession(s);
      startPolling(s.session_id);

      if (approach === 'newtab') {
        addLog('Opening iframe URL in new tab…');
        window.open(s.iframe_url, '_blank');
      }
    } catch (err) {
      addLog(`❌ ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    stopPolling();
    setSession(null);
    setPaymentResult(null);
    setPollCount(0);
    setShowRawJson(false);
    addLog('Reset — ready for new test');
  };

  const completedTxn: PaymentTransaction | null =
    paymentResult?.status === 'completed' ? paymentResult.transactions[0] ?? null : null;
  // Credentials (token, CVV, expiry) live on the line items, not the transaction
  const completedLi: PaymentLineItem | null = completedTxn?.line_items?.[0] ?? null;
  const failedTxn: PaymentTransaction | null =
    paymentResult?.status === 'failed' ? paymentResult.transactions[0] ?? null : null;

  // ── Render ─────────────────────────────────────────────────

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-sm border-b border-teal-100 sticky top-0 z-50">
        <div className="mx-auto max-w-6xl px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-teal-500 to-teal-700 text-white">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z" />
              </svg>
            </div>
            <div>
              <span className="text-base font-semibold text-gray-900">Prava</span>
              <span className="text-base text-gray-400 ml-1.5">SDK Playground</span>
            </div>
          </div>
          <div className="flex items-center gap-5">
            <a href="https://prava.space" target="_blank" rel="noopener noreferrer" className="text-sm text-gray-500 hover:text-teal-700 transition-colors">Website</a>
            <a href="https://docs.prava.space" target="_blank" rel="noopener noreferrer" className="text-sm text-gray-500 hover:text-teal-700 transition-colors">Docs</a>
            {/* Environment badge — make it impossible to hit production by accident without noticing */}
            <div className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              IS_SANDBOX ? 'bg-teal-50 text-teal-700 border border-teal-200' : 'bg-red-50 text-red-700 border border-red-300'
            }`}>
              <div className={`h-1.5 w-1.5 rounded-full ${IS_SANDBOX ? 'bg-teal-500' : 'bg-red-500 animate-pulse'}`} />
              {IS_SANDBOX ? 'Sandbox' : 'PRODUCTION'}
            </div>
            <div className="flex items-center gap-2 pl-4 border-l border-gray-200">
              <div className={`h-2 w-2 rounded-full ${healthy === null ? 'bg-gray-300 animate-pulse' : healthy ? 'bg-emerald-500' : 'bg-red-500'}`} />
              <span className="text-xs text-gray-500">{healthy === null ? 'Checking…' : healthy ? 'Online' : 'Offline'}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 mx-auto max-w-6xl w-full px-6 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          {/* Left — Config */}
          <div className="lg:col-span-2 space-y-5">
            <div className="rounded-xl bg-white border border-gray-200/80 p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-gray-900 mb-1">Test Configuration</h2>
              <p className="text-sm text-gray-500 mb-5">Configure session parameters for your test.</p>
              <div className="space-y-3.5">
                {[
                  { label: 'User ID', value: userId, onChange: setUserId, type: 'text' },
                  { label: 'User Email', value: userEmail, onChange: setUserEmail, type: 'email' },
                  { label: 'Amount (USD)', value: amount, onChange: setAmount, type: 'text' },
                  { label: 'Product Description', value: description, onChange: setDescription, type: 'text' },
                ].map(({ label, value, onChange, type }) => (
                  <div key={label}>
                    <label className="block text-xs font-medium text-gray-500 mb-1.5">{label}</label>
                    <input type={type} value={value} onChange={(e) => onChange(e.target.value)} disabled={started}
                      className="w-full rounded-lg border border-gray-200 bg-gray-50/50 px-3.5 py-2.5 text-sm text-gray-900 focus:border-teal-400 focus:ring-2 focus:ring-teal-100 outline-none transition-all disabled:opacity-50" />
                  </div>
                ))}
              </div>
            </div>

            {/* Sandbox Card Info */}
            <div className="rounded-xl bg-white border border-gray-200/80 p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-gray-900 mb-2">Sandbox Test Card</h3>
              <p className="text-sm text-gray-500 leading-relaxed">
                Network test cards are provided by the Prava team. Contact{' '}
                <a href="mailto:support@prava.space" className="font-medium text-teal-600 hover:text-teal-800 underline underline-offset-2">
                  support@prava.space
                </a>{' '}
                to get your sandbox test card details.
              </p>
              <p className="text-sm text-gray-500 leading-relaxed mt-2">
                First run on a new browser shows a one-time-code screen (device binding) —
                the sandbox test code is <span className="font-mono font-medium text-gray-700">456789</span>.
              </p>
            </div>

            {/* Event Log */}
            <div className="rounded-xl bg-white border border-gray-200/80 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-gray-900">Event Log</h3>
                {logs.length > 0 && (
                  <button onClick={() => setLogs([])} className="text-xs text-gray-400 hover:text-teal-600 transition-colors">Clear</button>
                )}
              </div>
              <div className="max-h-44 overflow-y-auto space-y-1">
                {logs.length === 0
                  ? <p className="text-xs text-gray-400 italic py-2">No events yet. Start a test flow.</p>
                  : logs.map((log, i) => <p key={i} className="text-xs font-mono text-gray-600 leading-relaxed py-0.5">{log}</p>)
                }
              </div>
            </div>
          </div>

          {/* Right — Product + Payment */}
          <div className="lg:col-span-3 space-y-5">
            {/* Checkout Mode */}
            <div className="flex items-center justify-between rounded-xl bg-white border border-gray-200/80 px-5 py-3.5 shadow-sm">
              <span className="text-sm font-semibold text-gray-900">Checkout Mode</span>
              <div className="flex rounded-lg bg-gray-100 p-0.5">
                {(['embed', 'newtab'] as Approach[]).map((mode) => (
                  <button key={mode} onClick={() => !started && setApproach(mode)}
                    className={`rounded-md px-4 py-1.5 text-xs font-medium transition-all ${
                      approach === mode ? 'bg-teal-600 text-white shadow-sm' : 'text-gray-500 hover:text-gray-700'
                    } ${started ? 'opacity-50 cursor-not-allowed' : ''}`}>
                    {mode === 'embed' ? 'Embed in Page' : 'New Tab'}
                  </button>
                ))}
              </div>
            </div>

            {/* Product Card */}
            <div className="flex justify-center">
              <div className="w-full max-w-sm rounded-xl bg-white border border-gray-200/80 shadow-sm overflow-hidden">
                <div className="h-44 bg-gradient-to-br from-gray-800 to-gray-900 flex items-center justify-center relative overflow-hidden">
                  <div className="absolute inset-0 opacity-20">
                    <div className="absolute top-4 left-4 w-20 h-20 rounded-full bg-teal-400/30 blur-xl" />
                    <div className="absolute bottom-4 right-4 w-32 h-32 rounded-full bg-teal-500/20 blur-2xl" />
                  </div>
                  <div className="text-center relative z-10">
                    <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 backdrop-blur-sm border border-white/20">
                      <svg className="h-7 w-7 text-white/90" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007zM8.625 10.5a.375.375 0 11-.75 0 .375.375 0 01.75 0zm7.5 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                      </svg>
                    </div>
                    <p className="text-white/70 text-xs font-medium tracking-wider uppercase">Demo Product</p>
                  </div>
                </div>
                <div className="p-5">
                  <h3 className="text-base font-semibold text-gray-900 mb-0.5">{description || 'Test Product'}</h3>
                  <p className="text-xs text-gray-500 mb-4">Checkout via Prava SDK</p>
                  <div className="mb-4">
                    <p className="text-2xl font-bold text-gray-900">${amount}</p>
                    <p className="text-xs text-gray-400">USD</p>
                  </div>

                  {!started && !paymentResult && (
                    <button onClick={handleBuy} disabled={loading}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-gray-800 transition-colors disabled:opacity-50">
                      {loading
                        ? <><div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> Creating Session…</>
                        : 'Buy'}
                    </button>
                  )}

                  {paymentResult && (
                    <button onClick={handleReset}
                      className="w-full rounded-lg border border-gray-200 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors">
                      Start New Test
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Polling Indicator */}
            {polling && !paymentResult && (
              <div className="rounded-xl bg-white border border-teal-200 p-5 shadow-sm">
                <div className="flex items-center gap-4">
                  <div className="relative flex-shrink-0">
                    <div className="h-10 w-10 rounded-full bg-teal-50 flex items-center justify-center">
                      <div className="h-5 w-5 animate-spin rounded-full border-2 border-teal-200 border-t-teal-600" />
                    </div>
                    <div className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-teal-500 animate-pulse" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-gray-900">Waiting for payment…</p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Polling · Attempt {pollCount}
                      {session && <span className="text-gray-400"> · {session.session_id.slice(0, 12)}…</span>}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="h-1.5 w-1.5 rounded-full bg-teal-400 animate-bounce" style={{ animationDelay: `${i * 150}ms` }} />
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Credential Card — Completed */}
            {completedTxn && completedLi && paymentResult && (
              <div className="rounded-xl overflow-hidden shadow-sm border border-emerald-200">
                <div className="bg-gradient-to-r from-gray-900 to-gray-800 px-6 py-5 relative overflow-hidden">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="h-6 w-6 rounded-md bg-emerald-500/20 flex items-center justify-center">
                      <svg className="h-3.5 w-3.5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">Agentic Payment Credential</span>
                  </div>
                  <p className="text-lg font-mono text-white/90 tracking-widest mb-3">
                    {completedLi.token ? `${completedLi.token.slice(0, 4)} •••• •••• ${completedLi.token.slice(-4)}` : '•••• •••• •••• ••••'}
                  </p>
                  <div className="flex items-center gap-6">
                    <div>
                      <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-0.5">Expiry</p>
                      <p className="text-sm font-mono text-white/80">{completedLi.expiry_month}/{completedLi.expiry_year}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-0.5">Dynamic CVV</p>
                      <p className="text-sm font-mono text-white/80">{completedLi.dynamic_cvv}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-500 uppercase tracking-wider mb-0.5">Status</p>
                      <p className="text-sm font-mono text-emerald-400">Completed</p>
                    </div>
                  </div>
                </div>
                <div className="bg-white px-6 py-4">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-semibold text-gray-900">Response</p>
                    <button onClick={() => setShowRawJson(!showRawJson)}
                      className="text-xs text-teal-600 hover:text-teal-800 font-medium transition-colors">
                      {showRawJson ? 'Hide' : 'Show'} JSON
                    </button>
                  </div>
                  {showRawJson ? (
                    <pre className="mt-2 rounded-lg bg-gray-900 p-4 text-xs font-mono text-gray-300 overflow-x-auto max-h-64 overflow-y-auto">
                      {JSON.stringify(paymentResult, null, 2)}
                    </pre>
                  ) : (
                    <div className="text-xs text-gray-500 space-y-1">
                      <div className="flex justify-between"><span>Session ID</span><span className="font-mono text-gray-700">{paymentResult.session_id.slice(0, 16)}…</span></div>
                      <div className="flex justify-between"><span>Order ID</span><span className="font-mono text-gray-700">{paymentResult.order_id?.slice(0, 16)}…</span></div>
                      <div className="flex justify-between"><span>Transaction ID</span><span className="font-mono text-gray-700">{completedTxn.txn_id.slice(0, 16)}…</span></div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Payment Failed */}
            {failedTxn && paymentResult && (
              <div className="rounded-xl border border-red-200 bg-red-50/50 p-6 shadow-sm">
                <h3 className="text-sm font-semibold text-red-800 mb-1">Payment Failed</h3>
                <p className="text-xs text-red-600">{failedTxn.error?.message || 'Unknown error'}</p>
                {failedTxn.error?.code && (
                  <p className="text-xs font-mono text-red-500 bg-red-100 rounded-md px-3 py-1.5 mt-2">Error code: {failedTxn.error.code}</p>
                )}
              </div>
            )}

            {/* Embedded Card Form */}
            {approach === 'embed' && session && !paymentResult && (
              <div className="rounded-xl bg-white border border-gray-200/80 p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900">Secure Card Form</h3>
                    <p className="text-xs text-gray-500 mt-0.5">PCI-compliant iframe — card data never touches your app</p>
                  </div>
                  <button onClick={handleReset} className="text-xs text-gray-400 hover:text-gray-600 transition-colors">Cancel</button>
                </div>
                <PravaCardForm
                  session={session}
                  onError={(err) => addLog(`❌ Error: ${err.message}`)}
                />
              </div>
            )}

            {/* How It Works */}
            <div className="rounded-xl bg-white border border-gray-200/80 p-6 shadow-sm">
              <h3 className="text-sm font-semibold text-gray-900 mb-4">How It Works</h3>
              <div className="space-y-0">
                {[
                  { step: '01', title: 'Session Created', desc: 'Your server calls POST /v1/sessions with the secret key' },
                  { step: '02', title: 'Iframe Loaded', desc: 'The secure PCI-compliant card form is mounted' },
                  { step: '03', title: 'Card Entered', desc: 'User enters card in the iframe — your app never sees it' },
                  { step: '04', title: 'Tokenized', desc: 'Card is tokenized and enrolled via Visa Intelligent Commerce' },
                  { step: '05', title: 'Device Binding (first time)', desc: 'On a new browser/device the issuer sends a one-time code — sandbox test code: 456789' },
                  { step: '06', title: 'Passkey Registered', desc: 'User approves biometric authentication (Face ID / Touch ID) on the card network’s hosted page' },
                  { step: '07', title: 'Credential Generated', desc: 'Your app receives the network token + dynamic CVV (on transactions[].line_items[])' },
                ].map((item, i, arr) => (
                  <div key={item.step} className={`flex items-start gap-4 py-3 ${i < arr.length - 1 ? 'border-b border-gray-100' : ''}`}>
                    <span className="flex-shrink-0 text-xs font-mono font-bold text-teal-600 bg-teal-50 rounded-md px-2 py-1 mt-0.5">{item.step}</span>
                    <div>
                      <p className="text-sm font-medium text-gray-900">{item.title}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="py-6 text-center">
        <span className="text-xs text-gray-400">Powered by </span>
        <span className="text-xs font-semibold text-teal-700">Prava</span>
      </footer>
    </div>
  );
}
