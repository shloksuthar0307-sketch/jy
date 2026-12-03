import React, { useEffect, useState } from 'react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { PaymentTransaction, PaymentTransactionDetail } from '../../../types/paymentAdmin';
import { TextureCard, luxuryInputClassName } from '../../../components/cult';
import { CreditCard, Search, ShieldAlert, Activity } from 'lucide-react';

interface PaymentsLifecyclePageProps {
  onSelectTransaction?: (id: string) => void;
}

export const PaymentsLifecyclePage: React.FC<PaymentsLifecyclePageProps> = () => {
  const [activeTab, setActiveTab] = useState<string>('all');
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPayment, setSelectedPayment] = useState<PaymentTransactionDetail | null>(null);
  const [search, setSearch] = useState('');

  const LIFECYCLE_TABS = [
    { id: 'all', label: 'All Payments', filter: {} },
    { id: 'attempts', label: 'Gateway Attempts', filter: { provider: 'YOUPI_UPI' } },
    { id: 'reconciled', label: 'Reconciled & Settled', filter: { status: 'SUCCESS', settlement_status: 'RECONCILED' } },
    { id: 'pending', label: 'Pending Active', filter: { status: 'INITIATED' } },
    { id: 'observed', label: 'Observed (Awaiting Bank)', filter: { status: 'OBSERVED_SUCCESS' } },
    { id: 'manual_review', label: 'Manual Review', filter: { settlement_status: 'MANUAL_REVIEW' } },
    { id: 'failed', label: 'Failed & Rejected', filter: { status: 'FAILED' } },
    { id: 'expired', label: 'Expired', filter: { status: 'EXPIRED' } },
    { id: 'cancelled', label: 'Cancelled', filter: { status: 'CANCELLED' } },
  ];

  const fetchPayments = async () => {
    setLoading(true);
    const currentTab = LIFECYCLE_TABS.find((t) => t.id === activeTab);
    try {
      const res = await paymentAdminApi.getTransactions({
        search: search || undefined,
        ...currentTab?.filter,
        page_size: 50,
      });
      setPayments(res.data.results);
      if (res.data.results.length > 0 && !selectedPayment) {
        loadDetail(res.data.results[0].id);
      }
    } catch (err) {
      console.error('Failed to load lifecycle payments:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadDetail = async (id: string) => {
    try {
      const res = await paymentAdminApi.getTransactionDetail(id);
      setSelectedPayment(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, [activeTab]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchPayments();
  };

  const formatINR = (val: string | number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(Number(val) || 0);

  const getLifecycleMilestones = (p: PaymentTransactionDetail | null) => {
    if (!p) return [];

    const isCreated = Boolean(p.created_at);
    const isSessionCreated = Boolean(p.gateway_payment_id || p.provider_order_id);
    const hasGatewayResponse = Boolean(p.raw_response && Object.keys(p.raw_response).length > 0);
    const isObserved = p.status === 'OBSERVED_SUCCESS' || Boolean(p.utr_number) || p.status === 'SUCCESS';
    const isReconciled = p.settlement_state === 'RECONCILED' && p.status === 'SUCCESS';
    const hasWebhooks = p.webhook_deliveries && p.webhook_deliveries.length > 0;
    const isFinal = ['SUCCESS', 'FAILED', 'EXPIRED', 'CANCELLED', 'REFUNDED'].includes(p.status);

    return [
      {
        step: 1,
        title: 'Payment Creation',
        desc: `Initialized in Django backend for Order ${p.order_number}`,
        timestamp: p.created_at,
        done: isCreated,
        current: isCreated && !isSessionCreated,
      },
      {
        step: 2,
        title: 'Checkout Session Creation',
        desc: p.gateway_payment_id
          ? `Created YouPI session (${p.gateway_payment_id})`
          : 'Awaiting customer checkout initiation',
        timestamp: p.created_at,
        done: isSessionCreated,
        current: isSessionCreated && !hasGatewayResponse,
      },
      {
        step: 3,
        title: 'Gateway Response',
        desc: hasGatewayResponse
          ? 'Port 6100 returned valid session payload'
          : 'Pending initial gateway handshake',
        timestamp: p.created_at,
        done: hasGatewayResponse,
        current: hasGatewayResponse && !isObserved,
      },
      {
        step: 4,
        title: 'Payment Observation (SMS/Network)',
        desc: isObserved
          ? `UPI message observed with UTR: ${p.utr_number || 'Detected'}`
          : 'Awaiting UPI app transaction or banking observer broadcast',
        timestamp: null,
        done: isObserved,
        current: isObserved && !isReconciled,
        badge: 'Observation != Settlement',
      },
      {
        step: 5,
        title: 'Bank Statement Reconciliation',
        desc: isReconciled
          ? `Cryptographically reconciled by bank statement (Ref: ${p.settlement_reference || p.utr_number || 'Verified'})`
          : 'Pending verified settlement record from banking source',
        timestamp: p.reconciled_at,
        done: isReconciled,
        current: isReconciled && !hasWebhooks,
      },
      {
        step: 6,
        title: 'Signed Webhook Events',
        desc: hasWebhooks
          ? `${p.webhook_deliveries.length} HMAC-SHA256 verified deliveries processed`
          : 'Awaiting server-to-server gateway callback delivery',
        timestamp: hasWebhooks ? p.webhook_deliveries[0].received_at : null,
        done: hasWebhooks,
        current: false,
      },
      {
        step: 7,
        title: 'Final Payment State',
        desc: `Lifecycle concluded with authoritative outcome: ${p.status} [${p.settlement_state}]`,
        timestamp: p.updated_at,
        done: isFinal,
        current: isFinal,
      },
    ];
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl text-[#F8F4EE] font-normal">
          Payment Lifecycle Management
        </h1>
        <p className="text-xs text-[#B9AD9D] mt-0.5 font-light">
          End-to-end observation and reconciliation tracking across all gateway milestones.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[#3B3027] text-xs custom-scrollbar">
        {LIFECYCLE_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              setActiveTab(tab.id);
              setSelectedPayment(null);
            }}
            className={`px-3 py-2 rounded-sm font-medium whitespace-nowrap transition-all ${
              activeTab === tab.id
                ? 'bg-[#DCC7A1] text-[#11100E]'
                : 'text-[#B9AD9D] hover:text-[#F8F4EE] hover:bg-[#1C1916]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Payment items list */}
        <div className="lg:col-span-5 space-y-3">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#B9AD9D]" />
            <input
              type="text"
              placeholder="Filter payments..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${luxuryInputClassName} pl-10`}
            />
          </form>

          <div className="space-y-2 max-h-[700px] overflow-y-auto pr-1 custom-scrollbar">
            {loading ? (
              <div className="p-8 text-center text-[#B9AD9D] text-xs">Loading payment records...</div>
            ) : payments.length === 0 ? (
              <TextureCard className="p-8 text-center text-[#B9AD9D] text-xs">
                No payments in this lifecycle category.
              </TextureCard>
            ) : (
              payments.map((p) => {
                const isSelected = selectedPayment?.id === p.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => loadDetail(p.id)}
                    className={`p-3.5 rounded-sm border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#1C1916] border-[#DCC7A1]'
                        : 'bg-[#1C1916]/60 border-[#3B3027] hover:border-[#6F4E37]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[#F8F4EE] text-xs">{p.order_number}</span>
                      <span className="font-mono font-medium text-[#DCC7A1] text-xs">
                        {formatINR(p.amount)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between mt-2 text-[11px] text-[#B9AD9D]">
                      <span className="truncate max-w-[160px]">{p.customer_name}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-sm text-[10px] font-mono border ${
                          p.status === 'SUCCESS'
                            ? 'bg-[#DCC7A1]/15 text-[#DCC7A1] border-[#DCC7A1]/40'
                            : p.status === 'FAILED'
                            ? 'bg-[#6F4E37]/25 text-[#E7D5B5] border-[#6F4E37]'
                            : 'bg-[#11100E] text-[#B9AD9D] border-[#3B3027]'
                        }`}
                      >
                        {p.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-[#3B3027] text-[10px] font-mono text-[#B9AD9D]">
                      <span>{p.provider}</span>
                      <span>{p.settlement_state}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Detailed 7-step visualizer */}
        <div className="lg:col-span-7">
          {selectedPayment ? (
            <TextureCard className="p-6 space-y-6">
              <div className="flex items-center justify-between border-b border-[#3B3027] pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-serif text-xl text-[#F8F4EE]">{selectedPayment.order_number}</h2>
                    <span className="px-2 py-0.5 rounded-sm text-[10px] font-mono bg-[#11100E] text-[#DCC7A1] border border-[#3B3027]">
                      {selectedPayment.provider}
                    </span>
                  </div>
                  <div className="text-xs text-[#B9AD9D] mt-1">
                    Customer: <span className="text-[#F8F4EE]">{selectedPayment.customer_name}</span> (
                    {selectedPayment.customer_email})
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-lg font-serif text-[#F8F4EE]">{formatINR(selectedPayment.amount)}</div>
                  <div className="text-[11px] font-mono text-[#DCC7A1] uppercase">
                    {selectedPayment.settlement_state}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-xs font-medium text-[#DCC7A1] uppercase tracking-[0.18em] flex items-center gap-2">
                  <Activity size={14} />
                  <span>Authoritative Lifecycle Milestones</span>
                </h3>

                <div className="space-y-3">
                  {getLifecycleMilestones(selectedPayment).map((m) => (
                    <div
                      key={m.step}
                      className={`p-3.5 rounded-sm border transition-all ${
                        m.done
                          ? 'bg-[#11100E] border-[#3B3027]'
                          : m.current
                          ? 'bg-[#11100E] border-[#DCC7A1]/60'
                          : 'bg-[#11100E]/40 border-[#3B3027]/60 opacity-65'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-6 h-6 rounded-sm flex items-center justify-center font-medium text-xs mt-0.5 shrink-0 border ${
                            m.done
                              ? 'bg-[#DCC7A1] text-[#11100E] border-[#DCC7A1]'
                              : m.current
                              ? 'bg-[#6F4E37] text-[#F8F4EE] border-[#DCC7A1]'
                              : 'bg-[#1C1916] text-[#B9AD9D] border-[#3B3027]'
                          }`}
                        >
                          {m.done ? '✓' : m.step}
                        </div>

                        <div className="flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-[#F8F4EE]">{m.title}</span>
                            {m.badge && (
                              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-sm bg-[#1C1916] text-[#DCC7A1] border border-[#6F4E37]">
                                {m.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#B9AD9D] mt-0.5 font-light">{m.desc}</p>
                          {m.timestamp && (
                            <div className="text-[10px] font-mono text-[#B9AD9D]/80 mt-1">
                              Recorded: {new Date(m.timestamp).toLocaleString('en-IN')}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-sm bg-[#11100E] border border-[#3B3027] text-[11px] text-[#B9AD9D] space-y-1 font-light">
                <div className="font-medium text-[#DCC7A1] flex items-center gap-1.5">
                  <ShieldAlert size={14} />
                  <span>Settlement Invariant Protection:</span>
                </div>
                <div>
                  Administrators cannot manually mark payments as successful without independent banking verification and settlement statement references.
                </div>
              </div>
            </TextureCard>
          ) : (
            <TextureCard className="h-full min-h-[400px] flex flex-col items-center justify-center text-[#B9AD9D] text-xs p-8">
              <CreditCard size={32} className="text-[#6F4E37] mb-2" />
              <span>Select a payment from the left ledger to inspect its full 7-step lifecycle history.</span>
            </TextureCard>
          )}
        </div>
      </div>
    </div>
  );
};
