import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Order, QuoteRequest } from '../types';
import {
  TextureCard,
  TextAnimate,
  RevealSection,
  LuxuryButton,
  LuxuryLinkButton,
  LuxuryTabs,
  LuxuryInput,
  LuxuryTextarea,
  luxuryInputClassName,
} from '../components/cult';
import { Shield, Package, FileText, CreditCard, ArrowUpRight } from 'lucide-react';

export const AdminDashboardPage: React.FC = () => {
  const { isAdmin, isViewer } = useAuth();

  const [analytics, setAnalytics] = useState<any>(null);
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [adminQuotes, setAdminQuotes] = useState<QuoteRequest[]>([]);
  const [activeTab, setActiveTab] = useState<'quotes' | 'orders'>('quotes');
  const [, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [prepQuote, setPrepQuote] = useState<QuoteRequest | null>(null);
  const [quoteLineItems, setQuoteLineItems] = useState([
    { description: 'Architectural fabrication & finish', quantity: 1, unit_price: 35000 },
  ]);
  const [adminNotes, setAdminNotes] = useState('Includes white-glove site delivery.');
  const [shippingEst, setShippingEst] = useState(1500);

  useEffect(() => {
    const loadAdminData = async () => {
      setLoadError(null);
      try {
        const [anRes, ordRes, qtRes] = await Promise.allSettled([
          api.get('/auth/admin/analytics/'),
          api.get('/admin/orders/'),
          api.get('/quotes/admin/quotes/'),
        ]);

        const failedPanels: string[] = [];
        if (anRes.status === 'fulfilled') {
          setAnalytics(anRes.value.data);
        } else {
          failedPanels.push('analytics');
        }
        if (ordRes.status === 'fulfilled') {
          setAdminOrders(ordRes.value.data.results || ordRes.value.data);
        } else {
          failedPanels.push('orders');
        }
        if (qtRes.status === 'fulfilled') {
          setAdminQuotes(qtRes.value.data.results || qtRes.value.data);
        } else {
          failedPanels.push('quotations');
        }

        if (failedPanels.length > 0) {
          setLoadError(`Some administrative panels failed to load (${failedPanels.join(', ')}).`);
        }
      } finally {
        setLoading(false);
      }
    };
    loadAdminData();
  }, [isAdmin]);

  const handleUpdateOrderStatus = async (orderId: string, newStatus: string) => {
    try {
      await api.patch(`/admin/orders/${orderId}/status/`, { status: newStatus });
      const ordRes = await api.get('/admin/orders/');
      setAdminOrders(ordRes.data.results || ordRes.data);
    } catch {
      alert('Failed to update status.');
    }
  };

  const handlePrepareQuoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prepQuote) return;
    try {
      await api.post(`/quotes/admin/quotes/${prepQuote.id}/prepare/`, {
        items: quoteLineItems,
        admin_notes: adminNotes,
        shipping_amount: shippingEst,
        tax_rate: 0.18,
      });
      alert('Quotation dispatched to customer.');
      setPrepQuote(null);
      const qtRes = await api.get('/quotes/admin/quotes/');
      setAdminQuotes(qtRes.data.results || qtRes.data);
    } catch {
      alert('Failed to prepare quotation.');
    }
  };

  const formatINR = (val: string | number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(
      Number(val)
    );

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <RevealSection className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#3B3027] pb-6 gap-4">
          <div className="space-y-1">
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-medium flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              <span>Administrative Operations</span>
            </span>
            <TextAnimate as="h1" text="JyotiMirrors Command" className="text-3xl sm:text-4xl" />
          </div>
          <div>
            <LuxuryLinkButton to="/admin/payments" variant="walnut" size="sm">
              <CreditCard className="w-4 h-4 text-[#DCC7A1]" />
              <span>Payment Gateway Admin (YouPI-PG)</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </LuxuryLinkButton>
          </div>
        </RevealSection>

        {loadError && (
          <div className="p-4 bg-[#6F4E37]/25 border border-[#6F4E37] text-[#F8F4EE] text-xs rounded-sm">
            {loadError}
          </div>
        )}

        {isViewer && (
          <TextureCard className="p-4 border-[#6F4E37] text-xs flex items-center gap-3">
            <Shield className="w-5 h-5 text-[#DCC7A1] shrink-0" />
            <div className="text-[#B9AD9D]">
              <span className="font-medium text-[#F8F4EE]">Read-Only Access Mode (VIEWER Role):</span> You can view quotations, orders, and payment analytics, but modifications and status updates are disabled.
            </div>
          </TextureCard>
        )}

        {analytics && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <TextureCard className="p-6 space-y-1.5">
              <span className="text-[11px] uppercase tracking-[0.18em] text-[#B9AD9D]">Verified Revenue</span>
              <div className="text-2xl sm:text-3xl font-serif text-[#F8F4EE]">
                {formatINR(analytics.total_revenue)}
              </div>
              <span className="text-[10px] text-[#B9AD9D]/80 block">Captured payments exclusively</span>
            </TextureCard>
            <TextureCard className="p-6 space-y-1.5">
              <span className="text-[11px] uppercase tracking-[0.18em] text-[#B9AD9D]">Active Inquiries</span>
              <div className="text-2xl sm:text-3xl font-serif text-[#DCC7A1]">
                {analytics.pending_quotations}
              </div>
              <span className="text-[10px] text-[#B9AD9D]/80 block">Awaiting engineering estimation</span>
            </TextureCard>
            <TextureCard className="p-6 space-y-1.5">
              <span className="text-[11px] uppercase tracking-[0.18em] text-[#B9AD9D]">Total Orders</span>
              <div className="text-2xl sm:text-3xl font-serif text-[#F8F4EE]">
                {analytics.total_orders}
              </div>
              <span className="text-[10px] text-[#B9AD9D]/80 block">
                {analytics.pending_orders} pending dispatch
              </span>
            </TextureCard>
            <TextureCard className="p-6 space-y-1.5">
              <span className="text-[11px] uppercase tracking-[0.18em] text-[#B9AD9D]">Registered Clients</span>
              <div className="text-2xl sm:text-3xl font-serif text-[#F8F4EE]">
                {analytics.total_customers}
              </div>
              <span className="text-[10px] text-[#B9AD9D]/80 block">Architects &amp; Homeowners</span>
            </TextureCard>
          </div>
        )}

        {/* Tabs */}
        <LuxuryTabs
          layoutId="admin-command-tabs"
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as 'quotes' | 'orders')}
          items={[
            {
              id: 'quotes',
              label: 'Manage Custom Quotations',
              count: adminQuotes.length,
              icon: <FileText className="w-4 h-4" />,
            },
            {
              id: 'orders',
              label: 'Orders Lifecycle',
              count: adminOrders.length,
              icon: <Package className="w-4 h-4" />,
            },
          ]}
        />

        {/* Tab 1: Quotes */}
        {activeTab === 'quotes' && (
          <TextureCard className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#11100E] text-[#DCC7A1] uppercase tracking-[0.18em] border-b border-[#3B3027]">
                <tr>
                  <th className="py-3.5 px-4 font-medium">Ref #</th>
                  <th className="py-3.5 px-4 font-medium">Client</th>
                  <th className="py-3.5 px-4 font-medium">Category</th>
                  <th className="py-3.5 px-4 font-medium">Dimensions</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                  <th className="py-3.5 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#3B3027]">
                {adminQuotes.map((q) => (
                  <tr key={q.id} className="hover:bg-[#11100E]/50 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-medium text-[#DCC7A1]">{q.quote_number}</td>
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-[#F8F4EE]">{q.customer_name}</p>
                      <p className="text-[#B9AD9D] text-[11px]">{q.customer_email}</p>
                    </td>
                    <td className="py-3.5 px-4 text-[#B9AD9D]">{q.category?.name}</td>
                    <td className="py-3.5 px-4 text-[#F8F4EE]">{q.dimensions_text}</td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-0.5 rounded-sm text-[10px] font-medium uppercase tracking-wider bg-[#11100E] text-[#DCC7A1] border border-[#6F4E37]">
                        {q.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <LuxuryButton
                        variant={isViewer ? 'subtle' : 'primary'}
                        size="sm"
                        onClick={() => setPrepQuote(q)}
                        disabled={isViewer}
                        className="px-3 py-1.5 text-[10px]"
                      >
                        Prepare Quote
                      </LuxuryButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TextureCard>
        )}

        {/* Tab 2: Orders */}
        {activeTab === 'orders' && (
          <TextureCard className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#11100E] text-[#DCC7A1] uppercase tracking-[0.18em] border-b border-[#3B3027]">
                <tr>
                  <th className="py-3.5 px-4 font-medium">Order #</th>
                  <th className="py-3.5 px-4 font-medium">Date</th>
                  <th className="py-3.5 px-4 font-medium">Total Amount</th>
                  <th className="py-3.5 px-4 font-medium">Payment</th>
                  <th className="py-3.5 px-4 font-medium">Lifecycle State</th>
                  <th className="py-3.5 px-4 font-medium text-right">Update Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#3B3027]">
                {adminOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-[#11100E]/50 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-medium text-[#DCC7A1]">{ord.order_number}</td>
                    <td className="py-3.5 px-4 text-[#B9AD9D]">
                      {new Date(ord.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#F8F4EE]">{formatINR(ord.total_amount)}</td>
                    <td className="py-3.5 px-4 text-[#B9AD9D]">{ord.payment_status}</td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-0.5 rounded-sm text-[10px] font-medium uppercase tracking-wider bg-[#11100E] text-[#DCC7A1] border border-[#3B3027]">
                        {ord.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <select
                        value={ord.status}
                        onChange={(e) => handleUpdateOrderStatus(ord.id, e.target.value)}
                        disabled={isViewer}
                        className={`${luxuryInputClassName} w-auto py-1.5 px-2.5 text-[11px] ${
                          isViewer ? 'opacity-50 cursor-not-allowed' : ''
                        }`}
                      >
                        <option value="Pending">Pending</option>
                        <option value="Confirmed">Confirmed</option>
                        <option value="Processing">Processing</option>
                        <option value="Ready for Dispatch">Ready for Dispatch</option>
                        <option value="Shipped">Shipped</option>
                        <option value="Out for Delivery">Out for Delivery</option>
                        <option value="Delivered">Delivered</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TextureCard>
        )}

        {/* Modal */}
        {prepQuote && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#11100E]/85 backdrop-blur-sm">
            <TextureCard className="w-full max-w-xl p-6 sm:p-8 space-y-4">
              <div className="border-b border-[#3B3027] pb-3">
                <h3 className="font-serif text-2xl text-[#F8F4EE]">
                  Prepare Quotation for {prepQuote.quote_number}
                </h3>
                <p className="text-xs text-[#B9AD9D] mt-1">
                  Client: {prepQuote.customer_name} • Category: {prepQuote.category?.name}
                </p>
              </div>

              <form onSubmit={handlePrepareQuoteSubmit} className="space-y-4 pt-2">
                <LuxuryInput
                  label="Line Item Description"
                  type="text"
                  required
                  value={quoteLineItems[0].description}
                  onChange={(e) =>
                    setQuoteLineItems([{ ...quoteLineItems[0], description: e.target.value }])
                  }
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <LuxuryInput
                    label="Fabrication Price (₹)"
                    type="number"
                    required
                    value={quoteLineItems[0].unit_price}
                    onChange={(e) =>
                      setQuoteLineItems([
                        { ...quoteLineItems[0], unit_price: Number(e.target.value) },
                      ])
                    }
                  />
                  <LuxuryInput
                    label="Shipping & Crating (₹)"
                    type="number"
                    value={shippingEst}
                    onChange={(e) => setShippingEst(Number(e.target.value))}
                  />
                </div>

                <LuxuryTextarea
                  label="Engineering Notes"
                  rows={2}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                />

                <div className="flex justify-end gap-3 pt-4 border-t border-[#3B3027]">
                  <LuxuryButton
                    type="button"
                    variant="subtle"
                    size="sm"
                    onClick={() => setPrepQuote(null)}
                  >
                    Cancel
                  </LuxuryButton>
                  <LuxuryButton type="submit" variant="primary" size="sm" disabled={isViewer}>
                    Dispatch Formal Quotation
                  </LuxuryButton>
                </div>
              </form>
            </TextureCard>
          </div>
        )}
      </div>
    </div>
  );
};
