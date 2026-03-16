'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { PravaSDK } from '@prava-sdk/core';
import type { CollectPANResult, PravaError, CardValidationState } from '@prava-sdk/core';
import { createPravaSession } from '@/app/actions';

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_PUBLISHABLE_KEY || '';

interface PravaCardFormProps {
  userId: string;
  userEmail: string;
  amount?: string;
  currency?: string;
  description?: string;
  onSuccess?: (result: CollectPANResult) => void;
  onError?: (error: PravaError | Error) => void;
}

export default function PravaCardForm({
  userId,
  userEmail,
  amount = '99.99',
  currency = 'USD',
  description,
  onSuccess,
  onError,
}: PravaCardFormProps) {
  const sdkRef = useRef<PravaSDK | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [loading, setLoading] = useState(false);
  const [sdkReady, setSdkReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [validationState, setValidationState] = useState<CardValidationState | null>(null);
  const [cardResult, setCardResult] = useState<CollectPANResult | null>(null);
  const [sessionInfo, setSessionInfo] = useState<{ orderId: string; expiresAt: string } | null>(null);

  const startEnrollment = useCallback(async () => {
    setLoading(true);
    setError(null);
    setSdkReady(false);
    setValidationState(null);
    setCardResult(null);
    setSessionInfo(null);

    if (sdkRef.current) {
      sdkRef.current.destroy();
      sdkRef.current = null;
    }

    try {
      const session = await createPravaSession({
        userId,
        userEmail,
        amount,
        currency,
        description,
      });

      setSessionInfo({
        orderId: session.order_id,
        expiresAt: session.expires_at,
      });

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
          onChange: (state: CardValidationState) => {
            setValidationState(state);
          },
          onSuccess: (result: CollectPANResult) => {
            setCardResult(result);
            onSuccess?.(result);
          },
          onError: (err: PravaError) => {
            setError(err.message);
            onError?.(err);
          },
        });
      }
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMsg);
      onError?.(err instanceof Error ? err : new Error(errorMsg));
      setLoading(false);
    }
  }, [userId, userEmail, amount, currency, description, onSuccess, onError]);

  const hasStarted = useRef(false);

  useEffect(() => {
    if (!hasStarted.current) {
      hasStarted.current = true;
      startEnrollment();
    }
    return () => {
      sdkRef.current?.destroy();
      sdkRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleReset = () => {
    sdkRef.current?.destroy();
    sdkRef.current = null;
    setCardResult(null);
    startEnrollment();
  };

  // Success state
  if (cardResult) {
    return (
      <div className="rounded-2xl border border-green-200 bg-green-50 p-8 text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
          <svg className="h-8 w-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h3 className="text-xl font-semibold text-green-800 mb-2">Card Enrolled Successfully!</h3>
        <p className="text-lg text-green-700 mb-1">
          {cardResult.brand.toUpperCase()} •••• {cardResult.last4}
        </p>
        <p className="text-sm text-green-600 mb-1">
          Expires {cardResult.expMonth}/{cardResult.expYear}
        </p>
        <p className="text-xs text-gray-500 mt-3 font-mono">
          Enrollment ID: {cardResult.enrollmentId}
        </p>
        {sessionInfo && (
          <p className="text-xs text-gray-400 mt-1 font-mono">
            Order ID: {sessionInfo.orderId}
          </p>
        )}
        <button
          onClick={handleReset}
          className="mt-6 rounded-lg border border-gray-300 bg-white px-6 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
        >
          Enroll Another Card
        </button>
      </div>
    );
  }

  return (
    <div>
      {/* Error banner */}
      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <div className="flex items-start gap-2">
            <svg className="h-5 w-5 flex-shrink-0 text-red-500 mt-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
            </svg>
            <div>
              <p className="font-medium">Error</p>
              <p className="mt-0.5">{error}</p>
            </div>
          </div>
          <button
            onClick={startEnrollment}
            className="mt-3 text-sm font-medium text-red-600 hover:text-red-800 underline"
          >
            Try Again
          </button>
        </div>
      )}

      {/* Loading indicator */}
      {loading && !sdkReady && !error && (
        <div className="flex flex-col items-center justify-center py-12 text-gray-500">
          <div className="mb-3 h-8 w-8 animate-spin rounded-full border-2 border-gray-300 border-t-teal-600" />
          <p className="text-sm">Loading secure card form…</p>
        </div>
      )}

      {/* Validation state */}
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

      {/* Session info */}
      {sessionInfo && sdkReady && (
        <div className="mb-3 text-xs text-gray-400 font-mono">
          Order: {sessionInfo.orderId} · Expires: {new Date(sessionInfo.expiresAt).toLocaleTimeString()}
        </div>
      )}

      {/* SDK container — the iframe mounts here */}
      <div
        ref={containerRef}
        id="prava-card-form"
        className="min-h-[400px] rounded-xl overflow-hidden"
      />
    </div>
  );
}
