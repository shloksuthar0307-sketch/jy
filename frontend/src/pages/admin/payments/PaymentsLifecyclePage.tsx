import React, { useEffect, useState } from 'react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { PaymentTransaction, PaymentTransactionDetail } from '../../../types/paymentAdmin';
import {
  CreditCard,
  CheckCircle2,
  XCircle,
  Clock,
  Scale,
  AlertTriangle,
  RotateCcw,
  Search,
  Filter,
  ArrowRight,
  ShieldAlert,
  Layers,
  ChevronRight,
  Activity,
  Calendar
} from 'lucide-react';

interface PaymentsLifecyclePageProps {
  onSelectTransaction?: (id: string) => void;
}

export const PaymentsLifecyclePage: React.FC<PaymentsLifecyclePageProps> = ({
  onSelectTransaction,
}) => {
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

  // Derive 7-step lifecycle progression for the selected payment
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
      {/* Title */}
      <div>
        <h1 className="text-xl font-bold text-white tracking-tight">Payment Lifecycle Management</h1>
        <p className="text-xs text-slate-400 mt-0.5">
          End-to-end observation and reconciliation tracking across all gateway milestones.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-slate-800 text-xs custom-scrollbar">
        {LIFECYCLE_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              setActiveTab(tab.id);
              setSelectedPayment(null);
            }}
            className={`px-3 py-2 rounded-lg font-medium whitespace-nowrap transition-all ${
              activeTab === tab.id
                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Split View: Payment list & Lifecycle Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Payment items list (5 cols) */}
        <div className="lg:col-span-5 space-y-3">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Filter payments..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 placeholder-slate-500 text-xs focus:outline-none"
            />
          </form>

          <div className="space-y-2 max-h-[700px] overflow-y-auto pr-1 custom-scrollbar">
            {loading ? (
              <div className="p-8 text-center text-slate-500 text-xs">Loading payment records...</div>
            ) : payments.length === 0 ? (
              <div className="p-8 text-center text-slate-500 text-xs bg-slate-900/50 rounded-xl border border-slate-800">
                No payments in this lifecycle category.
              </div>
            ) : (
              payments.map((p) => {
                const isSelected = selectedPayment?.id === p.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => loadDetail(p.id)}
                    className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-slate-800/90 border-emerald-500/50 shadow-md shadow-emerald-500/5'
                        : 'bg-slate-900/70 border-slate-800 hover:bg-slate-850 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-200 text-xs">{p.order_number}</span>
                      <span className="font-mono font-bold text-white text-xs">{formatINR(p.amount)}</span>
                    </div>

                    <div className="flex items-center justify-between mt-2 text-[11px] text-slate-400">
                      <span className="truncate max-w-[160px]">{p.customer_name}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                          p.status === 'SUCCESS'
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                            : p.status === 'FAILED'
                            ? 'bg-rose-500/15 text-rose-400'
                            : 'bg-yellow-500/15 text-yellow-400'
                        }`}
                      >
                        {p.status}
                      </span>
                    </div>

                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800/60 text-[10px] font-mono text-slate-500">
                      <span>{p.provider}</span>
                      <span>{p.settlement_state}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Detailed 7-step visualizer (7 cols) */}
        <div className="lg:col-span-7">
          {selectedPayment ? (
            <div className="p-6 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-6">
              {/* Payment Summary Header */}
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-white">{selectedPayment.order_number}</h2>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                      {selectedPayment.provider}
                    </span>
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    Customer: <span className="text-slate-200">{selectedPayment.customer_name}</span> ({selectedPayment.customer_email})
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-lg font-bold text-white font-mono">{formatINR(selectedPayment.amount)}</div>
                  <div className="text-[11px] font-mono text-emerald-400 uppercase">
                    {selectedPayment.settlement_state}
                  </div>
                </div>
              </div>

              {/* 7-Step Visual Pipeline */}
              <div className="space-y-4">
                <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                  <Activity size={14} className="text-emerald-400" />
                  <span>Authoritative Lifecycle Milestones</span>
                </h3>

                <div className="space-y-3">
                  {getLifecycleMilestones(selectedPayment).map((m) => (
                    <div
                      key={m.step}
                      className={`p-3.5 rounded-xl border transition-all ${
                        m.done
                          ? 'bg-slate-950/80 border-slate-800'
                          : m.current
                          ? 'bg-yellow-950/20 border-yellow-500/40'
                          : 'bg-slate-950/30 border-slate-900 opacity-60'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs mt-0.5 shrink-0 ${
                            m.done
                              ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/30'
                              : m.current
                              ? 'bg-yellow-500 text-slate-900 animate-pulse'
                              : 'bg-slate-800 text-slate-500'
                          }`}
                        >
                          {m.done ? '✓' : m.step}
                        </div>

                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-slate-200">{m.title}</span>
                            {m.badge && (
                              <span className="text-[9px] font-mono font-medium px-1.5 py-0.5 rounded bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
                                {m.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">{m.desc}</p>
                          {m.timestamp && (
                            <div className="text-[10px] font-mono text-slate-500 mt-1">
                              Recorded: {new Date(m.timestamp).toLocaleString('en-IN')}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Invariant Note */}
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-400 space-y-1">
                <div className="font-semibold text-emerald-400 flex items-center gap-1.5">
                  <ShieldAlert size={14} />
                  <span>Settlement Invariant Protection:</span>
                </div>
                <div>
                  Administrators cannot manually mark payments as successful without independent banking
                  verification and settlement statement references.
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full min-h-[400px] flex flex-col items-center justify-center text-slate-500 text-xs p-8 rounded-2xl bg-slate-900/50 border border-slate-800">
              <CreditCard size={32} className="text-slate-600 mb-2" />
              <span>Select a payment from the left ledger to inspect its full 7-step lifecycle history.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
