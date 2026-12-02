import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Order, QuoteRequest } from '../types';
import { Package, FileText, CheckCircle2, XCircle, ArrowUpRight, Shield, Trash2, Lock, AlertTriangle } from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'orders' | 'quotes' | 'privacy'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [quotes, setQuotes] = useState<QuoteRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [erasingAccount, setErasingAccount] = useState(false);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }
    const fetchData = async () => {
      try {
        const [ordRes, qtRes] = await Promise.all([
          api.get('/orders/'),
          api.get('/quotes/my-quotes/'),
        ]);
        setOrders(ordRes.data.results || ordRes.data);
        setQuotes(qtRes.data.results || qtRes.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user]);

  const handleQuoteResponse = async (quoteId: string, action: 'ACCEPT' | 'REJECT') => {
    try {
      const res = await api.post(`/quotes/my-quotes/${quoteId}/respond/`, { action });
      const qtRes = await api.get('/quotes/my-quotes/');
      setQuotes(qtRes.data.results || qtRes.data);
      if (res.data.order_number) {
        navigate(`/order-confirmation/${res.data.order_number}`);
      }
    } catch (err: any) {
      alert(err.response?.data?.error || 'Action failed.');
    }
  };

  const handleDeleteAccount = async () => {
    const confirmed = window.confirm(
      "Are you sure you want to erase your personal account data? In compliance with the Digital Personal Data Protection Act, 2023, your profile details, contact numbers, and saved delivery addresses will be permanently deleted and anonymized. Financial transaction invoices will be retained for statutory tax compliance."
    );
    if (!confirmed) return;

    setErasingAccount(true);
    try {
      await api.delete('/auth/profile/');
      alert("Your account data has been erased and deactivated successfully.");
      await logout();
      navigate('/');
    } catch (err: any) {
      alert(err.response?.data?.error || "Failed to process data erasure request.");
    } finally {
      setErasingAccount(false);
    }
  };

  const formatINR = (val: string | number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(val));

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="bg-[#1C1916] border border-[#3B3027] p-8 rounded-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold">Client Dashboard</span>
            <h1 className="font-serif text-3xl text-[#F8F4EE] mt-1 font-normal">
              {user?.first_name} {user?.last_name}
            </h1>
            <p className="text-xs text-[#B9AD9D] font-mono mt-1">{user?.email} • {user?.phone}</p>
          </div>
          <button
            onClick={() => {
              logout();
              navigate('/');
            }}
            className="text-xs text-[#B9AD9D] hover:text-red-400 font-semibold uppercase tracking-wider px-4 py-2 border border-[#3B3027] rounded-sm"
          >
            Sign Out
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#3B3027] gap-8 text-sm font-semibold">
          <button
            onClick={() => setActiveTab('orders')}
            className={`pb-3 flex items-center gap-2 transition-colors ${
              activeTab === 'orders' ? 'border-b-2 border-[#DCC7A1] text-[#DCC7A1]' : 'text-[#B9AD9D] hover:text-[#F8F4EE]'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Orders ({orders.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('quotes')}
            className={`pb-3 flex items-center gap-2 transition-colors ${
              activeTab === 'quotes' ? 'border-b-2 border-[#DCC7A1] text-[#DCC7A1]' : 'text-[#B9AD9D] hover:text-[#F8F4EE]'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Custom Quotations ({quotes.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('privacy')}
            className={`pb-3 flex items-center gap-2 transition-colors ${
              activeTab === 'privacy' ? 'border-b-2 border-[#DCC7A1] text-[#DCC7A1]' : 'text-[#B9AD9D] hover:text-[#F8F4EE]'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>Privacy & Security</span>
          </button>
        </div>

        {/* Content */}
        {loading ? (
          <div className="h-64 flex items-center justify-center text-xs text-[#B9AD9D]">Loading records...</div>
        ) : activeTab === 'orders' ? (
          orders.length === 0 ? (
            <div className="p-12 text-center bg-[#1C1916] border border-[#3B3027] rounded-sm space-y-3">
              <p className="text-sm text-[#B9AD9D] font-serif">No orders registered yet.</p>
              <Link to="/shop" className="text-xs uppercase text-[#DCC7A1] font-semibold underline">
                Browse Collection
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((ord) => (
                <div key={ord.id} className="bg-[#1C1916] border border-[#3B3027] p-6 rounded-sm space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#3B3027] gap-2">
                    <div>
                      <span className="text-xs font-mono font-semibold text-[#F8F4EE]">{ord.order_number}</span>
                      <span className="text-xs text-[#B9AD9D] block">{new Date(ord.created_at).toLocaleDateString()}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider rounded bg-[#11100E] text-[#DCC7A1] border border-[#3B3027]">
                        {ord.status}
                      </span>
                      <Link
                        to={`/order-confirmation/${ord.order_number}`}
                        className="text-xs text-[#DCC7A1] font-semibold hover:underline flex items-center gap-1"
                      >
                        <span>
                          {ord.status === 'Pending' && ord.payment_status === 'Pending'
                            ? 'Complete Payment'
                            : 'Receipt'}
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs">
                    {ord.items?.map((it) => (
                      <div key={it.id} className="flex justify-between text-[#B9AD9D]">
                        <span>{it.title_snapshot} (x{it.quantity})</span>
                        <span className="font-semibold text-[#F8F4EE]">{formatINR(it.total_price)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-3 border-t border-[#3B3027] flex justify-between items-center text-xs">
                    <span className="text-[#B9AD9D]">Payment: {ord.payment_status}</span>
                    <span className="text-sm font-semibold text-[#F8F4EE]">Total: {formatINR(ord.total_amount)}</span>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : activeTab === 'quotes' ? (
          quotes.length === 0 ? (
            <div className="p-12 text-center bg-[#1C1916] border border-[#3B3027] rounded-sm space-y-3">
              <p className="text-sm text-[#B9AD9D] font-serif">No bespoke quotations requested yet.</p>
              <Link to="/custom-quote" className="text-xs uppercase text-[#DCC7A1] font-semibold underline">
                Request a Custom Project Quotation
              </Link>
            </div>
          ) : (
            <div className="space-y-6">
              {quotes.map((q) => (
                <div key={q.id} className="bg-[#1C1916] border border-[#3B3027] p-6 rounded-sm space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#3B3027] gap-2">
                    <div>
                      <span className="text-xs font-mono font-semibold text-[#DCC7A1]">{q.quote_number}</span>
                      <p className="text-xs font-medium text-[#F8F4EE]">{q.category?.name} • {q.dimensions_text}</p>
                    </div>
                    <span className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider rounded bg-[#11100E] text-[#DCC7A1] border border-[#6F4E37] self-start">
                      Status: {q.status}
                    </span>
                  </div>

                  <div className="text-xs text-[#B9AD9D] space-y-1">
                    <p><strong>Finishes:</strong> {q.finish_preference || 'Standard'} • <strong>Material:</strong> {q.material_preference || 'Standard'}</p>
                    <p><strong>Location:</strong> {q.project_location} • <strong>Site Installation:</strong> {q.installation_required ? 'Yes' : 'No'}</p>
                  </div>

                  {q.quotation && (
                    <div className="mt-4 p-4 bg-[#11100E] border border-[#3B3027] rounded-sm space-y-3">
                      <div className="flex items-center justify-between border-b border-[#3B3027] pb-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#DCC7A1]">
                          Quotation #{q.quotation.quotation_number}
                        </span>
                        <span className="text-sm font-semibold text-[#F8F4EE]">
                          Total: {formatINR(q.quotation.total_amount)}
                        </span>
                      </div>

                      <div className="space-y-1 text-xs divide-y divide-[#3B3027]">
                        {q.quotation.items?.map((it, idx) => (
                          <div key={idx} className="pt-1 flex justify-between text-[#B9AD9D]">
                            <span>{it.description} (x{it.quantity})</span>
                            <span className="font-semibold text-[#F8F4EE]">{formatINR(it.total_price)}</span>
                          </div>
                        ))}
                      </div>

                      {q.quotation.admin_notes && (
                        <p className="text-[11px] text-[#B9AD9D] italic pt-1">
                          Engineering Notes: {q.quotation.admin_notes}
                        </p>
                      )}

                      {['Quotation Prepared', 'Sent to Customer'].includes(q.status) && (
                        <div className="pt-2 flex items-center gap-3">
                          <button
                            onClick={() => handleQuoteResponse(q.id, 'ACCEPT')}
                            className="px-4 py-2 bg-[#DCC7A1] text-[#11100E] text-xs font-semibold uppercase tracking-wider rounded-sm hover:bg-[#E7D5B5] flex items-center gap-1.5"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Accept & Proceed to Order</span>
                          </button>
                          <button
                            onClick={() => handleQuoteResponse(q.id, 'REJECT')}
                            className="px-4 py-2 bg-transparent text-red-400 border border-red-800 text-xs font-semibold uppercase tracking-wider rounded-sm hover:bg-red-950/40 flex items-center gap-1.5"
                          >
                            <XCircle className="w-4 h-4" />
                            <span>Decline</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
        ) : (
          /* Privacy & Security Tab */
          <div className="bg-[#1C1916] border border-[#3B3027] p-8 rounded-sm space-y-8">
            <div>
              <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-semibold block mb-1">
                Data Protection & Privacy Rights
              </span>
              <h2 className="font-serif text-2xl text-[#F8F4EE]">DPDP Act 2023 Self-Service Portal</h2>
              <p className="text-xs text-[#B9AD9D] mt-1 max-w-2xl leading-relaxed">
                Jyoti Engineering respects your statutory rights under the Digital Personal Data Protection Act, 2023. You have full transparency over the data stored on our servers and can request account deactivation and personal identifier erasure at any time.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
              <div className="bg-[#11100E] border border-[#3B3027] p-5 rounded-sm space-y-3">
                <div className="flex items-center gap-2 text-[#DCC7A1] font-semibold uppercase tracking-wider text-[11px]">
                  <Lock className="w-4 h-4" />
                  <span>Stored Identity Information</span>
                </div>
                <div className="space-y-1 text-[#B9AD9D]">
                  <p><strong className="text-[#F8F4EE]">Name:</strong> {user?.first_name} {user?.last_name}</p>
                  <p><strong className="text-[#F8F4EE]">Registered Email:</strong> {user?.email}</p>
                  <p><strong className="text-[#F8F4EE]">Contact Telephone:</strong> {user?.phone || 'Not provided'}</p>
                  <p><strong className="text-[#F8F4EE]">Account Verification:</strong> {user?.is_verified ? 'Verified' : 'Pending Verification'}</p>
                </div>
              </div>

              <div className="bg-[#11100E] border border-[#3B3027] p-5 rounded-sm space-y-3">
                <div className="flex items-center gap-2 text-[#DCC7A1] font-semibold uppercase tracking-wider text-[11px]">
                  <Shield className="w-4 h-4" />
                  <span>Statutory Protections</span>
                </div>
                <ul className="list-disc pl-4 space-y-1 text-[#B9AD9D]">
                  <li>All passwords cryptographically hashed with salt.</li>
                  <li>No payment card details or UPI pins stored on servers.</li>
                  <li>Architectural blueprints confidential to Jyoti Engineering.</li>
                  <li>Grievance redressal response within 48 business hours.</li>
                </ul>
              </div>
            </div>

            {/* Erasure Zone */}
            <div className="border-t border-[#3B3027] pt-6 space-y-4">
              <div className="flex items-center gap-2 text-red-400 font-semibold uppercase tracking-wider text-xs">
                <AlertTriangle className="w-4 h-4" />
                <span>Right to Erasure (DPDP Act Section 12)</span>
              </div>
              <p className="text-xs text-[#B9AD9D] leading-relaxed max-w-2xl">
                Requesting erasure will permanently delete your saved delivery addresses, active cart, and personal contact identifiers from our active databases. Financial transaction records and past order invoices are maintained strictly for 72 months to satisfy mandatory GST statutory audits (CGST Act Section 36).
              </p>
              <button
                onClick={handleDeleteAccount}
                disabled={erasingAccount}
                className="px-5 py-2.5 bg-red-950/60 border border-red-800 text-red-300 text-xs font-semibold uppercase tracking-wider rounded-sm hover:bg-red-900/80 transition-colors flex items-center gap-2 disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                <span>{erasingAccount ? "Processing Erasure..." : "Erase Personal Data & Deactivate Account"}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
