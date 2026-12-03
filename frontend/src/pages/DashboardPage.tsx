import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Order, QuoteRequest } from '../types';
import {
  TextureCard,
  TextAnimate,
  RevealSection,
  LuxuryButton,
  LuxuryInput,
  LuxuryLinkButton,
  LuxuryTabs,
} from '../components/cult';
import { Modal } from '../components/common/Modal';
import { Package, FileText, CheckCircle2, XCircle, ArrowUpRight, Shield, Trash2, Lock, AlertTriangle, AlertCircle } from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'orders' | 'quotes' | 'privacy'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [quotes, setQuotes] = useState<QuoteRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [erasingAccount, setErasingAccount] = useState(false);
  const [showEraseModal, setShowEraseModal] = useState(false);
  const [erasePassword, setErasePassword] = useState('');
  const [eraseError, setEraseError] = useState('');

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

  const handleOpenEraseModal = () => {
    setErasePassword('');
    setEraseError('');
    setShowEraseModal(true);
  };

  const handleCloseEraseModal = () => {
    if (erasingAccount) return;
    setShowEraseModal(false);
    setErasePassword('');
    setEraseError('');
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!erasePassword.trim()) {
      setEraseError('Please enter your current password to confirm account erasure.');
      return;
    }

    setEraseError('');
    setErasingAccount(true);
    try {
      await api.delete('/auth/profile/', {
        data: { confirm_password: erasePassword },
      });
      setShowEraseModal(false);
      await logout();
      navigate('/');
    } catch (err: any) {
      setEraseError(err.response?.data?.error || 'Failed to process data erasure request.');
    } finally {
      setErasingAccount(false);
    }
  };

  const formatINR = (val: string | number) =>
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(
      Number(val)
    );

  return (
    <div className="bg-[#11100E] text-[#F8F4EE] min-h-screen py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <RevealSection>
          <TextureCard className="p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-medium block">
                Client Dashboard
              </span>
              <TextAnimate
                as="h1"
                text={`${user?.first_name || ''} ${user?.last_name || ''}`.trim() || 'Client Portal'}
                className="text-3xl sm:text-4xl"
              />
              <p className="text-xs text-[#B9AD9D] font-mono pt-1">
                {user?.email} • {user?.phone}
              </p>
            </div>
            <LuxuryButton
              variant="subtle"
              size="sm"
              onClick={() => {
                logout();
                navigate('/');
              }}
            >
              Sign Out
            </LuxuryButton>
          </TextureCard>
        </RevealSection>

        {/* Tabs */}
        <LuxuryTabs
          layoutId="customer-dashboard-tabs"
          activeId={activeTab}
          onChange={(id) => setActiveTab(id as 'orders' | 'quotes' | 'privacy')}
          items={[
            { id: 'orders', label: 'Orders', count: orders.length, icon: <Package className="w-4 h-4" /> },
            {
              id: 'quotes',
              label: 'Custom Quotations',
              count: quotes.length,
              icon: <FileText className="w-4 h-4" />,
            },
            { id: 'privacy', label: 'Privacy & Security', icon: <Shield className="w-4 h-4" /> },
          ]}
        />

        {/* Content */}
        {loading ? (
          <div className="h-64 flex items-center justify-center text-xs uppercase tracking-[0.2em] text-[#B9AD9D]">
            Loading records...
          </div>
        ) : activeTab === 'orders' ? (
          orders.length === 0 ? (
            <TextureCard className="p-12 text-center space-y-4">
              <p className="text-lg text-[#B9AD9D] font-serif">No orders registered yet.</p>
              <LuxuryLinkButton to="/shop" variant="secondary" size="sm">
                Browse Collection
              </LuxuryLinkButton>
            </TextureCard>
          ) : (
            <div className="space-y-4">
              {orders.map((ord) => (
                <TextureCard key={ord.id} className="p-6 sm:p-8 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#3B3027] gap-3">
                    <div>
                      <span className="text-xs font-mono font-medium text-[#F8F4EE]">{ord.order_number}</span>
                      <span className="text-xs text-[#B9AD9D] block mt-0.5">
                        {new Date(ord.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="px-3 py-1 text-[10px] font-medium uppercase tracking-[0.18em] rounded-sm bg-[#11100E] text-[#DCC7A1] border border-[#3B3027]">
                        {ord.status}
                      </span>
                      <Link
                        to={`/order-confirmation/${ord.order_number}`}
                        className="text-xs text-[#DCC7A1] font-medium hover:text-[#E7D5B5] hover:underline flex items-center gap-1"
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
                        <span>
                          {it.title_snapshot} (x{it.quantity})
                        </span>
                        <span className="font-medium text-[#F8F4EE]">{formatINR(it.total_price)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-3 border-t border-[#3B3027] flex justify-between items-center text-xs">
                    <span className="text-[#B9AD9D]">Payment: {ord.payment_status}</span>
                    <span className="text-base font-serif text-[#DCC7A1]">
                      Total: {formatINR(ord.total_amount)}
                    </span>
                  </div>
                </TextureCard>
              ))}
            </div>
          )
        ) : activeTab === 'quotes' ? (
          quotes.length === 0 ? (
            <TextureCard className="p-12 text-center space-y-4">
              <p className="text-lg text-[#B9AD9D] font-serif">No bespoke quotations requested yet.</p>
              <LuxuryLinkButton to="/custom-quote" variant="secondary" size="sm">
                Request a Custom Project Quotation
              </LuxuryLinkButton>
            </TextureCard>
          ) : (
            <div className="space-y-6">
              {quotes.map((q) => (
                <TextureCard key={q.id} className="p-6 sm:p-8 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-[#3B3027] gap-3">
                    <div>
                      <span className="text-xs font-mono font-medium text-[#DCC7A1]">{q.quote_number}</span>
                      <p className="text-sm font-medium text-[#F8F4EE] mt-0.5">
                        {q.category?.name} • {q.dimensions_text}
                      </p>
                    </div>
                    <span className="px-3 py-1 text-[10px] font-medium uppercase tracking-[0.18em] rounded-sm bg-[#11100E] text-[#DCC7A1] border border-[#6F4E37] self-start">
                      Status: {q.status}
                    </span>
                  </div>

                  <div className="text-xs text-[#B9AD9D] space-y-1 font-light">
                    <p>
                      <strong className="text-[#F8F4EE]">Finishes:</strong> {q.finish_preference || 'Standard'} •{' '}
                      <strong className="text-[#F8F4EE]">Material:</strong> {q.material_preference || 'Standard'}
                    </p>
                    <p>
                      <strong className="text-[#F8F4EE]">Location:</strong> {q.project_location} •{' '}
                      <strong className="text-[#F8F4EE]">Site Installation:</strong>{' '}
                      {q.installation_required ? 'Yes' : 'No'}
                    </p>
                  </div>

                  {q.quotation && (
                    <div className="mt-4 p-5 bg-[#11100E] border border-[#3B3027] rounded-sm space-y-3">
                      <div className="flex items-center justify-between border-b border-[#3B3027] pb-2.5">
                        <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#DCC7A1]">
                          Quotation #{q.quotation.quotation_number}
                        </span>
                        <span className="font-serif text-lg text-[#F8F4EE]">
                          Total: {formatINR(q.quotation.total_amount)}
                        </span>
                      </div>

                      <div className="space-y-1.5 text-xs divide-y divide-[#3B3027]">
                        {q.quotation.items?.map((it, idx) => (
                          <div key={idx} className="pt-1.5 flex justify-between text-[#B9AD9D]">
                            <span>
                              {it.description} (x{it.quantity})
                            </span>
                            <span className="font-medium text-[#F8F4EE]">{formatINR(it.total_price)}</span>
                          </div>
                        ))}
                      </div>

                      {q.quotation.admin_notes && (
                        <p className="text-[11px] text-[#B9AD9D] italic pt-1">
                          Engineering Notes: {q.quotation.admin_notes}
                        </p>
                      )}

                      {['Quotation Prepared', 'Sent to Customer'].includes(q.status) && (
                        <div className="pt-3 flex flex-wrap items-center gap-3">
                          <LuxuryButton
                            variant="primary"
                            size="sm"
                            onClick={() => handleQuoteResponse(q.id, 'ACCEPT')}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Accept &amp; Proceed to Order</span>
                          </LuxuryButton>
                          <LuxuryButton
                            variant="danger"
                            size="sm"
                            onClick={() => handleQuoteResponse(q.id, 'REJECT')}
                          >
                            <XCircle className="w-4 h-4" />
                            <span>Decline</span>
                          </LuxuryButton>
                        </div>
                      )}
                    </div>
                  )}
                </TextureCard>
              ))}
            </div>
          )
        ) : (
          <TextureCard className="p-8 space-y-8">
            <div>
              <span className="text-[11px] uppercase tracking-[0.25em] text-[#DCC7A1] font-medium block mb-1">
                Data Protection &amp; Privacy Rights
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl text-[#F8F4EE]">
                DPDP Act 2023 Self-Service Portal
              </h2>
              <p className="text-xs text-[#B9AD9D] mt-2 max-w-2xl leading-relaxed font-light">
                Jyoti Engineering respects your statutory rights under the Digital Personal Data Protection Act, 2023. You have full transparency over the data stored on our servers and can request account deactivation and personal identifier erasure at any time.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
              <div className="bg-[#11100E] border border-[#3B3027] p-6 rounded-sm space-y-3">
                <div className="flex items-center gap-2 text-[#DCC7A1] font-medium uppercase tracking-[0.18em] text-[11px]">
                  <Lock className="w-4 h-4" />
                  <span>Stored Identity Information</span>
                </div>
                <div className="space-y-1.5 text-[#B9AD9D] font-light">
                  <p>
                    <strong className="text-[#F8F4EE]">Name:</strong> {user?.first_name} {user?.last_name}
                  </p>
                  <p>
                    <strong className="text-[#F8F4EE]">Registered Email:</strong> {user?.email}
                  </p>
                  <p>
                    <strong className="text-[#F8F4EE]">Contact Telephone:</strong>{' '}
                    {user?.phone || 'Not provided'}
                  </p>
                  <p>
                    <strong className="text-[#F8F4EE]">Account Verification:</strong>{' '}
                    {user?.is_verified ? 'Verified' : 'Pending Verification'}
                  </p>
                </div>
              </div>

              <div className="bg-[#11100E] border border-[#3B3027] p-6 rounded-sm space-y-3">
                <div className="flex items-center gap-2 text-[#DCC7A1] font-medium uppercase tracking-[0.18em] text-[11px]">
                  <Shield className="w-4 h-4" />
                  <span>Statutory Protections</span>
                </div>
                <ul className="list-disc pl-4 space-y-1.5 text-[#B9AD9D] font-light">
                  <li>All passwords cryptographically hashed with salt.</li>
                  <li>No payment card details or UPI pins stored on servers.</li>
                  <li>Architectural blueprints confidential to Jyoti Engineering.</li>
                  <li>Grievance redressal response within 48 business hours.</li>
                </ul>
              </div>
            </div>

            {/* Erasure Zone */}
            <div className="border-t border-[#3B3027] pt-6 space-y-4">
              <div className="flex items-center gap-2 text-[#DCC7A1] font-medium uppercase tracking-[0.18em] text-xs">
                <AlertTriangle className="w-4 h-4 text-[#6F4E37]" />
                <span>Right to Erasure (DPDP Act Section 12)</span>
              </div>
              <p className="text-xs text-[#B9AD9D] leading-relaxed max-w-2xl font-light">
                Requesting erasure will permanently delete your saved delivery addresses, active cart, and personal contact identifiers from our active databases. Financial transaction records and past order invoices are maintained strictly for 72 months to satisfy mandatory GST statutory audits (CGST Act Section 36).
              </p>
              <LuxuryButton
                variant="danger"
                size="sm"
                onClick={handleOpenEraseModal}
                disabled={erasingAccount}
              >
                <Trash2 className="w-4 h-4" />
                <span>
                  {erasingAccount
                    ? 'Processing Erasure...'
                    : 'Erase Personal Data & Deactivate Account'}
                </span>
              </LuxuryButton>
            </div>
          </TextureCard>
        )}
      </div>

      <Modal
        isOpen={showEraseModal}
        onClose={handleCloseEraseModal}
        title="Confirm Personal Data Erasure"
      >
        <form onSubmit={handleDeleteAccount} className="space-y-5">
          <p className="text-xs text-[#B9AD9D] leading-relaxed font-light">
            In compliance with the Digital Personal Data Protection Act, 2023, your profile details, contact numbers, saved delivery addresses, and quotation attachments will be permanently deleted and anonymized. Financial transaction invoices are retained for statutory tax compliance (CGST Act Section 36).
          </p>

          {eraseError && (
            <div className="p-3 bg-[#6F4E37]/25 border border-[#6F4E37] text-[#F8F4EE] text-xs rounded-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#DCC7A1] shrink-0" />
              <span>{eraseError}</span>
            </div>
          )}

          <LuxuryInput
            label="Enter Current Password to Confirm *"
            type="password"
            required
            autoComplete="current-password"
            value={erasePassword}
            onChange={(e) => setErasePassword(e.target.value)}
            placeholder="Your current account password"
          />

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <LuxuryButton
              type="button"
              variant="subtle"
              size="sm"
              onClick={handleCloseEraseModal}
              disabled={erasingAccount}
            >
              Cancel
            </LuxuryButton>
            <LuxuryButton
              type="submit"
              variant="danger"
              size="sm"
              disabled={erasingAccount}
            >
              <Trash2 className="w-4 h-4" />
              <span>{erasingAccount ? 'Erasing Account...' : 'Permanently Erase Data'}</span>
            </LuxuryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
};
