import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { Address } from '../types';
import { isSafeCheckoutUrl } from '../utils/payment';
import { Modal } from '../components/common/Modal';
import {
  TextureCard,
  TextAnimate,
  RevealSection,
  LuxuryButton,
  LuxuryInput,
} from '../components/cult';
import {
  Banknote,
  Shield,
  CheckCircle2,
  QrCode,
  Smartphone,
  ExternalLink,
  Loader2,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';

const MAX_POLL_DURATION_MS = 15 * 60 * 1000;

interface ActiveSessionState {
  paymentId: string;
  orderNumber: string;
  checkoutUrl: string;
}

interface PendingOrderSummary {
  itemCount: number;
  subtotal: string | number;
  tax_amount: string | number;
  shipping_amount: string | number;
  total_amount: string | number;
}

export const CheckoutPage: React.FC = () => {
  const { cart, fetchCart } = useCart();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'YOUPI_UPI' | 'COD'>('YOUPI_UPI');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [pendingOrderNumber, setPendingOrderNumber] = useState<string | null>(null);
  const [pendingOrderSummary, setPendingOrderSummary] = useState<PendingOrderSummary | null>(null);

  // YouPI UPI Modal & Polling State
  const [activeSession, setActiveSession] = useState<ActiveSessionState | null>(null);
  const [showYouPiModal, setShowYouPiModal] = useState(false);
  const [pollStatus, setPollStatus] = useState<string>('INITIATED');
  const [pollStatusMessage, setPollStatusMessage] = useState<string>('');
  const [checkingStatusNow, setCheckingStatusNow] = useState(false);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollStartRef = useRef<number>(0);

  const [showAddressForm, setShowAddressForm] = useState(false);
  const [newAddr, setNewAddr] = useState({
    full_name: user ? `${user.first_name} ${user.last_name}`.trim() : '',
    phone: user?.phone || '',
    street_line1: '',
    street_line2: '',
    city: 'Ahmedabad',
    state: 'Gujarat',
    postal_code: '',
  });

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate('/login?redirect=/checkout');
      return;
    }
    api.get('/auth/addresses/').then((res) => {
      const list: Address[] = Array.isArray(res.data) ? res.data : res.data?.results || [];
      setAddresses(list);
      if (list.length > 0) {
        const defaultAddr = list.find((a) => a.is_default) || list[0];
        setSelectedAddressId(defaultAddr.id);
      } else {
        setShowAddressForm(true);
      }
    });
  }, [authLoading, user]);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, []);

  const handleCreateAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/auth/addresses/', newAddr);
      setAddresses([...addresses, res.data]);
      setSelectedAddressId(res.data.id);
      setShowAddressForm(false);
    } catch {
      setErrorMsg('Failed to save address.');
    }
  };

  const stopPolling = () => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const checkPaymentStatusOnce = async (paymentId: string, orderNumber: string, manual = false) => {
    if (!manual && Date.now() - pollStartRef.current >= MAX_POLL_DURATION_MS) {
      stopPolling();
      setPollStatusMessage(
        'Payment polling paused after 15 minutes. Click "Check Status Now" to verify manually or switch to Cash on Delivery.'
      );
      return;
    }
    if (manual) setCheckingStatusNow(true);
    try {
      const res = await api.get(`/payments/youpipg/status/${paymentId}/`);
      const { status, settlement_state, reconciliation_status } = res.data;
      setPollStatus(status);

      if (status === 'SUCCESS' || reconciliation_status === 'RECONCILED' || settlement_state === 'RECONCILED') {
        stopPolling();
        setPollStatusMessage('Payment verified and reconciled by bank! Redirecting...');
        setTimeout(() => {
          if (fetchCart) fetchCart();
          navigate(`/order-confirmation/${orderNumber}`);
        }, 1500);
      } else if (status === 'OBSERVED_SUCCESS' || reconciliation_status === 'PENDING_BANK_RECONCILIATION') {
        setPollStatusMessage('UPI payment detected in network. Verifying bank settlement...');
      } else if (status === 'FAILED' || status === 'EXPIRED' || status === 'CANCELLED') {
        stopPolling();
        setPollStatusMessage(`Payment ${status.toLowerCase()}. You may retry or choose Cash on Delivery.`);
      } else if (manual) {
        setPollStatusMessage('Still awaiting UPI payment confirmation. Please complete payment in your UPI app.');
      }
    } catch (err) {
      console.warn('Status poll warning:', err);
    } finally {
      if (manual) setCheckingStatusNow(false);
    }
  };

  useEffect(() => {
    if (!showYouPiModal || !activeSession) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkPaymentStatusOnce(activeSession.paymentId, activeSession.orderNumber);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [showYouPiModal, activeSession]);

  const startPollingPaymentStatus = (paymentId: string, orderNumber: string) => {
    stopPolling();
    pollStartRef.current = Date.now();

    pollTimerRef.current = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      checkPaymentStatusOnce(paymentId, orderNumber);
    }, 2500);
  };

  const handleCancelSession = async () => {
    if (!activeSession) return;
    try {
      await api.post('/payments/youpipg/cancel/', {
        payment_id: activeSession.paymentId,
        reason: 'Customer closed payment dialog',
      });
    } catch (err) {
      console.warn('Could not notify cancellation:', err);
    }
    stopPolling();
    setShowYouPiModal(false);
    setActiveSession(null);
    setSubmitting(false);
  };

  const handlePlaceOrder = async () => {
    if (!pendingOrderNumber && !selectedAddressId) {
      setErrorMsg('Please select or specify a shipping destination.');
      return;
    }
    setErrorMsg('');
    setSubmitting(true);

    try {
      let orderNumber = pendingOrderNumber;

      if (!orderNumber) {
        if (cart) {
          setPendingOrderSummary({
            itemCount: cart.items.length,
            subtotal: cart.subtotal,
            tax_amount: cart.tax_amount,
            shipping_amount: cart.shipping_amount,
            total_amount: cart.total_amount,
          });
        }
        const checkoutRes = await api.post('/orders/checkout/', {
          shipping_address_id: selectedAddressId,
        });
        orderNumber = checkoutRes.data.order_number as string;
        setPendingOrderNumber(orderNumber);
      }

      if (paymentMethod === 'COD') {
        await api.post('/payments/cod/confirm/', { order_number: orderNumber });
        if (fetchCart) fetchCart();
        navigate(`/order-confirmation/${orderNumber}`);
      } else {
        const sessionRes = await api.post('/payments/youpipg/create-session/', {
          order_number: orderNumber,
        });
        const { payment_id, checkout_url } = sessionRes.data;

        setActiveSession({
          paymentId: payment_id,
          orderNumber,
          checkoutUrl: checkout_url,
        });
        setPollStatus('INITIATED');
        setPollStatusMessage('Awaiting payment via UPI App or QR scan...');
        setShowYouPiModal(true);

        startPollingPaymentStatus(payment_id, orderNumber);
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error || 'Order authorization failed. Please try again.');
      setSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <div className="bg-[#11100E] text-[#F8F4EE] min-h-[70vh] flex items-center justify-center">
        <div className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#B9AD9D]">
          <Loader2 className="w-4 h-4 animate-spin text-[#DCC7A1]" />
          <span>Verifying session...</span>
        </div>
      </div>
    );
  }

  const reviewSummary: PendingOrderSummary | null =
    pendingOrderSummary ||
    (cart && cart.items.length > 0
      ? {
          itemCount: cart.items.length,
          subtotal: cart.subtotal,
          tax_amount: cart.tax_amount,
          shipping_amount: cart.shipping_amount,
          total_amount: cart.total_amount,
        }
      : null);

  if (!pendingOrderNumber && (!cart || cart.items.length === 0)) {
    return (
      <div className="bg-[#11100E] text-[#F8F4EE] min-h-[70vh] flex items-center justify-center px-4">
        <TextureCard className="p-10 text-center space-y-4 max-w-md w-full">
          <h2 className="font-serif text-3xl text-[#F8F4EE]">Bag is Empty</h2>
          <LuxuryButton variant="secondary" size="sm" onClick={() => navigate('/shop')}>
            Return to Collection
          </LuxuryButton>
        </TextureCard>
      </div>
    );
  }

  const formatINR = (val: string | number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(
      Number(val)
    );

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-14 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <RevealSection className="border-b border-[#3B3027] pb-6 space-y-1.5">
          <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-medium block">
            Authorized Checkout
          </span>
          <TextAnimate as="h1" text="Delivery & Commercial Settlement" className="text-3xl sm:text-4xl" />
        </RevealSection>

        {errorMsg && (
          <div className="p-4 bg-[#6F4E37]/25 border border-[#6F4E37] text-[#F8F4EE] text-xs rounded-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[#DCC7A1] shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {pendingOrderNumber && (
          <div className="p-4 bg-[#1C1916] border border-[#DCC7A1]/60 text-[#F8F4EE] text-xs rounded-sm">
            Order <strong className="font-mono text-[#DCC7A1]">{pendingOrderNumber}</strong> is reserved and awaiting payment. You can retry UPI or switch to Cash on Delivery below.
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 items-start">
          <div className="lg:col-span-2 space-y-8">
            {/* Delivery Destinations */}
            <RevealSection>
              <TextureCard className="p-6 sm:p-8 space-y-5">
                <div className="flex items-center justify-between border-b border-[#3B3027] pb-3">
                  <h2 className="font-serif text-xl text-[#F8F4EE]">1. Delivery Destination</h2>
                  <button
                    type="button"
                    onClick={() => setShowAddressForm(!showAddressForm)}
                    className="text-xs text-[#DCC7A1] underline hover:text-[#E7D5B5]"
                  >
                    {showAddressForm ? 'Cancel New Address' : '+ New Delivery Address'}
                  </button>
                </div>

                {showAddressForm ? (
                  <form onSubmit={handleCreateAddress} className="space-y-4 pt-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <LuxuryInput
                        label="Full Name / Authorized Site Contact *"
                        type="text"
                        required
                        value={newAddr.full_name}
                        onChange={(e) => setNewAddr({ ...newAddr, full_name: e.target.value })}
                      />
                      <LuxuryInput
                        label="Direct Telephone Number *"
                        type="tel"
                        required
                        value={newAddr.phone}
                        onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })}
                      />
                    </div>

                    <LuxuryInput
                      label="Street Address & Building / Floor Details *"
                      type="text"
                      required
                      value={newAddr.street_line1}
                      onChange={(e) => setNewAddr({ ...newAddr, street_line1: e.target.value })}
                      placeholder="e.g. Penthouse 4B, Sky Towers"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <LuxuryInput
                        label="City *"
                        type="text"
                        required
                        value={newAddr.city}
                        onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })}
                      />
                      <LuxuryInput
                        label="State *"
                        type="text"
                        required
                        value={newAddr.state}
                        onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })}
                      />
                      <LuxuryInput
                        label="PIN Code *"
                        type="text"
                        required
                        value={newAddr.postal_code}
                        onChange={(e) => setNewAddr({ ...newAddr, postal_code: e.target.value })}
                      />
                    </div>

                    <LuxuryButton type="submit" variant="primary" size="sm">
                      Confirm &amp; Save Address
                    </LuxuryButton>
                  </form>
                ) : (
                  <fieldset className="space-y-3">
                    <legend className="sr-only">Select Delivery Destination</legend>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {addresses.map((addr) => (
                        <button
                          type="button"
                          key={addr.id}
                          onClick={() => setSelectedAddressId(addr.id)}
                          aria-pressed={selectedAddressId === addr.id}
                          className={`p-4 border rounded-sm cursor-pointer text-left w-full text-xs space-y-1 transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DCC7A1] ${
                            selectedAddressId === addr.id
                              ? 'border-[#DCC7A1] bg-[#11100E] text-[#F8F4EE]'
                              : 'border-[#3B3027] bg-[#1C1916] text-[#B9AD9D] hover:border-[#6F4E37]'
                          }`}
                        >
                          <div className="font-medium text-[#F8F4EE]">{addr.full_name}</div>
                          <div className="text-[#B9AD9D]">{addr.street_line1}</div>
                          <div className="text-[#B9AD9D]">
                            {addr.city}, {addr.state} - {addr.postal_code}
                          </div>
                          <div className="text-[#DCC7A1] pt-1">Phone: {addr.phone}</div>
                        </button>
                      ))}
                    </div>
                  </fieldset>
                )}
              </TextureCard>
            </RevealSection>

            {/* Payment Methods */}
            <RevealSection delay={0.08}>
              <TextureCard className="p-6 sm:p-8 space-y-5">
                <h2 className="font-serif text-xl text-[#F8F4EE] border-b border-[#3B3027] pb-3">
                  2. Select Settlement Method
                </h2>

                <fieldset className="space-y-4">
                  <legend className="sr-only">Select Settlement Method</legend>

                  {/* Option 1: YouPI Sovereign UPI */}
                  <label className="block cursor-pointer">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="YOUPI_UPI"
                      checked={paymentMethod === 'YOUPI_UPI'}
                      onChange={() => setPaymentMethod('YOUPI_UPI')}
                      className="peer sr-only"
                    />
                    <div
                      className={`p-5 border rounded-sm transition-all duration-300 flex items-start gap-4 peer-focus-visible:ring-2 peer-focus-visible:ring-[#DCC7A1] ${
                        paymentMethod === 'YOUPI_UPI'
                          ? 'border-[#DCC7A1] bg-[#11100E]'
                          : 'border-[#3B3027] bg-[#1C1916] hover:border-[#6F4E37]'
                      }`}
                    >
                      <div
                        className={`p-2.5 rounded-sm border mt-0.5 ${
                          paymentMethod === 'YOUPI_UPI'
                            ? 'bg-[#1C1916] border-[#DCC7A1] text-[#DCC7A1]'
                            : 'bg-[#11100E] border-[#3B3027] text-[#B9AD9D]'
                        }`}
                      >
                        <QrCode className="w-5 h-5" />
                      </div>
                      <div className="space-y-1.5 text-xs flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-medium text-[#F8F4EE] flex flex-wrap items-center gap-2">
                            <span>UPI Direct Settlement (Google Pay, PhonePe, Paytm, BHIM, QR)</span>
                            <span className="text-[10px] px-2 py-0.5 rounded-sm bg-[#3B3027] text-[#DCC7A1] uppercase font-mono">
                              Instant Confirmation
                            </span>
                          </div>
                          <span
                            className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                              paymentMethod === 'YOUPI_UPI' ? 'border-[#DCC7A1] bg-[#DCC7A1]' : 'border-[#6F4E37]'
                            }`}
                          >
                            {paymentMethod === 'YOUPI_UPI' && <span className="w-1.5 h-1.5 rounded-full bg-[#11100E]" />}
                          </span>
                        </div>
                        <p className="text-[#B9AD9D] font-light leading-relaxed">
                          Zero gateway surcharge. Scan the dynamic UPI QR code or pay directly from your preferred UPI app on mobile. Real-time reconciliation via YouPI payment engine.
                        </p>
                        <div className="flex items-center gap-3 pt-1 text-[11px] text-[#DCC7A1]">
                          <span className="flex items-center gap-1">
                            <Smartphone className="w-3.5 h-3.5" /> GPay / PhonePe / Paytm
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <QrCode className="w-3.5 h-3.5" /> Scan &amp; Pay
                          </span>
                        </div>
                      </div>
                    </div>
                  </label>

                  {/* Option 2: Cash on Delivery */}
                  <label className="block cursor-pointer">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="COD"
                      checked={paymentMethod === 'COD'}
                      onChange={() => setPaymentMethod('COD')}
                      className="peer sr-only"
                    />
                    <div
                      className={`p-5 border rounded-sm transition-all duration-300 flex items-start gap-4 peer-focus-visible:ring-2 peer-focus-visible:ring-[#DCC7A1] ${
                        paymentMethod === 'COD'
                          ? 'border-[#DCC7A1] bg-[#11100E]'
                          : 'border-[#3B3027] bg-[#1C1916] hover:border-[#6F4E37]'
                      }`}
                    >
                      <div
                        className={`p-2.5 rounded-sm border mt-0.5 ${
                          paymentMethod === 'COD'
                            ? 'bg-[#1C1916] border-[#DCC7A1] text-[#DCC7A1]'
                            : 'bg-[#11100E] border-[#3B3027] text-[#B9AD9D]'
                        }`}
                      >
                        <Banknote className="w-5 h-5" />
                      </div>
                      <div className="space-y-1.5 text-xs flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-medium text-[#F8F4EE] flex flex-wrap items-center gap-2">
                            <span>Cash on Delivery (COD) / Inspection Upon Delivery</span>
                            <span className="text-[10px] px-2 py-0.5 rounded-sm bg-[#3B3027] text-[#DCC7A1] uppercase font-mono">
                              Available
                            </span>
                          </div>
                          <span
                            className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                              paymentMethod === 'COD' ? 'border-[#DCC7A1] bg-[#DCC7A1]' : 'border-[#6F4E37]'
                            }`}
                          >
                            {paymentMethod === 'COD' && <span className="w-1.5 h-1.5 rounded-full bg-[#11100E]" />}
                          </span>
                        </div>
                        <p className="text-[#B9AD9D] font-light leading-relaxed">
                          Pay upon crate delivery and inspection at your destination site. Direct bank transfer / NEFT is also supported for corporate invoices.
                        </p>
                      </div>
                    </div>
                  </label>
                </fieldset>
              </TextureCard>
            </RevealSection>
          </div>

          {/* Right Summary */}
          <RevealSection delay={0.12}>
            <TextureCard className="p-6 sm:p-8 space-y-6">
              <h3 className="font-serif text-xl text-[#F8F4EE] border-b border-[#3B3027] pb-3">
                Final Review
              </h3>
              <div className="space-y-3.5 text-xs">
                <div className="flex justify-between text-[#B9AD9D]">
                  <span>Items ({reviewSummary?.itemCount ?? 0})</span>
                  <span className="font-medium text-[#F8F4EE]">{formatINR(reviewSummary?.subtotal ?? 0)}</span>
                </div>
                <div className="flex justify-between text-[#B9AD9D]">
                  <span>Applicable GST (18%)</span>
                  <span className="font-medium text-[#F8F4EE]">{formatINR(reviewSummary?.tax_amount ?? 0)}</span>
                </div>
                <div className="flex justify-between text-[#B9AD9D]">
                  <span>Timber Crating &amp; Freight</span>
                  <span className="font-medium text-[#F8F4EE]">
                    {Number(reviewSummary?.shipping_amount ?? 0) === 0
                      ? 'Complimentary'
                      : formatINR(reviewSummary?.shipping_amount ?? 0)}
                  </span>
                </div>

                <div className="pt-4 border-t border-[#3B3027] flex justify-between items-baseline">
                  <span className="text-base font-serif text-[#F8F4EE]">Total Amount</span>
                  <span className="text-2xl font-serif text-[#DCC7A1]">
                    {formatINR(reviewSummary?.total_amount ?? 0)}
                  </span>
                </div>
              </div>

              <LuxuryButton
                variant="primary"
                size="lg"
                onClick={handlePlaceOrder}
                disabled={submitting || (!pendingOrderNumber && !selectedAddressId)}
                className="w-full"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Authorizing Checkout...</span>
                  </>
                ) : paymentMethod === 'YOUPI_UPI' ? (
                  <>
                    <QrCode className="w-4 h-4" />
                    <span>
                      {pendingOrderNumber
                        ? `Retry UPI Payment (${formatINR(reviewSummary?.total_amount ?? 0)})`
                        : `Pay with UPI (${formatINR(reviewSummary?.total_amount ?? 0)})`}
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Confirm via Cash on Delivery</span>
                  </>
                )}
              </LuxuryButton>

              <div className="p-3.5 bg-[#11100E] border border-[#3B3027] rounded-sm text-[11px] text-[#B9AD9D] space-y-1.5 font-light">
                <div className="flex items-center gap-1.5 text-[#DCC7A1] font-medium uppercase tracking-wider">
                  <Shield className="w-3.5 h-3.5" />
                  <span>Protected Commercial Transaction</span>
                </div>
                <p>
                  Self-hosted sovereign payment processing. Reinforced timber crating with replacement guarantee within 48 hours.
                </p>
              </div>
            </TextureCard>
          </RevealSection>
        </div>
      </div>

      {/* YouPI Payment Modal Dialog */}
      <Modal
        isOpen={showYouPiModal && Boolean(activeSession)}
        onClose={handleCancelSession}
        title={activeSession ? `YouPI UPI Checkout — Order ${activeSession.orderNumber}` : 'YouPI UPI Checkout'}
      >
        {activeSession && (
          <div className="space-y-6">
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
              <div className="text-sm font-medium text-[#F8F4EE]">{pollStatusMessage}</div>
              <div className="text-xs text-[#B9AD9D]">
                Amount:{' '}
                <span className="text-[#DCC7A1] font-medium">
                  {formatINR(reviewSummary?.total_amount ?? 0)}
                </span>
              </div>
            </div>

            <div className="space-y-3">
              {isSafeCheckoutUrl(activeSession.checkoutUrl) ? (
                <a
                  href={activeSession.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-[0.2em] font-medium rounded-sm hover:bg-[#E7D5B5] transition-colors flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DCC7A1]"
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
                variant="secondary"
                size="sm"
                onClick={() => checkPaymentStatusOnce(activeSession.paymentId, activeSession.orderNumber, true)}
                disabled={checkingStatusNow}
                className="w-full"
              >
                {checkingStatusNow ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                <span>Check Status Now</span>
              </LuxuryButton>

              <LuxuryButton
                type="button"
                variant="subtle"
                size="sm"
                onClick={handleCancelSession}
                className="w-full"
              >
                Cancel Session
              </LuxuryButton>
            </div>

            <div className="p-3.5 bg-[#11100E] border border-[#3B3027] rounded-sm text-[11px] text-[#B9AD9D] flex items-center gap-2.5 font-light">
              <AlertCircle className="w-4 h-4 text-[#DCC7A1] shrink-0" />
              <span>
                Complete the payment in the gateway window or your UPI app. This dialog will update automatically upon bank settlement.
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
