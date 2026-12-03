import React, { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../services/api';
import { Order } from '../types';
import { isSafeCheckoutUrl } from '../utils/payment';
import { TextureCard, RevealSection, LuxuryButton, LuxuryLinkButton } from '../components/cult';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  Printer,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';

interface ActiveUpiSession {
  paymentId: string;
  checkoutUrl: string;
}

export const OrderConfirmationPage: React.FC = () => {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<'UPI' | 'COD' | null>(null);
  const [actionError, setActionError] = useState('');

  const [activeSession, setActiveSession] = useState<ActiveUpiSession | null>(null);
  const [pollStatus, setPollStatus] = useState('INITIATED');
  const [pollMessage, setPollMessage] = useState('');
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchOrder = async () => {
    if (!orderNumber) return;
    try {
      const res = await api.get(`/orders/${orderNumber}/`);
      setOrder(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrder();
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [orderNumber]);

  const startPollingStatus = (paymentId: string) => {
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    pollTimerRef.current = setInterval(async () => {
      try {
        const res = await api.get(`/payments/youpipg/status/${paymentId}/`);
        const { status, settlement_state, reconciliation_status } = res.data;
        setPollStatus(status);
        if (
          status === 'SUCCESS' ||
          settlement_state === 'RECONCILED' ||
          reconciliation_status === 'RECONCILED'
        ) {
          if (pollTimerRef.current) clearInterval(pollTimerRef.current);
          setPollMessage('Payment verified and reconciled! Updating order...');
          await fetchOrder();
          setTimeout(() => {
            setActiveSession(null);
            setActionLoading(null);
          }, 1200);
        } else if (
          status === 'OBSERVED_SUCCESS' ||
          reconciliation_status === 'PENDING_BANK_RECONCILIATION'
        ) {
          setPollMessage('UPI payment observed. Verifying bank settlement...');
        } else if (status === 'FAILED' || status === 'EXPIRED' || status === 'CANCELLED') {
          if (pollTimerRef.current) clearInterval(pollTimerRef.current);
          setPollMessage(`Payment ${status.toLowerCase()}. You can retry UPI or choose COD.`);
        }
      } catch (err) {
        console.warn('Order payment status poll warning:', err);
      }
    }, 2500);
  };

  const handlePayWithUPI = async () => {
    if (!order) return;
    setActionError('');
    setActionLoading('UPI');
    try {
      const res = await api.post('/payments/youpipg/create-session/', {
        order_number: order.order_number,
      });
      const { payment_id, checkout_url } = res.data;
      setActiveSession({ paymentId: payment_id, checkoutUrl: checkout_url });
      setPollStatus('INITIATED');
      setPollMessage('Awaiting payment via UPI App or QR scan...');
      startPollingStatus(payment_id);
    } catch (err: any) {
      setActionError(
        err.response?.data?.error || 'Could not initiate UPI payment session. Please try again.'
      );
      setActionLoading(null);
    }
  };

  const handleConfirmCOD = async () => {
    if (!order) return;
    setActionError('');
    setActionLoading('COD');
    try {
      await api.post('/payments/cod/confirm/', { order_number: order.order_number });
      await fetchOrder();
    } catch (err: any) {
      setActionError(err.response?.data?.error || 'Could not confirm Cash on Delivery.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCancelUpiModal = async () => {
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    if (activeSession) {
      try {
        await api.post('/payments/youpipg/cancel/', {
          payment_id: activeSession.paymentId,
          reason: 'Customer closed payment dialog',
        });
      } catch {
        // Ignore non-fatal cancel errors
      }
    }
    setActiveSession(null);
    setActionLoading(null);
  };

  if (loading) {
    return (
      <div className="bg-[#11100E] min-h-[70vh] flex items-center justify-center text-xs uppercase tracking-[0.2em] text-[#B9AD9D]">
        Loading order confirmation...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="bg-[#11100E] text-[#F8F4EE] min-h-[70vh] flex items-center justify-center px-4">
        <TextureCard className="p-10 text-center space-y-4 max-w-md w-full">
          <h2 className="font-serif text-3xl text-[#F8F4EE]">Order Not Found</h2>
          <LuxuryLinkButton to="/shop" variant="secondary" size="sm">
            Return to Collection
          </LuxuryLinkButton>
        </TextureCard>
      </div>
    );
  }

  const formatINR = (val: string | number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(Number(val));

  const isPaid = order.payment_status === 'Paid';
  const isCodPending = order.payment_status === 'COD Pending';
  const isPendingPayment = order.status === 'Pending' && order.payment_status === 'Pending';

  const statusBadge = isPaid
    ? 'Payment Confirmed'
    : isCodPending
    ? 'Cash on Delivery Confirmed'
    : isPendingPayment
    ? 'Payment Pending'
    : `Order ${order.status}`;

  const headingText = isPaid
    ? 'Reflections in Preparation'
    : isCodPending
    ? 'Order Confirmed — Pay on Delivery'
    : isPendingPayment
    ? 'Complete Your Order Payment'
    : `Order ${order.status}`;

  const subtitleText = isPaid
    ? 'Your payment is reconciled and your order is logged with our Ahmedabad manufacturing team. Quality inspection and crate dispatch will follow.'
    : isCodPending
    ? 'Your Cash on Delivery order is confirmed with our Ahmedabad manufacturing team. Payment will be collected upon site delivery and inspection.'
    : isPendingPayment
    ? 'Your order is reserved and awaiting settlement. Choose UPI Direct Settlement or Cash on Delivery below to authorize fabrication.'
    : `Current payment status: ${order.payment_status}.`;

  const totalLabel = isPaid
    ? 'Total Amount Settled'
    : isCodPending
    ? 'Total Payable on Delivery'
    : isPendingPayment
    ? 'Total Amount Due'
    : 'Order Total';

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-16">
      <div className="max-w-4xl mx-auto px-4 space-y-10">
        <RevealSection>
          <TextureCard innerFrame className="p-8 sm:p-12 text-center space-y-6">
            <div className="w-16 h-16 bg-[#11100E] text-[#DCC7A1] border border-[#3B3027] rounded-full flex items-center justify-center mx-auto">
              {isPendingPayment ? (
                <Clock className="w-8 h-8 text-[#DCC7A1]" />
              ) : (
                <CheckCircle2 className="w-8 h-8 text-[#DCC7A1]" />
              )}
            </div>
            <div className="space-y-2">
              <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-medium block">
                {statusBadge}
              </span>
              <h1 className="font-serif text-3xl sm:text-4xl text-[#F8F4EE]">{headingText}</h1>
              <p className="text-sm text-[#B9AD9D] font-light max-w-lg mx-auto leading-relaxed">
                {subtitleText}
              </p>
            </div>

            <div className="inline-block bg-[#11100E] border border-[#3B3027] px-6 py-3 rounded-sm text-sm font-mono font-medium text-[#DCC7A1]">
              Order Reference: {order.order_number}
            </div>

            <div className="text-xs text-[#B9AD9D] flex items-center justify-center gap-4 flex-wrap">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#DCC7A1]" />
                Status: <strong className="text-[#F8F4EE]">{order.status}</strong>
              </span>
              <span className="text-[#6F4E37]">•</span>
              <span>
                Payment: <strong className="text-[#DCC7A1]">{order.payment_status}</strong>
              </span>
            </div>

            {actionError && (
              <div className="p-3.5 bg-[#6F4E37]/25 border border-[#6F4E37] text-[#F8F4EE] text-xs rounded-sm max-w-lg mx-auto">
                {actionError}
              </div>
            )}

            {isPendingPayment && (
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                <LuxuryButton
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={handlePayWithUPI}
                  disabled={actionLoading !== null}
                  className="w-full sm:w-auto"
                >
                  {actionLoading === 'UPI' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <QrCode className="w-4 h-4" />
                  )}
                  <span>Pay with UPI ({formatINR(order.total_amount)})</span>
                </LuxuryButton>

                <LuxuryButton
                  type="button"
                  variant="walnut"
                  size="md"
                  onClick={handleConfirmCOD}
                  disabled={actionLoading !== null}
                  className="w-full sm:w-auto"
                >
                  {actionLoading === 'COD' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Banknote className="w-4 h-4 text-[#DCC7A1]" />
                  )}
                  <span>Confirm Cash on Delivery</span>
                </LuxuryButton>
              </div>
            )}
          </TextureCard>
        </RevealSection>

        {/* Receipt Table */}
        <RevealSection delay={0.08}>
          <TextureCard className="p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-[#3B3027] pb-4">
              <h2 className="font-serif text-xl text-[#F8F4EE]">Order Specifications</h2>
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.18em] text-[#DCC7A1] hover:text-[#E7D5B5] transition-colors"
              >
                <Printer className="w-4 h-4" />
                <span>Print Tax Invoice</span>
              </button>
            </div>

            <div className="divide-y divide-[#3B3027]">
              {order.items?.map((item) => (
                <div key={item.id} className="py-4 flex justify-between text-xs">
                  <div>
                    <p className="font-medium text-[#F8F4EE]">{item.title_snapshot}</p>
                    <p className="text-[#B9AD9D] font-mono text-[11px] mt-0.5">
                      SKU: {item.sku_snapshot} • Qty: {item.quantity}
                    </p>
                  </div>
                  <div className="font-medium text-[#DCC7A1]">{formatINR(item.total_price)}</div>
                </div>
              ))}
            </div>

            <div className="border-t border-[#3B3027] pt-4 space-y-2.5 text-xs">
              <div className="flex justify-between text-[#B9AD9D]">
                <span>Subtotal</span>
                <span className="font-medium text-[#F8F4EE]">{formatINR(order.subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#B9AD9D]">
                <span>GST (18%)</span>
                <span className="font-medium text-[#F8F4EE]">{formatINR(order.tax_amount)}</span>
              </div>
              <div className="flex justify-between text-[#B9AD9D]">
                <span>Shipping</span>
                <span className="font-medium text-[#F8F4EE]">
                  {Number(order.shipping_amount) === 0
                    ? 'Complimentary'
                    : formatINR(order.shipping_amount)}
                </span>
              </div>
              <div className="border-t border-[#3B3027] pt-3 flex justify-between items-baseline">
                <span className="font-serif text-base text-[#F8F4EE]">{totalLabel}</span>
                <span className="font-serif text-xl text-[#DCC7A1]">{formatINR(order.total_amount)}</span>
              </div>
            </div>
          </TextureCard>
        </RevealSection>

        <div className="flex justify-between items-center text-xs">
          <Link to="/dashboard" className="text-[#DCC7A1] font-medium hover:text-[#E7D5B5] hover:underline">
            &larr; View in Customer Dashboard
          </Link>
          <Link to="/shop" className="text-[#B9AD9D] hover:text-[#F8F4EE] font-medium">
            Continue to Collection &rarr;
          </Link>
        </div>
      </div>

      {/* YouPI UPI Payment Modal */}
      {activeSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#11100E]/85 backdrop-blur-sm p-4">
          <TextureCard className="max-w-lg w-full p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-[#3B3027] pb-4">
              <div>
                <span className="text-[10px] uppercase tracking-[0.22em] text-[#DCC7A1] font-medium block">
                  YouPI UPI Checkout
                </span>
                <h3 className="font-serif text-xl text-[#F8F4EE]">Order {order.order_number}</h3>
              </div>
              <button
                onClick={handleCancelUpiModal}
                className="text-[#B9AD9D] hover:text-[#F8F4EE] p-1.5 rounded-sm hover:bg-[#11100E]"
                title="Close and Cancel"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-center space-y-3 py-2">
              <div className="inline-flex p-4 rounded-full bg-[#11100E] border border-[#3B3027] text-[#DCC7A1]">
                {pollStatus === 'SUCCESS' ? (
                  <CheckCircle2 className="w-8 h-8 text-[#DCC7A1]" />
                ) : pollStatus === 'OBSERVED_SUCCESS' ? (
                  <Loader2 className="w-8 h-8 animate-spin text-[#E7D5B5]" />
                ) : (
                  <QrCode className="w-8 h-8 text-[#DCC7A1]" />
                )}
              </div>
              <div className="text-sm font-medium text-[#F8F4EE]">{pollMessage}</div>
              <div className="text-xs text-[#B9AD9D]">
                Amount:{' '}
                <span className="text-[#DCC7A1] font-medium">{formatINR(order.total_amount)}</span>
              </div>
            </div>

            <div className="space-y-3">
              {isSafeCheckoutUrl(activeSession.checkoutUrl) ? (
                <a
                  href={activeSession.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-[0.2em] font-medium rounded-sm hover:bg-[#E7D5B5] flex items-center justify-center gap-2 transition-colors"
                >
                  <span>Open UPI Gateway Window</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              ) : (
                <div className="p-3 bg-[#6F4E37]/25 border border-[#6F4E37] text-[#F8F4EE] text-xs rounded-sm">
                  Untrusted or invalid checkout URL detected. Please contact support.
                </div>
              )}

              <LuxuryButton
                type="button"
                variant="subtle"
                size="sm"
                onClick={handleCancelUpiModal}
                className="w-full"
              >
                Cancel Session
              </LuxuryButton>
            </div>

            <div className="p-3.5 bg-[#11100E] border border-[#3B3027] rounded-sm text-[11px] text-[#B9AD9D] flex items-center gap-2 font-light">
              <AlertCircle className="w-4 h-4 text-[#DCC7A1] shrink-0" />
              <span>
                Complete payment in the gateway window. This dialog updates automatically upon bank settlement.
              </span>
            </div>
          </TextureCard>
        </div>
      )}
    </div>
  );
};
