import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { Address } from '../types';
import { isSafeCheckoutUrl } from '../utils/payment';
import {
  Banknote,
  Shield,
  CheckCircle2,
  QrCode,
  Smartphone,
  ExternalLink,
  Loader2,
  X,
  AlertCircle
} from 'lucide-react';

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
  const pollTimerRef = useRef<any>(null);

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
      const list: Address[] = Array.isArray(res.data) ? res.data : (res.data?.results || []);
      setAddresses(list);
      if (list.length > 0) {
        const defaultAddr = list.find((a) => a.is_default) || list[0];
        setSelectedAddressId(defaultAddr.id);
      } else {
        setShowAddressForm(true);
      }
    });
  }, [authLoading, user]);

  // Clean up polling timer on unmount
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

  const startPollingPaymentStatus = (paymentId: string, orderNumber: string) => {
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);

    pollTimerRef.current = setInterval(async () => {
      try {
        const res = await api.get(`/payments/youpipg/status/${paymentId}/`);
        const { status, settlement_state, reconciliation_status } = res.data;
        setPollStatus(status);

        if (status === 'SUCCESS' || reconciliation_status === 'RECONCILED' || settlement_state === 'RECONCILED') {
          clearInterval(pollTimerRef.current);
          setPollStatusMessage('Payment verified and reconciled by bank! Redirecting...');
          setTimeout(() => {
            if (fetchCart) fetchCart();
            navigate(`/order-confirmation/${orderNumber}`);
          }, 1500);
        } else if (status === 'OBSERVED_SUCCESS' || reconciliation_status === 'PENDING_BANK_RECONCILIATION') {
          setPollStatusMessage('UPI payment detected in network. Verifying bank settlement...');
        } else if (status === 'FAILED' || status === 'EXPIRED' || status === 'CANCELLED') {
          clearInterval(pollTimerRef.current);
          setPollStatusMessage(`Payment ${status.toLowerCase()}. You may retry or choose Cash on Delivery.`);
        }
      } catch (err) {
        console.warn('Status poll warning:', err);
      }
    }, 2500);
  };

  const handleCancelSession = async () => {
    if (!activeSession) return;
    try {
      await api.post('/payments/youpipg/cancel/', {
        payment_id: activeSession.paymentId,
        reason: 'Customer closed payment dialog'
      });
    } catch (err) {
      console.warn('Could not notify cancellation:', err);
    }
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);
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

      // 1. Authorize order in Pending state if not yet created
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

      // 2. Route based on selected payment method
      if (paymentMethod === 'COD') {
        await api.post('/payments/cod/confirm/', { order_number: orderNumber });
        if (fetchCart) fetchCart();
        navigate(`/order-confirmation/${orderNumber}`);
      } else {
        // YouPI Sovereign UPI
        const sessionRes = await api.post('/payments/youpipg/create-session/', {
          order_number: orderNumber,
        });
        const { payment_id, checkout_url } = sessionRes.data;

        setActiveSession({
          paymentId: payment_id,
          orderNumber,
          checkoutUrl: checkout_url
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
        <div className="flex items-center gap-2 text-xs text-[#B9AD9D]">
          <Loader2 className="w-4 h-4 animate-spin text-[#DCC7A1]" />
          <span>Verifying session...</span>
        </div>
      </div>
    );
  }

  const reviewSummary: PendingOrderSummary | null = pendingOrderSummary || (cart && cart.items.length > 0 ? {
    itemCount: cart.items.length,
    subtotal: cart.subtotal,
    tax_amount: cart.tax_amount,
    shipping_amount: cart.shipping_amount,
    total_amount: cart.total_amount,
  } : null);

  if (!pendingOrderNumber && (!cart || cart.items.length === 0)) {
    return (
      <div className="bg-[#11100E] text-[#F8F4EE] min-h-[70vh] flex items-center justify-center">
        <div className="text-center space-y-4">
          <h2 className="font-serif text-2xl text-[#F8F4EE]">Bag is Empty</h2>
          <button onClick={() => navigate('/shop')} className="text-xs uppercase text-[#DCC7A1] font-semibold underline">
            Return to Collection
          </button>
        </div>
      </div>
    );
  }

  const formatINR = (val: string | number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(val));

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-12 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div>
          <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">Authorized Checkout</span>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#F8F4EE] mt-1 font-normal">
            Delivery & Commercial Settlement
          </h1>
        </div>

        {errorMsg && (
          <div className="p-4 bg-red-950/40 border border-red-800 text-red-300 text-xs rounded-sm">
            {errorMsg}
          </div>
        )}

        {pendingOrderNumber && (
          <div className="p-4 bg-[#1C1916] border border-[#DCC7A1]/60 text-[#F8F4EE] text-xs rounded-sm flex items-center justify-between gap-4">
            <span>
              Order <strong className="font-mono text-[#DCC7A1]">{pendingOrderNumber}</strong> is reserved and awaiting payment. You can retry UPI or switch to Cash on Delivery below.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 items-start">
          <div className="lg:col-span-2 space-y-8">
            {/* Delivery Destinations */}
            <div className="bg-[#1C1916] border border-[#3B3027] p-6 rounded-sm space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-lg text-[#F8F4EE]">1. Delivery Destination</h2>
                <button
                  type="button"
                  onClick={() => setShowAddressForm(!showAddressForm)}
                  className="text-xs text-[#DCC7A1] underline hover:text-[#E7D5B5]"
                >
                  {showAddressForm ? 'Cancel New Address' : '+ New Delivery Address'}
                </button>
              </div>

              {showAddressForm ? (
                <form onSubmit={handleCreateAddress} className="space-y-4 pt-2 border-t border-[#3B3027]">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-[11px] uppercase tracking-wider font-semibold text-[#B9AD9D] block mb-1">
                        Full Name / Authorized Site Contact *
                      </label>
                      <input
                        type="text"
                        required
                        value={newAddr.full_name}
                        onChange={(e) => setNewAddr({ ...newAddr, full_name: e.target.value })}
                        className="w-full px-3 py-2 text-xs bg-[#11100E] border border-[#3B3027] text-[#F8F4EE] rounded-sm focus:border-[#DCC7A1] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] uppercase tracking-wider font-semibold text-[#B9AD9D] block mb-1">
                        Direct Telephone Number *
                      </label>
                      <input
                        type="tel"
                        required
                        value={newAddr.phone}
                        onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })}
                        className="w-full px-3 py-2 text-xs bg-[#11100E] border border-[#3B3027] text-[#F8F4EE] rounded-sm focus:border-[#DCC7A1] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] uppercase tracking-wider font-semibold text-[#B9AD9D] block mb-1">
                      Street Address & Building / Floor Details *
                    </label>
                    <input
                      type="text"
                      required
                      value={newAddr.street_line1}
                      onChange={(e) => setNewAddr({ ...newAddr, street_line1: e.target.value })}
                      placeholder="e.g. Penthouse 4B, Sky Towers"
                      className="w-full px-3 py-2 text-xs bg-[#11100E] border border-[#3B3027] text-[#F8F4EE] rounded-sm focus:border-[#DCC7A1] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="text-[11px] uppercase tracking-wider font-semibold text-[#B9AD9D] block mb-1">
                        City *
                      </label>
                      <input
                        type="text"
                        required
                        value={newAddr.city}
                        onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })}
                        className="w-full px-3 py-2 text-xs bg-[#11100E] border border-[#3B3027] text-[#F8F4EE] rounded-sm focus:border-[#DCC7A1] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] uppercase tracking-wider font-semibold text-[#B9AD9D] block mb-1">
                        State *
                      </label>
                      <input
                        type="text"
                        required
                        value={newAddr.state}
                        onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })}
                        className="w-full px-3 py-2 text-xs bg-[#11100E] border border-[#3B3027] text-[#F8F4EE] rounded-sm focus:border-[#DCC7A1] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] uppercase tracking-wider font-semibold text-[#B9AD9D] block mb-1">
                        PIN Code *
                      </label>
                      <input
                        type="text"
                        required
                        value={newAddr.postal_code}
                        onChange={(e) => setNewAddr({ ...newAddr, postal_code: e.target.value })}
                        className="w-full px-3 py-2 text-xs bg-[#11100E] border border-[#3B3027] text-[#F8F4EE] rounded-sm focus:border-[#DCC7A1] focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#DCC7A1] text-[#11100E] text-xs font-semibold uppercase tracking-wider rounded-sm hover:bg-[#E7D5B5]"
                  >
                    Confirm & Save Address
                  </button>
                </form>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {addresses.map((addr) => (
                    <div
                      key={addr.id}
                      onClick={() => setSelectedAddressId(addr.id)}
                      className={`p-4 border rounded-sm cursor-pointer text-xs space-y-1 transition-all ${
                        selectedAddressId === addr.id
                          ? 'border-[#DCC7A1] bg-[#11100E] text-[#F8F4EE]'
                          : 'border-[#3B3027] bg-[#1C1916] text-[#B9AD9D] hover:border-[#6F4E37]'
                      }`}
                    >
                      <div className="font-semibold text-[#F8F4EE]">{addr.full_name}</div>
                      <div className="text-[#B9AD9D]">{addr.street_line1}</div>
                      <div className="text-[#B9AD9D]">{addr.city}, {addr.state} - {addr.postal_code}</div>
                      <div className="text-[#DCC7A1] pt-1">Phone: {addr.phone}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Payment Methods */}
            <div className="bg-[#1C1916] border border-[#3B3027] p-6 rounded-sm space-y-4">
              <h2 className="font-serif text-lg text-[#F8F4EE]">2. Select Settlement Method</h2>

              {/* Option 1: YouPI Sovereign UPI */}
              <div
                onClick={() => setPaymentMethod('YOUPI_UPI')}
                className={`p-4 border rounded-sm cursor-pointer transition-all flex items-start gap-4 ${
                  paymentMethod === 'YOUPI_UPI'
                    ? 'border-[#DCC7A1] bg-[#11100E]'
                    : 'border-[#3B3027] bg-[#1C1916] hover:border-[#6F4E37]'
                }`}
              >
                <div className={`p-2.5 rounded border mt-0.5 ${
                  paymentMethod === 'YOUPI_UPI'
                    ? 'bg-[#1C1916] border-[#DCC7A1] text-[#DCC7A1]'
                    : 'bg-[#11100E] border-[#3B3027] text-[#B9AD9D]'
                }`}>
                  <QrCode className="w-5 h-5" />
                </div>
                <div className="space-y-1.5 text-xs flex-1">
                  <div className="flex items-center justify-between">
                    <div className="font-semibold text-[#F8F4EE] flex items-center gap-2">
                      <span>UPI Direct Settlement (Google Pay, PhonePe, Paytm, BHIM, QR)</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-[#3B3027] text-[#DCC7A1] uppercase font-mono">Instant Confirmation</span>
                    </div>
                    <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                      paymentMethod === 'YOUPI_UPI' ? 'border-[#DCC7A1] bg-[#DCC7A1]' : 'border-[#6F4E37]'
                    }`}>
                      {paymentMethod === 'YOUPI_UPI' && <span className="w-1.5 h-1.5 rounded-full bg-[#11100E]" />}
                    </span>
                  </div>
                  <p className="text-[#B9AD9D] leading-relaxed">
                    Zero gateway surcharge. Scan the dynamic UPI QR code or pay directly from your preferred UPI app on mobile. Real-time reconciliation via YouPI payment engine.
                  </p>
                  <div className="flex items-center gap-3 pt-1 text-[11px] text-[#DCC7A1]">
                    <span className="flex items-center gap-1"><Smartphone className="w-3.5 h-3.5" /> GPay / PhonePe / Paytm</span>
                    <span>•</span>
                    <span className="flex items-center gap-1"><QrCode className="w-3.5 h-3.5" /> Scan & Pay</span>
                  </div>
                </div>
              </div>

              {/* Option 2: Cash on Delivery */}
              <div
                onClick={() => setPaymentMethod('COD')}
                className={`p-4 border rounded-sm cursor-pointer transition-all flex items-start gap-4 ${
                  paymentMethod === 'COD'
                    ? 'border-[#DCC7A1] bg-[#11100E]'
                    : 'border-[#3B3027] bg-[#1C1916] hover:border-[#6F4E37]'
                }`}
              >
                <div className={`p-2.5 rounded border mt-0.5 ${
                  paymentMethod === 'COD'
                    ? 'bg-[#1C1916] border-[#DCC7A1] text-[#DCC7A1]'
                    : 'bg-[#11100E] border-[#3B3027] text-[#B9AD9D]'
                }`}>
                  <Banknote className="w-5 h-5" />
                </div>
                <div className="space-y-1 text-xs flex-1">
                  <div className="flex items-center justify-between">
                    <div className="font-semibold text-[#F8F4EE] flex items-center gap-2">
                      <span>Cash on Delivery (COD) / Inspection Upon Delivery</span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-[#3B3027] text-[#DCC7A1] uppercase font-mono">Available</span>
                    </div>
                    <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                      paymentMethod === 'COD' ? 'border-[#DCC7A1] bg-[#DCC7A1]' : 'border-[#6F4E37]'
                    }`}>
                      {paymentMethod === 'COD' && <span className="w-1.5 h-1.5 rounded-full bg-[#11100E]" />}
                    </span>
                  </div>
                  <p className="text-[#B9AD9D] leading-relaxed">
                    Pay upon crate delivery and inspection at your destination site. Direct bank transfer / NEFT is also supported for corporate invoices.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Summary */}
          <div className="bg-[#1C1916] border border-[#3B3027] p-6 rounded-sm space-y-6 shadow-2xl">
            <h3 className="font-serif text-lg text-[#F8F4EE] border-b border-[#3B3027] pb-3">Final Review</h3>
            <div className="space-y-3 text-xs">
              <div className="flex justify-between text-[#B9AD9D]">
                <span>Items ({reviewSummary?.itemCount ?? 0})</span>
                <span className="font-semibold text-[#F8F4EE]">{formatINR(reviewSummary?.subtotal ?? 0)}</span>
              </div>
              <div className="flex justify-between text-[#B9AD9D]">
                <span>Applicable GST (18%)</span>
                <span className="font-semibold text-[#F8F4EE]">{formatINR(reviewSummary?.tax_amount ?? 0)}</span>
              </div>
              <div className="flex justify-between text-[#B9AD9D]">
                <span>Timber Crating & Freight</span>
                <span className="font-semibold text-[#F8F4EE]">
                  {Number(reviewSummary?.shipping_amount ?? 0) === 0 ? 'Complimentary' : formatINR(reviewSummary?.shipping_amount ?? 0)}
                </span>
              </div>

              <div className="pt-3 border-t border-[#3B3027] flex justify-between items-baseline">
                <span className="text-sm font-serif text-[#F8F4EE]">Total Amount</span>
                <span className="text-xl font-serif text-[#DCC7A1] font-semibold">
                  {formatINR(reviewSummary?.total_amount ?? 0)}
                </span>
              </div>
            </div>

            <button
              onClick={handlePlaceOrder}
              disabled={submitting || (!pendingOrderNumber && !selectedAddressId)}
              className="w-full py-3.5 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold rounded-sm hover:bg-[#E7D5B5] transition-colors disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Authorizing Checkout...</span>
                </>
              ) : paymentMethod === 'YOUPI_UPI' ? (
                <>
                  <QrCode className="w-4 h-4" />
                  <span>{pendingOrderNumber ? `Retry UPI Payment (${formatINR(reviewSummary?.total_amount ?? 0)})` : `Pay with UPI (${formatINR(reviewSummary?.total_amount ?? 0)})`}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirm via Cash on Delivery</span>
                </>
              )}
            </button>

            <div className="p-3 bg-[#11100E] border border-[#3B3027] rounded-sm text-[11px] text-[#B9AD9D] space-y-2">
              <div className="flex items-center gap-1.5 text-[#DCC7A1] font-semibold uppercase tracking-wider">
                <Shield className="w-3.5 h-3.5" />
                <span>Protected Commercial Transaction</span>
              </div>
              <p>Self-hosted sovereign payment processing. Reinforced timber crating with replacement guarantee within 48 hours.</p>
            </div>
          </div>
        </div>
      </div>

      {/* YouPI Payment Modal Dialog */}
      {showYouPiModal && activeSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#1C1916] border border-[#3B3027] rounded-sm max-w-lg w-full p-6 space-y-6 shadow-2xl relative text-[#F8F4EE]">
            <div className="flex items-center justify-between border-b border-[#3B3027] pb-4">
              <div>
                <span className="text-[10px] uppercase tracking-widest text-[#DCC7A1] font-semibold block">YouPI UPI Checkout</span>
                <h3 className="font-serif text-xl text-[#F8F4EE]">Order {activeSession.orderNumber}</h3>
              </div>
              <button
                onClick={handleCancelSession}
                className="text-[#B9AD9D] hover:text-[#F8F4EE] p-1 rounded hover:bg-[#11100E] transition-colors"
                title="Close and Cancel"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-center space-y-3 py-2">
              <div className="inline-flex p-4 rounded-full bg-[#11100E] border border-[#3B3027] text-[#DCC7A1]">
                {pollStatus === 'SUCCESS' ? (
                  <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                ) : pollStatus === 'OBSERVED_SUCCESS' ? (
                  <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
                ) : (
                  <QrCode className="w-8 h-8" />
                )}
              </div>
              <div className="text-sm font-medium text-[#F8F4EE]">{pollStatusMessage}</div>
              <div className="text-xs text-[#B9AD9D]">
                Amount: <span className="text-[#DCC7A1] font-semibold">{formatINR(reviewSummary?.total_amount ?? 0)}</span>
              </div>
            </div>

            <div className="space-y-3">
              {isSafeCheckoutUrl(activeSession.checkoutUrl) ? (
                <a
                  href={activeSession.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold rounded-sm hover:bg-[#E7D5B5] transition-colors flex items-center justify-center gap-2 shadow-lg"
                >
                  <span>Open UPI Gateway Window</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              ) : (
                <div className="p-3 bg-red-950/40 border border-red-800 text-red-200 text-xs rounded-sm">
                  Untrusted or invalid checkout URL detected. Please contact support.
                </div>
              )}

              <button
                type="button"
                onClick={handleCancelSession}
                className="w-full py-2.5 bg-transparent border border-[#3B3027] text-[#B9AD9D] hover:text-[#F8F4EE] hover:border-[#6F4E37] text-xs uppercase tracking-wider font-semibold rounded-sm transition-colors"
              >
                Cancel Session
              </button>
            </div>

            <div className="p-3 bg-[#11100E] border border-[#3B3027] rounded-sm text-[11px] text-[#B9AD9D] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#DCC7A1] shrink-0" />
              <span>Complete the payment in the gateway window or your UPI app. This dialog will update automatically upon bank settlement.</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
