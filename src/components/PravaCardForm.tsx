'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { PravaSDK } from '@prava-sdk/core';
import type { PravaError, CardValidationState } from '@prava-sdk/core';

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_PUBLISHABLE_KEY || '';

interface PravaCardFormProps {
  /** Pre-created session from the server action */
  session: {
    session_token: string;
    iframe_url: string;
    order_id: string;
    expires_at: string;
  };
  onError?: (error: PravaError | Error) => void;
}

export default function PravaCardForm({ session, onError }: PravaCardFormProps) {
  const sdkRef = useRef<PravaSDK | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hasStarted = useRef(false);

  const [loading, setLoading] = useState(true);
  const [sdkReady, setSdkReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationState, setValidationState] = useState<CardValidationState | null>(null);

  const mountSdk = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSdkReady(false);

    if (sdkRef.current) {
      sdkRef.current.destroy();
      sdkRef.current = null;
    }

    try {
      const sdk = new PravaSDK({ publishableKey: PUBLISHABLE_KEY });
      sdkRef.current = sdk;

      if (containerRef.current) {
        await sdk.collectPAN({
          sessionToken: session.session_token,
          iframeUrl: session.iframe_url,
          container: containerRef.current,
          onReady: () => {
            setSdkReady(true);
            setLoading(false);
          },
          onChange: (state: CardValidationState) => setValidationState(state),
          onSuccess: () => {}, // Completion handled by parent via polling
          onError: (err: PravaError) => {
            setError(err.message);
            onError?.(err);
          },
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      setError(msg);
      onError?.(err instanceof Error ? err : new Error(msg));
      setLoading(false);
    }
  }, [session, onError]);

  // Mount SDK on first render (handles React Strict Mode double-mount)
  useEffect(() => {
    if (!hasStarted.current) {
      hasStarted.current = true;
      mountSdk();
    }
    return () => {
      sdkRef.current?.destroy();
      sdkRef.current = null;
      hasStarted.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fallback: detect iframe in container if onReady doesn't fire
  useEffect(() => {
    const container = containerRef.current;
    if (!container || sdkReady) return;

    const hideLoading = () => {
      setSdkReady(true);
      setLoading(false);
    };

    const observer = new MutationObserver(() => {
      if (container.querySelector('iframe')) hideLoading();
    });
    observer.observe(container, { childList: true, subtree: true });

    // Hard fallback — hide loading after 5s regardless
    const timeout = setTimeout(() => setLoading(false), 5000);

    return () => {
      observer.disconnect();
      clearTimeout(timeout);
    };
  }, [sdkReady]);

  return (
    <div>
      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p className="font-medium">Error</p>
          <p className="mt-0.5">{error}</p>
          <button onClick={mountSdk} className="mt-2 text-sm font-medium text-red-600 hover:text-red-800 underline">
            Try Again
          </button>
        </div>
      )}

      {loading && !sdkReady && !error && (
        <div className="flex flex-col items-center justify-center py-12 text-gray-500">
          <div className="mb-3 h-8 w-8 animate-spin rounded-full border-2 border-gray-300 border-t-teal-600" />
          <p className="text-sm">Loading secure card form…</p>
        </div>
      )}

      {validationState && sdkReady && (
        <div className="mb-3 flex items-center gap-4 text-xs font-medium">
          <span className={validationState.cardNumber.isValid ? 'text-green-600' : 'text-gray-400'}>
            {validationState.cardNumber.isValid ? '✓' : '○'} Card Number
          </span>
          <span className={validationState.expiry.isValid ? 'text-green-600' : 'text-gray-400'}>
            {validationState.expiry.isValid ? '✓' : '○'} Expiry
          </span>
          <span className={validationState.cvv.isValid ? 'text-green-600' : 'text-gray-400'}>
            {validationState.cvv.isValid ? '✓' : '○'} CVV
          </span>
          {validationState.isComplete && (
            <span className="ml-auto text-green-600 font-semibold">All fields valid ✓</span>
          )}
        </div>
      )}

      <div ref={containerRef} id="prava-card-form" className="min-h-[400px] rounded-xl overflow-hidden" />
    </div>
  );
}
