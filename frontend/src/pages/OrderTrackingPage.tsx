import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import {
  Search, Package, Truck, CheckCircle2, Clock, AlertCircle,
  MapPin, ShieldCheck, ArrowRight, XCircle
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
        setErrorMsg(err.response?.data?.error || `Order "${orderNumber.trim()}" could not be found. Please check your reference.`);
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
      'Delivered'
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
        <div className="text-center space-y-3">
          <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">
            Real-Time Logistics
          </span>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#F8F4EE]">
            Track Your Architectural Order
          </h1>
          <p className="text-xs sm:text-sm text-[#B9AD9D] font-light max-w-lg mx-auto leading-relaxed">
            Enter your official JyotiMirrors order reference (e.g., <code className="text-[#DCC7A1]">JY-ORD-2026-XXXX</code>) to view fabrication and transit milestones.
          </p>
        </div>

        {/* Search Input Card */}
        <div className="bg-[#1C1916] border border-[#3B3027] p-6 sm:p-8 rounded-sm">
          <form onSubmit={handleTrack} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-grow">
              <Search className="w-4 h-4 text-[#B9AD9D] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
                placeholder="Enter Order Number (e.g. JY-ORD-2026-ABCD)"
                className="w-full pl-10 pr-4 py-3 bg-[#11100E] text-[#F8F4EE] border border-[#3B3027] rounded-sm text-xs font-mono uppercase tracking-wider focus:outline-none focus:border-[#DCC7A1]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-8 py-3 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-widest font-semibold rounded-sm hover:bg-[#E7D5B5] transition-colors disabled:opacity-50 shrink-0"
            >
              {loading ? 'Locating...' : 'Track Order'}
            </button>
          </form>

          {errorMsg && (
            <div className="mt-4 p-3 bg-red-950/40 border border-red-800 rounded text-xs text-red-300 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
              {errorMsg.includes('log in') && (
                <Link to="/login" className="text-[#DCC7A1] font-semibold hover:underline underline-offset-2 ml-4">
                  Sign In &rarr;
                </Link>
              )}
            </div>
          )}
        </div>

        {/* Order Details & Timeline Card */}
        {order && (
          <div className="bg-[#1C1916] border border-[#3B3027] p-6 sm:p-8 rounded-sm space-y-8 animate-fadeIn">
            {/* Meta Row */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#3B3027]">
              <div>
                <span className="text-[10px] uppercase tracking-widest text-[#B9AD9D] block">Order Reference</span>
                <span className="font-mono text-lg text-[#F8F4EE] font-medium">{order.order_number}</span>
                <span className="text-xs text-[#B9AD9D] block mt-0.5">
                  Placed on {new Date(order.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="text-right">
                  <span className="text-[10px] uppercase tracking-widest text-[#B9AD9D] block">Status</span>
                  <span className={`inline-block px-3 py-1 text-xs uppercase tracking-wider font-semibold rounded-sm mt-0.5 ${
                    order.status === 'Cancelled'
                      ? 'bg-red-950/60 text-red-300 border border-red-800'
                      : order.status === 'Delivered'
                      ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800'
                      : 'bg-[#DCC7A1]/20 text-[#DCC7A1] border border-[#DCC7A1]/40'
                  }`}>
                    {order.status}
                  </span>
                </div>
                <div className="text-right pl-3 border-l border-[#3B3027]">
                  <span className="text-[10px] uppercase tracking-widest text-[#B9AD9D] block">Total</span>
                  <span className="font-serif text-lg text-[#DCC7A1]">₹{order.total_amount}</span>
                </div>
              </div>
            </div>

            {/* Stepper Timeline */}
            <div className="space-y-4">
              <h3 className="text-xs uppercase tracking-widest text-[#DCC7A1] font-semibold">
                Fabrication & Transit Milestones
              </h3>

              {order.status === 'Cancelled' ? (
                <div className="p-4 bg-red-950/30 border border-red-800 rounded text-xs text-red-300 flex items-center gap-3">
                  <XCircle className="w-5 h-5 shrink-0" />
                  <div>
                    <span className="font-semibold block">Order Cancelled</span>
                    <span className="text-red-300/80">This order was cancelled and any reserved inventory has been restored.</span>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3 pt-2">
                  {steps.map((st, i) => {
                    const stStatus = getStepStatus(st.key, order.status);
                    return (
                      <div
                        key={st.key}
                        className={`p-3 rounded-sm border text-center space-y-1.5 transition-all ${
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
                        <p className="text-[11px] leading-tight font-medium">
                          {st.label}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Items & Shipping snapshot */}
            {order.items && order.items.length > 0 && (
              <div className="space-y-3 pt-4 border-t border-[#3B3027]">
                <h4 className="text-xs uppercase tracking-widest text-[#DCC7A1] font-semibold">Items in this Crate</h4>
                <div className="divide-y divide-[#3B3027] bg-[#11100E] p-4 rounded-sm border border-[#3B3027]">
                  {order.items.map((it, idx) => (
                    <div key={idx} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-[#F8F4EE] font-medium">{it.title_snapshot}</span>
                        <span className="text-[#B9AD9D] text-[11px] block">Quantity: {it.quantity}</span>
                      </div>
                      <span className="text-[#DCC7A1] font-mono">₹{it.total_price}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Support & White-Glove Dispatch Note */}
        <div className="bg-[#1C1916] border border-[#3B3027] p-8 rounded-sm grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          <div className="space-y-2">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">
              Fragile Crating & Freight
            </span>
            <h3 className="font-serif text-xl text-[#F8F4EE]">White-Glove Architectural Logistics</h3>
            <p className="text-xs text-[#B9AD9D] font-light leading-relaxed">
              Every JyotiMirrors shipment departs our Ahmedabad works inside custom reinforced timber crates with shock-dampening foam. For delivery coordination or site crane access, contact our logistics desk.
            </p>
          </div>
          <div className="space-y-2 text-xs text-[#B9AD9D] md:border-l md:border-[#3B3027] md:pl-8">
            <p className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#DCC7A1]" />
              <span>33/1,33/2 Sundarvan shoping centre Naroda kathvada road , Ahmedabad , India</span>
            </p>
            <p className="text-[#DCC7A1]">Email: jyotiengg123@gmail.com</p>
            <p className="text-[#DCC7A1]">Phone: +91 9173113939</p>
          </div>
        </div>

      </div>
    </div>
  );
};
