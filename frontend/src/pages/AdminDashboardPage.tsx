import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Order, QuoteRequest } from '../types';
import { Shield, Package, FileText, CreditCard, ArrowUpRight } from 'lucide-react';

export const AdminDashboardPage: React.FC = () => {
  const { isAdmin, isViewer } = useAuth();
  const navigate = useNavigate();

  const [analytics, setAnalytics] = useState<any>(null);
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [adminQuotes, setAdminQuotes] = useState<QuoteRequest[]>([]);
  const [activeTab, setActiveTab] = useState<'quotes' | 'orders'>('quotes');
  const [loading, setLoading] = useState(true);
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
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(val));

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#3B3027] pb-4 gap-4">
          <div>
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              <span>Administrative Operations</span>
            </span>
            <h1 className="font-serif text-3xl text-[#F8F4EE] mt-1">JyotiMirrors Command</h1>
          </div>
          <div>
            <Link
              to="/admin/payments"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded text-xs font-semibold uppercase tracking-wider bg-[#1C1916] text-[#DCC7A1] border border-[#6F4E37] hover:bg-[#6F4E37] hover:text-[#F8F4EE] transition-all shadow-md"
            >
              <CreditCard className="w-4 h-4 text-[#DCC7A1]" />
              <span>Payment Gateway Admin (YouPI-PG)</span>
              <ArrowUpRight className="w-3.5 h-3.5 opacity-70" />
            </Link>
          </div>
        </div>

        {loadError && (
          <div className="p-4 bg-red-950/40 border border-red-800 text-red-200 text-xs rounded-sm">
            {loadError}
          </div>
        )}

        {isViewer && (
          <div className="p-4 bg-amber-950/40 border border-amber-700/60 text-amber-200 text-sm rounded-sm flex items-center gap-3">
            <Shield className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <span className="font-semibold">Read-Only Access Mode (VIEWER Role):</span> You can view quotations, orders, and payment analytics, but modifications and status updates are disabled.
            </div>
          </div>
        )}

        {analytics && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#1C1916] border border-[#3B3027] p-6 rounded-sm space-y-1">
              <span className="text-xs uppercase tracking-wider text-[#B9AD9D]">Verified Revenue</span>
              <div className="text-2xl font-serif font-bold text-[#F8F4EE]">{formatINR(analytics.total_revenue)}</div>
              <span className="text-[10px] text-[#B9AD9D]/60">Captured payments exclusively</span>
            </div>
            <div className="bg-[#1C1916] border border-[#3B3027] p-6 rounded-sm space-y-1">
              <span className="text-xs uppercase tracking-wider text-[#B9AD9D]">Active Inquiries</span>
              <div className="text-2xl font-serif font-bold text-[#DCC7A1]">{analytics.pending_quotations}</div>
              <span className="text-[10px] text-[#B9AD9D]/60">Awaiting engineering estimation</span>
            </div>
            <div className="bg-[#1C1916] border border-[#3B3027] p-6 rounded-sm space-y-1">
              <span className="text-xs uppercase tracking-wider text-[#B9AD9D]">Total Orders</span>
              <div className="text-2xl font-serif font-bold text-[#F8F4EE]">{analytics.total_orders}</div>
              <span className="text-[10px] text-[#B9AD9D]/60">{analytics.pending_orders} pending dispatch</span>
            </div>
            <div className="bg-[#1C1916] border border-[#3B3027] p-6 rounded-sm space-y-1">
              <span className="text-xs uppercase tracking-wider text-[#B9AD9D]">Registered Clients</span>
              <div className="text-2xl font-serif font-bold text-[#F8F4EE]">{analytics.total_customers}</div>
              <span className="text-[10px] text-[#B9AD9D]/60">Architects & Homeowners</span>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex border-b border-[#3B3027] gap-8 text-sm font-semibold">
          <button
            onClick={() => setActiveTab('quotes')}
            className={`pb-3 flex items-center gap-2 ${
              activeTab === 'quotes' ? 'border-b-2 border-[#DCC7A1] text-[#DCC7A1]' : 'text-[#B9AD9D]'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Manage Custom Quotations ({adminQuotes.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`pb-3 flex items-center gap-2 ${
              activeTab === 'orders' ? 'border-b-2 border-[#DCC7A1] text-[#DCC7A1]' : 'text-[#B9AD9D]'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Orders Lifecycle ({adminOrders.length})</span>
          </button>
        </div>

        {/* Tab 1: Quotes */}
        {activeTab === 'quotes' && (
          <div className="bg-[#1C1916] border border-[#3B3027] rounded-sm overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#11100E] text-[#DCC7A1] uppercase tracking-wider border-b border-[#3B3027]">
                <tr>
                  <th className="py-3 px-4">Ref #</th>
                  <th className="py-3 px-4">Client</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Dimensions</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#3B3027]">
                {adminQuotes.map((q) => (
                  <tr key={q.id} className="hover:bg-[#11100E]/50">
                    <td className="py-3 px-4 font-mono font-semibold text-[#DCC7A1]">{q.quote_number}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#F8F4EE]">{q.customer_name}</p>
                      <p className="text-[#B9AD9D] text-[11px]">{q.customer_email}</p>
                    </td>
                    <td className="py-3 px-4 text-[#B9AD9D]">{q.category?.name}</td>
                    <td className="py-3 px-4 text-[#F8F4EE]">{q.dimensions_text}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-[#11100E] text-[#DCC7A1] border border-[#6F4E37]">
                        {q.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => setPrepQuote(q)}
                        disabled={isViewer}
                        className={`px-3 py-1 text-[10px] uppercase tracking-wider font-semibold rounded ${
                          isViewer ? 'bg-[#2A241F] text-[#8C8275] cursor-not-allowed' : 'bg-[#DCC7A1] text-[#11100E] hover:bg-[#E7D5B5]'
                        }`}
                      >
                        Prepare Quote
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 2: Orders */}
        {activeTab === 'orders' && (
          <div className="bg-[#1C1916] border border-[#3B3027] rounded-sm overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#11100E] text-[#DCC7A1] uppercase tracking-wider border-b border-[#3B3027]">
                <tr>
                  <th className="py-3 px-4">Order #</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Total Amount</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Lifecycle State</th>
                  <th className="py-3 px-4 text-right">Update Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#3B3027]">
                {adminOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-[#11100E]/50">
                    <td className="py-3 px-4 font-mono font-semibold text-[#DCC7A1]">{ord.order_number}</td>
                    <td className="py-3 px-4 text-[#B9AD9D]">{new Date(ord.created_at).toLocaleDateString()}</td>
                    <td className="py-3 px-4 font-semibold text-[#F8F4EE]">{formatINR(ord.total_amount)}</td>
                    <td className="py-3 px-4 text-[#B9AD9D]">{ord.payment_status}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-[#11100E] text-[#DCC7A1] border border-[#3B3027]">
                        {ord.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <select
                        value={ord.status}
                        onChange={(e) => handleUpdateOrderStatus(ord.id, e.target.value)}
                        disabled={isViewer}
                        className={`text-[11px] border border-[#3B3027] bg-[#11100E] text-[#F8F4EE] rounded p-1 focus:outline-none ${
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
          </div>
        )}

        {/* Modal */}
        {prepQuote && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <div className="bg-[#1C1916] border border-[#3B3027] w-full max-w-xl p-6 rounded-sm shadow-2xl space-y-4">
              <h3 className="font-serif text-xl text-[#F8F4EE]">
                Prepare Quotation for {prepQuote.quote_number}
              </h3>
              <p className="text-xs text-[#B9AD9D]">
                Client: {prepQuote.customer_name} • Category: {prepQuote.category?.name}
              </p>

              <form onSubmit={handlePrepareQuoteSubmit} className="space-y-4 pt-2">
                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase text-[#F8F4EE] block">Line Item Description</label>
                  <input
                    type="text"
                    required
                    value={quoteLineItems[0].description}
                    onChange={(e) => setQuoteLineItems([{ ...quoteLineItems[0], description: e.target.value }])}
                    className="w-full text-xs bg-[#11100E] text-[#F8F4EE] border border-[#3B3027] p-2.5 rounded"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold uppercase text-[#F8F4EE] block">Fabrication Price (₹)</label>
                    <input
                      type="number"
                      required
                      value={quoteLineItems[0].unit_price}
                      onChange={(e) => setQuoteLineItems([{ ...quoteLineItems[0], unit_price: Number(e.target.value) }])}
                      className="w-full text-xs bg-[#11100E] text-[#F8F4EE] border border-[#3B3027] p-2.5 rounded"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold uppercase text-[#F8F4EE] block">Shipping & Crating (₹)</label>
                    <input
                      type="number"
                      value={shippingEst}
                      onChange={(e) => setShippingEst(Number(e.target.value))}
                      className="w-full text-xs bg-[#11100E] text-[#F8F4EE] border border-[#3B3027] p-2.5 rounded"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold uppercase text-[#F8F4EE] block">Engineering Notes</label>
                  <textarea
                    rows={2}
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    className="w-full text-xs bg-[#11100E] text-[#F8F4EE] border border-[#3B3027] p-2.5 rounded"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-3 border-t border-[#3B3027]">
                  <button
                    type="button"
                    onClick={() => setPrepQuote(null)}
                    className="px-4 py-2 text-xs uppercase font-semibold text-[#B9AD9D] hover:text-[#F8F4EE]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isViewer}
                    className="px-6 py-2 bg-[#DCC7A1] text-[#11100E] text-xs uppercase tracking-wider font-semibold hover:bg-[#E7D5B5] rounded disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Dispatch Formal Quotation
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
