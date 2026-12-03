import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import {
  TextureCard,
  TextAnimate,
  RevealSection,
  LuxuryButton,
  luxuryInputClassName,
} from '../components/cult';
import {
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  MapPin,
  XCircle,
} from 'lucide-react';

interface OrderData {
  order_number: string;
  status: string;
  payment_status: string;
  total_amount: string;
  created_at: string;
  items?: Array<{
    title_snapshot: string;
    quantity: number;
    total_price: string;
  }>;
  shipping_address_snapshot?: {
    full_name?: string;
    city?: string;
    state?: string;
    postal_code?: string;
  };
}

export const OrderTrackingPage: React.FC = () => {
  const [orderNumber, setOrderNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [order, setOrder] = useState<OrderData | null>(null);

  const steps = [
    { key: 'Pending', label: 'Order Received' },
    { key: 'Confirmed', label: 'Payment Confirmed' },
    { key: 'Processing', label: 'Fabrication in Workshop' },
    { key: 'Ready for Dispatch', label: 'Inspected & Crated' },
    { key: 'Shipped', label: 'In Transit' },
    { key: 'Out for Delivery', label: 'Out for Delivery' },
    { key: 'Delivered', label: 'Delivered' },
  ];

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderNumber.trim()) return;

    setLoading(true);
    setErrorMsg('');
    setOrder(null);

    try {
      const res = await api.get(`/orders/${orderNumber.trim()}/`);
      setOrder(res.data);
    } catch (err: any) {
      if (err.response?.status === 401) {
        setErrorMsg('Please log in to your JyotiMirrors client account to view full order tracking.');
      } else {
        setErrorMsg(
          err.response?.data?.error ||
            `Order "${orderNumber.trim()}" could not be found. Please check your reference.`
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const getStepStatus = (stepKey: string, currentStatus: string) => {
    const statusOrder = [
      'Pending',
      'Confirmed',
      'Processing',
      'Ready for Dispatch',
      'Shipped',
      'Out for Delivery',
      'Delivered',
    ];
    const currentIndex = statusOrder.indexOf(currentStatus);
    const stepIndex = statusOrder.indexOf(stepKey);

    if (currentStatus === 'Cancelled') return 'cancelled';
    if (currentIndex >= stepIndex) return 'completed';
    return 'pending';
  };

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Header */}
        <RevealSection className="text-center space-y-3">
          <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-medium block">
            Real-Time Logistics
          </span>
          <TextAnimate
            as="h1"
            text="Track Your Architectural Order"
            highlightWords={['Architectural']}
            className="text-3xl sm:text-5xl"
          />
          <p className="text-xs sm:text-sm text-[#B9AD9D] font-light max-w-lg mx-auto leading-relaxed">
            Enter your official JyotiMirrors order reference (e.g.,{' '}
            <code className="text-[#DCC7A1]">JY-ORD-2026-XXXX</code>) to view fabrication and transit milestones.
          </p>
        </RevealSection>

        {/* Search Input Card */}
        <RevealSection delay={0.06}>
          <TextureCard className="p-6 sm:p-8">
            <form onSubmit={handleTrack} className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-grow">
                <Search className="w-4 h-4 text-[#B9AD9D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
                  placeholder="Enter Order Number (e.g. JY-ORD-2026-ABCD)"
                  className={`${luxuryInputClassName} pl-10 py-3 font-mono uppercase tracking-wider`}
                />
              </div>
              <LuxuryButton type="submit" variant="primary" size="md" disabled={loading} className="shrink-0">
                {loading ? 'Locating...' : 'Track Order'}
              </LuxuryButton>
            </form>

            {errorMsg && (
              <div className="mt-4 p-3.5 bg-[#6F4E37]/25 border border-[#6F4E37] rounded-sm text-xs text-[#F8F4EE] flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-[#DCC7A1] shrink-0" />
                  <span>{errorMsg}</span>
                </div>
                {errorMsg.includes('log in') && (
                  <Link to="/login" className="text-[#DCC7A1] font-medium hover:underline whitespace-nowrap">
                    Sign In &rarr;
                  </Link>
                )}
              </div>
            )}
          </TextureCard>
        </RevealSection>

        {/* Order Details & Timeline Card */}
        {order && (
          <RevealSection>
            <TextureCard className="p-6 sm:p-8 space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#3B3027]">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.2em] text-[#B9AD9D] block">
                    Order Reference
                  </span>
                  <span className="font-mono text-lg text-[#F8F4EE] font-medium">{order.order_number}</span>
                  <span className="text-xs text-[#B9AD9D] block mt-0.5 font-light">
                    Placed on{' '}
                    {new Date(order.created_at).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <span className="text-[10px] uppercase tracking-[0.2em] text-[#B9AD9D] block">
                      Status
                    </span>
                    <span
                      className={`inline-block px-3 py-1 text-[11px] uppercase tracking-wider font-medium rounded-sm mt-1 border ${
                        order.status === 'Cancelled'
                          ? 'bg-[#6F4E37]/25 text-[#E7D5B5] border-[#6F4E37]'
                          : order.status === 'Delivered'
                          ? 'bg-[#DCC7A1]/20 text-[#DCC7A1] border-[#DCC7A1]'
                          : 'bg-[#11100E] text-[#DCC7A1] border-[#3B3027]'
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>
                  <div className="text-right pl-4 border-l border-[#3B3027]">
                    <span className="text-[10px] uppercase tracking-[0.2em] text-[#B9AD9D] block">
                      Total
                    </span>
                    <span className="font-serif text-xl text-[#DCC7A1]">₹{order.total_amount}</span>
                  </div>
                </div>
              </div>

              {/* Stepper Timeline */}
              <div className="space-y-4">
                <h3 className="text-[11px] uppercase tracking-[0.2em] text-[#DCC7A1] font-medium">
                  Fabrication &amp; Transit Milestones
                </h3>

                {order.status === 'Cancelled' ? (
                  <div className="p-4 bg-[#6F4E37]/25 border border-[#6F4E37] rounded-sm text-xs text-[#F8F4EE] flex items-center gap-3">
                    <XCircle className="w-5 h-5 text-[#DCC7A1] shrink-0" />
                    <div>
                      <span className="font-medium block">Order Cancelled</span>
                      <span className="text-[#B9AD9D]">
                        This order was cancelled and any reserved inventory has been restored.
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3 pt-2">
                    {steps.map((st, i) => {
                      const stStatus = getStepStatus(st.key, order.status);
                      return (
                        <div
                          key={st.key}
                          className={`p-3.5 rounded-sm border text-center space-y-1.5 transition-all ${
                            stStatus === 'completed'
                              ? 'bg-[#11100E] border-[#DCC7A1] text-[#F8F4EE]'
                              : 'bg-[#11100E]/40 border-[#3B3027] text-[#B9AD9D]/60'
                          }`}
                        >
                          <div className="flex justify-center">
                            {stStatus === 'completed' ? (
                              <CheckCircle2 className="w-4 h-4 text-[#DCC7A1]" />
                            ) : (
                              <Clock className="w-4 h-4 text-[#B9AD9D]/40" />
                            )}
                          </div>
                          <span className="text-[9px] uppercase tracking-widest text-[#DCC7A1] block font-mono">
                            0{i + 1}
                          </span>
                          <p className="text-[11px] leading-tight font-medium">{st.label}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Items */}
              {order.items && order.items.length > 0 && (
                <div className="space-y-3 pt-4 border-t border-[#3B3027]">
                  <h4 className="text-[11px] uppercase tracking-[0.2em] text-[#DCC7A1] font-medium">
                    Items in this Crate
                  </h4>
                  <div className="divide-y divide-[#3B3027] bg-[#11100E] p-4 rounded-sm border border-[#3B3027]">
                    {order.items.map((it, idx) => (
                      <div key={idx} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <span className="text-[#F8F4EE] font-medium">{it.title_snapshot}</span>
                          <span className="text-[#B9AD9D] text-[11px] block">
                            Quantity: {it.quantity}
                          </span>
                        </div>
                        <span className="text-[#DCC7A1] font-mono">₹{it.total_price}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </TextureCard>
          </RevealSection>
        )}

        {/* White-Glove Dispatch Note */}
        <RevealSection delay={0.1}>
          <TextureCard className="p-8 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="space-y-2">
              <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-medium">
                Fragile Crating &amp; Freight
              </span>
              <h3 className="font-serif text-2xl text-[#F8F4EE]">White-Glove Architectural Logistics</h3>
              <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
                Every JyotiMirrors shipment departs our Ahmedabad works inside custom reinforced timber crates with shock-dampening foam.
              </p>
            </div>
            <div className="space-y-2.5 text-xs text-[#B9AD9D] md:border-l md:border-[#3B3027] md:pl-8">
              <p className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#DCC7A1] shrink-0 mt-0.5" />
                <span>33/1,33/2 Sundarvan shoping centre Naroda kathvada road , Ahmedabad , India</span>
              </p>
              <p className="text-[#DCC7A1]">Email: jyotiengg123@gmail.com</p>
              <p className="text-[#DCC7A1]">Phone: +91 9173113939</p>
            </div>
          </TextureCard>
        </RevealSection>
      </div>
    </div>
  );
};
