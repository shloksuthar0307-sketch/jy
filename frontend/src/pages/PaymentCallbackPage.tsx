import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { AlertCircle, CheckCircle2, Clock, Loader2, ShieldCheck, XCircle } from 'lucide-react';

interface PaymentStatusPayload {
  id: string;
  order_number: string;
  order_status: string;
  status: string;
  settlement_state: string;
  reconciliation_status: string;
  utr_number?: string;
  failure_reason?: string;
  amount: string | number;
}

export const PaymentCallbackPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading: authLoading } = useAuth();
  const { fetchCart } = useCart();

  const paymentId = searchParams.get('paymentId') || searchParams.get('payment_id') || '';
  const queryOrderNumber =
    searchParams.get('orderNumber') ||
    searchParams.get('order_number') ||
    searchParams.get('orderId') ||
    '';

  const [paymentData, setPaymentData] = useState<PaymentStatusPayload | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [polling, setPolling] = useState(true);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (authLoading || !user || !paymentId) {
      return;
    }

    let cancelled = false;

    const checkStatus = async () => {
      try {
        const res = await api.get<PaymentStatusPayload>(`/payments/youpipg/status/${paymentId}/`);
        if (cancelled) return;
        const data = res.data;
        setPaymentData(data);
        setErrorMsg('');

        const isSettled =
          data.status === 'SUCCESS' ||
          data.settlement_state === 'RECONCILED' ||
          data.reconciliation_status === 'RECONCILED';

        const isFailed =
          data.status === 'FAILED' ||
          data.status === 'EXPIRED' ||
          data.status === 'CANCELLED';

        if (isSettled) {
          setPolling(false);
          if (pollTimerRef.current) clearInterval(pollTimerRef.current);
          if (fetchCart) fetchCart();
          const targetOrder = data.order_number || queryOrderNumber;
          if (targetOrder) {
            redirectTimerRef.current = setTimeout(() => {
              navigate(`/order-confirmation/${targetOrder}`);
            }, 1500);
          }
        } else if (isFailed) {
          setPolling(false);
          if (pollTimerRef.current) clearInterval(pollTimerRef.current);
        }
      } catch (err: any) {
        if (cancelled) return;
        setErrorMsg(
          err.response?.data?.error || 'Unable to verify payment status with gateway.'
        );
      }
    };

    checkStatus();
    pollTimerRef.current = setInterval(checkStatus, 2500);

    return () => {
      cancelled = true;
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [authLoading, user, paymentId, queryOrderNumber]);

  const currentStatus = paymentData?.status || 'INITIATED';
  const isSettled =
    currentStatus === 'SUCCESS' ||
    paymentData?.settlement_state === 'RECONCILED' ||
    paymentData?.reconciliation_status === 'RECONCILED';
  const isObserved =
    !isSettled &&
    (currentStatus === 'OBSERVED_SUCCESS' ||
      paymentData?.reconciliation_status === 'PENDING_BANK_RECONCILIATION');
  const isFailed =
    currentStatus === 'FAILED' || currentStatus === 'EXPIRED' || currentStatus === 'CANCELLED';
  const resolvedOrderNumber = paymentData?.order_number || queryOrderNumber;

  if (authLoading) {
    return (
      <div className="bg-[#11100E] text-[#F8F4EE] min-h-[70vh] flex items-center justify-center">
        <div className="flex items-center gap-2 text-xs text-[#B9AD9D]">
          <Loader2 className="w-4 h-4 animate-spin text-[#DCC7A1]" />
          <span>Restoring authenticated session...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    const loginRedirect = encodeURIComponent(`${location.pathname}${location.search}`);
    return (
      <div className="bg-[#11100E] text-[#F8F4EE] min-h-[70vh] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-[#1C1916] border border-[#3B3027] p-8 rounded-sm text-center space-y-5">
          <ShieldCheck className="w-10 h-10 text-[#DCC7A1] mx-auto" />
          <h1 className="font-serif text-2xl text-[#F8F4EE]">Sign In to Verify Payment</h1>
          <p className="text-xs text-[#B9AD9D] leading-relaxed">
            Please sign in to your JyotiMirrors account to view live bank settlement status for your UPI payment.
          </p>
          <Link
            to={`/login?redirect=${loginRedirect}`}
            className="inline-block px-6 py-3 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold rounded-sm hover:bg-[#E7D5B5]"
          >
            Sign In to Continue
          </Link>
        </div>
      </div>
    );
  }

  if (!paymentId) {
    return (
      <div className="bg-[#11100E] text-[#F8F4EE] min-h-[70vh] flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-[#1C1916] border border-[#3B3027] p-8 rounded-sm text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-amber-400 mx-auto" />
          <h1 className="font-serif text-2xl text-[#F8F4EE]">Missing Payment Reference</h1>
          <p className="text-xs text-[#B9AD9D]">
            No payment ID was provided in the gateway callback URL.
          </p>
          <div className="pt-2 flex justify-center gap-4 text-xs">
            {queryOrderNumber ? (
              <Link
                to={`/order-confirmation/${queryOrderNumber}`}
                className="px-5 py-2.5 bg-[#DCC7A1] text-[#11100E] uppercase tracking-wider font-semibold rounded-sm"
              >
                View Order
              </Link>
            ) : (
              <Link
                to="/dashboard"
                className="px-5 py-2.5 bg-[#DCC7A1] text-[#11100E] uppercase tracking-wider font-semibold rounded-sm"
              >
                Go to Dashboard
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-[75vh] flex items-center justify-center py-16 px-4">
      <div className="max-w-lg w-full bg-[#1C1916] border border-[#3B3027] p-8 rounded-sm text-center space-y-6 shadow-2xl">
        <div className="w-16 h-16 rounded-full bg-[#11100E] border border-[#3B3027] flex items-center justify-center mx-auto">
          {isSettled ? (
            <CheckCircle2 className="w-9 h-9 text-emerald-400" />
          ) : isFailed ? (
            <XCircle className="w-9 h-9 text-red-400" />
          ) : isObserved ? (
            <Clock className="w-9 h-9 text-amber-400 animate-pulse" />
          ) : (
            <Loader2 className="w-9 h-9 text-[#DCC7A1] animate-spin" />
          )}
        </div>

        <div className="space-y-2">
          <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">
            YouPI Sovereign UPI Callback
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl text-[#F8F4EE]">
            {isSettled
              ? 'Bank Settlement Confirmed'
              : isObserved
              ? 'Payment Observed — Verifying Settlement'
              : isFailed
              ? `Payment ${currentStatus.toLowerCase()}`
              : 'Verifying UPI Payment...'}
          </h1>
          <p className="text-xs text-[#B9AD9D] leading-relaxed">
            {isSettled
              ? 'Your payment has been reconciled against our bank ledger. Redirecting to your order confirmation...'
              : isObserved
              ? 'Your UPI transfer was observed on the network. We are confirming final bank reconciliation.'
              : isFailed
              ? paymentData?.failure_reason ||
                'This UPI session did not complete. You can retry payment or select Cash on Delivery from your order page.'
              : 'Polling YouPI gateway for authoritative settlement status...'}
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 bg-red-950/40 border border-red-800 text-red-300 text-xs rounded-sm">
            {errorMsg}
          </div>
        )}

        <div className="p-4 bg-[#11100E] border border-[#3B3027] rounded-sm text-xs space-y-2 text-left">
          <div className="flex justify-between">
            <span className="text-[#B9AD9D]">Payment ID</span>
            <span className="font-mono text-[#F8F4EE]">{paymentId}</span>
          </div>
          {resolvedOrderNumber && (
            <div className="flex justify-between">
              <span className="text-[#B9AD9D]">Order Reference</span>
              <span className="font-mono text-[#DCC7A1]">{resolvedOrderNumber}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-[#B9AD9D]">Gateway Status</span>
            <span className="font-mono text-[#F8F4EE]">{currentStatus}</span>
          </div>
          {paymentData?.settlement_state && (
            <div className="flex justify-between">
              <span className="text-[#B9AD9D]">Settlement State</span>
              <span className="font-mono text-[#DCC7A1]">{paymentData.settlement_state}</span>
            </div>
          )}
          {paymentData?.utr_number && (
            <div className="flex justify-between">
              <span className="text-[#B9AD9D]">Bank UTR</span>
              <span className="font-mono text-emerald-400">{paymentData.utr_number}</span>
            </div>
          )}
        </div>

        {polling && !isSettled && !isFailed && (
          <p className="text-[11px] text-[#B9AD9D]">
            Checking automatically every few seconds. Please do not close this tab.
          </p>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {resolvedOrderNumber && (
            <Link
              to={`/order-confirmation/${resolvedOrderNumber}`}
              className="px-5 py-2.5 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold rounded-sm hover:bg-[#E7D5B5]"
            >
              {isFailed ? 'Retry Payment on Order' : 'View Order Confirmation'}
            </Link>
          )}
          <Link
            to="/dashboard"
            className="px-5 py-2.5 border border-[#3B3027] text-[#B9AD9D] hover:text-[#F8F4EE] text-xs uppercase tracking-widest font-semibold rounded-sm"
          >
            Customer Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
};
