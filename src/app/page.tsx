'use client';

import { useState, useEffect } from 'react';
import type { CollectPANResult } from '@prava-sdk/core';
import PravaCardForm from '@/components/PravaCardForm';
import { createPravaSession, checkPravaHealth } from '@/app/actions';

type Approach = 'embed' | 'newtab';

export default function HomePage() {
  const [healthy, setHealthy] = useState<boolean | null>(null);
  const [userId, setUserId] = useState('test_user_001');
  const [userEmail, setUserEmail] = useState('test@example.com');
  const [amount, setAmount] = useState('49.99');
  const [description, setDescription] = useState('Test Purchase');
  const [approach, setApproach] = useState<Approach>('embed');
  const [started, setStarted] = useState(false);
  const [enrolledCard, setEnrolledCard] = useState<CollectPANResult | null>(null);
  const [newTabLoading, setNewTabLoading] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [qty, setQty] = useState(1);

  const addLog = (message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs((prev) => [`[${timestamp}] ${message}`, ...prev]);
  };

  useEffect(() => {
    checkPravaHealth().then(({ healthy: h }) => setHealthy(h));
  }, []);

  const totalAmount = (parseFloat(amount || '0') * qty).toFixed(2);

  const handleBuy = async () => {
    if (approach === 'embed') {
      setStarted(true);
      setEnrolledCard(null);
      addLog(`Starting embedded flow — User: ${userId}, Amount: $${totalAmount}`);
    } else {
      setNewTabLoading(true);
      addLog(`Starting new-tab flow — User: ${userId}, Amount: $${totalAmount}`);
      try {
        const session = await createPravaSession({
          userId,
          userEmail,
          amount: totalAmount,
          currency: 'USD',
          description,
        });
        addLog(`Session created — Order: ${session.order_id}`);
        addLog(`Opening iframe URL in new tab…`);
        window.open(session.iframe_url, '_blank');
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Unknown error';
        addLog(`❌ Error: ${msg}`);
        alert('Failed to start checkout: ' + msg);
      } finally {
        setNewTabLoading(false);
      }
    }
  };

  const handleReset = () => {
    setStarted(false);
    setEnrolledCard(null);
    addLog('Reset — ready for new test');
  };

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
            <div className="flex items-center gap-2 pl-4 border-l border-gray-200">
              <div className={`h-2 w-2 rounded-full ${healthy === null ? 'bg-gray-300 animate-pulse' : healthy ? 'bg-emerald-500' : 'bg-red-500'}`} />
              <span className="text-xs text-gray-500">
                {healthy === null ? 'Checking…' : healthy ? 'Online' : 'Offline'}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto max-w-6xl w-full px-6 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
          {/* Left Column — Config */}
          <div className="lg:col-span-2 space-y-5">
            {/* Test Configuration */}
            <div className="rounded-xl bg-white border border-gray-200/80 p-6 shadow-sm">
              <h2 className="text-lg font-semibold text-gray-900 mb-1">Test Configuration</h2>
              <p className="text-sm text-gray-500 mb-5">Configure session parameters for your test.</p>
              <div className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1.5">User ID</label>
                  <input type="text" value={userId} onChange={(e) => setUserId(e.target.value)}
                    className="w-full rounded-lg border border-gray-200 bg-gray-50/50 px-3.5 py-2.5 text-sm text-gray-900 focus:border-teal-400 focus:ring-2 focus:ring-teal-100 outline-none transition-all"
                    disabled={started} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1.5">User Email</label>
                  <input type="email" value={userEmail} onChange={(e) => setUserEmail(e.target.value)}
                    className="w-full rounded-lg border border-gray-200 bg-gray-50/50 px-3.5 py-2.5 text-sm text-gray-900 focus:border-teal-400 focus:ring-2 focus:ring-teal-100 outline-none transition-all"
                    disabled={started} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1.5">Amount (USD)</label>
                  <input type="text" value={amount} onChange={(e) => setAmount(e.target.value)}
                    className="w-full rounded-lg border border-gray-200 bg-gray-50/50 px-3.5 py-2.5 text-sm text-gray-900 focus:border-teal-400 focus:ring-2 focus:ring-teal-100 outline-none transition-all"
                    disabled={started} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1.5">Product Description</label>
                  <input type="text" value={description} onChange={(e) => setDescription(e.target.value)}
                    className="w-full rounded-lg border border-gray-200 bg-gray-50/50 px-3.5 py-2.5 text-sm text-gray-900 focus:border-teal-400 focus:ring-2 focus:ring-teal-100 outline-none transition-all"
                    disabled={started} />
                </div>
              </div>
            </div>

            {/* Test Card Info → Contact Support */}
            <div className="rounded-xl bg-white border border-gray-200/80 p-5 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <div className="flex h-6 w-6 items-center justify-center rounded-md bg-teal-50 text-teal-600">
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z" />
                  </svg>
                </div>
                <h3 className="text-sm font-semibold text-gray-900">Sandbox Test Card</h3>
              </div>
              <p className="text-sm text-gray-500 leading-relaxed">
                Network test cards are provided by the Prava team. Contact{' '}
                <a href="mailto:support@prava.space" className="font-medium text-teal-600 hover:text-teal-800 underline underline-offset-2">
                  support@prava.space
                </a>{' '}
                to get your sandbox test card details.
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
                {logs.length === 0 ? (
                  <p className="text-xs text-gray-400 italic py-2">No events yet. Start a test flow.</p>
                ) : (
                  logs.map((log, i) => (
                    <p key={i} className="text-xs font-mono text-gray-600 leading-relaxed py-0.5">{log}</p>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Right Column — Product Card + Payment */}
          <div className="lg:col-span-3 space-y-5">
            {/* Checkout Mode — Prominent */}
            <div className="flex items-center justify-between rounded-xl bg-white border border-gray-200/80 px-5 py-3.5 shadow-sm">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
                  </svg>
                </div>
                <span className="text-sm font-semibold text-gray-900">Checkout Mode</span>
              </div>
              <div className="flex rounded-lg bg-gray-100 p-0.5">
                <button
                  onClick={() => { setApproach('embed'); setStarted(false); setEnrolledCard(null); }}
                  className={`rounded-md px-4 py-1.5 text-xs font-medium transition-all ${
                    approach === 'embed' ? 'bg-teal-600 text-white shadow-sm' : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  Embed in Page
                </button>
                <button
                  onClick={() => { setApproach('newtab'); setStarted(false); setEnrolledCard(null); }}
                  className={`rounded-md px-4 py-1.5 text-xs font-medium transition-all ${
                    approach === 'newtab' ? 'bg-teal-600 text-white shadow-sm' : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  New Tab
                </button>
              </div>
            </div>

            {/* Product Item Card — Compact & Centered */}
            <div className="flex justify-center">
            <div className="w-full max-w-sm rounded-xl bg-white border border-gray-200/80 shadow-sm overflow-hidden">
              {/* Product Image */}
              <div className="h-52 bg-gradient-to-br from-gray-800 to-gray-900 flex items-center justify-center relative overflow-hidden">
                <div className="absolute inset-0 opacity-20">
                  <div className="absolute top-4 left-4 w-20 h-20 rounded-full bg-teal-400/30 blur-xl" />
                  <div className="absolute bottom-4 right-4 w-32 h-32 rounded-full bg-teal-500/20 blur-2xl" />
                </div>
                <div className="text-center relative z-10">
                  <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 backdrop-blur-sm border border-white/20">
                    <svg className="h-8 w-8 text-white/90" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007zM8.625 10.5a.375.375 0 11-.75 0 .375.375 0 01.75 0zm7.5 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                    </svg>
                  </div>
                  <p className="text-white/70 text-xs font-medium tracking-wider uppercase">Demo Product</p>
                </div>
              </div>

              {/* Product Details */}
              <div className="p-5">
                <h3 className="text-lg font-semibold text-gray-900 mb-1">{description || 'Test Product'}</h3>
                <p className="text-sm text-gray-500 mb-4">AI-powered checkout experience via Prava SDK</p>

                <div className="flex items-end justify-between mb-5">
                  <div>
                    <p className="text-2xl font-bold text-gray-900">${totalAmount}</p>
                    <p className="text-xs text-gray-400 mt-0.5">USD</p>
                  </div>
                  {/* Quantity */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setQty(Math.max(1, qty - 1))}
                      disabled={started}
                      className="h-8 w-8 rounded-lg border border-gray-200 flex items-center justify-center text-gray-500 hover:border-teal-300 hover:text-teal-600 transition-all disabled:opacity-40"
                    >
                      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 12h-15" />
                      </svg>
                    </button>
                    <span className="text-sm font-semibold text-gray-900 w-6 text-center">{qty}</span>
                    <button
                      onClick={() => setQty(qty + 1)}
                      disabled={started}
                      className="h-8 w-8 rounded-lg border border-gray-200 flex items-center justify-center text-gray-500 hover:border-teal-300 hover:text-teal-600 transition-all disabled:opacity-40"
                    >
                      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
                      </svg>
                    </button>
                  </div>
                </div>

                {/* Buy / Loading / Reset Button */}
                {!started && !enrolledCard && (
                  <button
                    onClick={handleBuy}
                    disabled={newTabLoading}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-gray-900 px-5 py-3 text-sm font-medium text-white hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {newTabLoading ? (
                      <>
                        <div className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                        Creating Session…
                      </>
                    ) : (
                      <>
                        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z" />
                        </svg>
                        Buy
                      </>
                    )}
                  </button>
                )}

                {enrolledCard && (
                  <button onClick={handleReset}
                    className="w-full rounded-lg border border-gray-200 bg-white px-5 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors">
                    Start New Test
                  </button>
                )}
              </div>
            </div>
            </div>

            {/* Success Card */}
            {enrolledCard && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-6 text-center shadow-sm">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100">
                  <svg className="h-6 w-6 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-emerald-800 mb-1">Payment Complete!</h3>
                <p className="text-base text-emerald-700">{enrolledCard.brand.toUpperCase()} •••• {enrolledCard.last4}</p>
                <p className="text-sm text-emerald-600 mt-0.5">Expires {enrolledCard.expMonth}/{enrolledCard.expYear}</p>
                <p className="text-xs text-gray-500 mt-3 font-mono">Enrollment: {enrolledCard.enrollmentId}</p>
              </div>
            )}

            {/* Embedded Iframe Area (shows below product card when embed mode + started) */}
            {approach === 'embed' && started && !enrolledCard && (
              <div className="rounded-xl bg-white border border-gray-200/80 p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900">Secure Card Form</h3>
                    <p className="text-xs text-gray-500 mt-0.5">PCI-compliant iframe — card data never touches your app</p>
                  </div>
                  <button onClick={handleReset}
                    className="text-xs text-gray-400 hover:text-gray-600 transition-colors">
                    Cancel
                  </button>
                </div>
                <PravaCardForm
                  userId={userId}
                  userEmail={userEmail}
                  amount={totalAmount}
                  currency="USD"
                  description={description}
                  onSuccess={(result) => {
                    setEnrolledCard(result);
                    addLog(`✅ Card enrolled: ${result.brand} •••• ${result.last4}`);
                    addLog(`   Enrollment ID: ${result.enrollmentId}`);
                  }}
                  onError={(error) => { addLog(`❌ Error: ${error.message}`); }}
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
                  { step: '04', title: 'Tokenized with Visa', desc: 'Card is tokenized and enrolled for Visa Intelligent Commerce' },
                  { step: '05', title: 'Passkey Registered', desc: 'User approves biometric authentication (Face ID / Touch ID)' },
                  { step: '06', title: 'Success!', desc: 'Your app receives enrollmentId, last4, brand' },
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

      {/* Footer */}
      <footer className="py-6 text-center">
        <span className="text-xs text-gray-400">Powered by </span>
        <span className="text-xs font-semibold text-teal-700">Prava</span>
      </footer>
    </div>
  );
}
