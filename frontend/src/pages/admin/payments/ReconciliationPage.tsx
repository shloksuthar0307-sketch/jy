import React, { useEffect, useState } from 'react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { PaymentTransaction } from '../../../types/paymentAdmin';
import {
  Scale,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  ShieldAlert,
  Search,
  Filter,
  ArrowRight,
  ExternalLink,
  RotateCcw,
  X,
  FileCheck,
  Layers
} from 'lucide-react';

export const ReconciliationPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>('all');
  const [summary, setSummary] = useState<any>(null);
  const [items, setItems] = useState<PaymentTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  // Manual Reconcile Dialog state
  const [reconcileTarget, setReconcileTarget] = useState<PaymentTransaction | null>(null);
  const [settlementRef, setSettlementRef] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [newStatus, setNewStatus] = useState<'RECONCILED' | 'MANUAL_REVIEW' | 'FAILED'>('RECONCILED');
  const [submitting, setSubmitting] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchReconciliation = async () => {
    setLoading(true);
    try {
      const res = await paymentAdminApi.getReconciliation(activeTab);
      setSummary(res.data.summary);
      setItems(res.data.items);
    } catch (err) {
      console.error('Failed to load reconciliation data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReconciliation();
  }, [activeTab]);

  const handleExecuteReconcile = async () => {
    if (!reconcileTarget) return;
    if (newStatus === 'RECONCILED' && !settlementRef.trim()) {
      setActionError('Bank settlement reference / UTR is mandatory to reconcile.');
      return;
    }

    setSubmitting(true);
    setActionSuccess(null);
    setActionError(null);

    try {
      await paymentAdminApi.reconcilePayment(reconcileTarget.id, {
        status: newStatus,
        settlement_reference: settlementRef.trim(),
        notes: notes.trim(),
        ...(confirmPassword ? { confirm_password: confirmPassword } : {}),
      });
      setActionSuccess(`Payment for ${reconcileTarget.order_number} updated to ${newStatus}.`);
      setReconcileTarget(null);
      setSettlementRef('');
      setNotes('');
      setConfirmPassword('');
      fetchReconciliation();
    } catch (err: any) {
      setActionError(err?.response?.data?.error || 'Failed to update reconciliation status.');
    } finally {
      setSubmitting(false);
    }
  };

  const formatINR = (val: string | number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    }).format(Number(val) || 0);

  const RECON_TABS = [
    { id: 'all', label: 'All Discrepancies' },
    { id: 'observed', label: 'Observed (Unsettled)' },
    { id: 'mismatches', label: 'Amount Mismatches' },
    { id: 'manual_review', label: 'Manual Review' },
    { id: 'unmatched', label: 'Stale Unmatched (>24h)' },
    { id: 'duplicates', label: 'Duplicate UTRs' },
    { id: 'matched', label: 'Matched & Reconciled' },
  ];

  return (
    <div className="space-y-6">
      {/* Title */}
      <div>
        <h1 className="text-xl font-bold text-white tracking-tight">Payment Reconciliation Hub</h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Match and verify sovereign payment observations against authoritative bank statements.
        </p>
      </div>

      {actionSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} />
            <span>{actionSuccess}</span>
          </div>
          <button onClick={() => setActionSuccess(null)} className="text-emerald-400 hover:text-white">
            <X size={14} />
          </button>
        </div>
      )}

      {actionError && (
        <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} />
            <span>{actionError}</span>
          </div>
          <button onClick={() => setActionError(null)} className="text-rose-400 hover:text-white">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Summary KPI Cards */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase">Matched</div>
            <div className="text-base font-bold text-emerald-400 mt-0.5">{summary.matched_count}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase">Observed</div>
            <div className="text-base font-bold text-blue-400 mt-0.5">{summary.observed_count}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase">Mismatches</div>
            <div className="text-base font-bold text-rose-400 mt-0.5">{summary.mismatch_count}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase">Manual Review</div>
            <div className="text-base font-bold text-yellow-400 mt-0.5">{summary.manual_review_count}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase">Stale Unmatched</div>
            <div className="text-base font-bold text-amber-400 mt-0.5">{summary.unmatched_stale_count}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase">Duplicates</div>
            <div className="text-base font-bold text-purple-400 mt-0.5">{summary.duplicate_count}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase">Pending</div>
            <div className="text-base font-bold text-slate-300 mt-0.5">{summary.pending_count}</div>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-slate-800 text-xs custom-scrollbar">
        {RECON_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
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

      {/* Reconciliation Items Table */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold tracking-wider uppercase text-[11px]">
                <th className="py-3 px-4">Order / ID</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Observed State</th>
                <th className="py-3 px-4">Reconciliation Status</th>
                <th className="py-3 px-4">UTR / Ref</th>
                <th className="py-3 px-4">Created Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                      <span>Checking reconciliation records...</span>
                    </div>
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    No items in this reconciliation category.
                  </td>
                </tr>
              ) : (
                items.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-100">{p.order_number}</div>
                      <div className="text-[10px] font-mono text-slate-500">{p.gateway_payment_id || p.id}</div>
                    </td>

                    <td className="py-3 px-4 font-mono font-semibold text-slate-200">
                      {formatINR(p.amount)}
                    </td>

                    <td className="py-3 px-4">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                        {p.status}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded font-medium ${
                          p.reconciliation_status === 'RECONCILED'
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : p.reconciliation_status === 'FAILED'
                            ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                            : 'bg-yellow-500/15 text-yellow-400 border border-yellow-500/30'
                        }`}
                      >
                        {p.reconciliation_status}
                      </span>
                    </td>

                    <td className="py-3 px-4 font-mono text-[11px] text-slate-300">
                      {p.utr_number || p.settlement_reference || <span className="text-slate-600">—</span>}
                    </td>

                    <td className="py-3 px-4 text-slate-400 text-[11px] whitespace-nowrap">
                      {new Date(p.created_at).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>

                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => {
                          setReconcileTarget(p);
                          setSettlementRef(p.utr_number || '');
                          setNotes(p.reconciliation_notes || '');
                          setConfirmPassword('');
                          setNewStatus('RECONCILED');
                        }}
                        className="px-3 py-1 rounded bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white text-xs font-medium border border-emerald-500/30 transition-all"
                      >
                        Reconcile Action
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Reconciliation Modal */}
      {reconcileTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Scale size={18} className="text-emerald-400" />
                <h3 className="text-sm font-bold text-white">Manual Bank Reconciliation</h3>
              </div>
              <button onClick={() => setReconcileTarget(null)} className="text-slate-400 hover:text-white">
                <X size={16} />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Target Order:</span>
                <span className="font-semibold text-white">{reconcileTarget.order_number}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Payment Amount:</span>
                <span className="font-mono font-bold text-emerald-400">{formatINR(reconcileTarget.amount)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Current State:</span>
                <span className="font-mono text-slate-300">{reconcileTarget.status} [{reconcileTarget.settlement_state}]</span>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-medium block mb-1">Target Decision Status</label>
                <select
                  value={newStatus}
                  onChange={(e: any) => setNewStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
                >
                  <option value="RECONCILED">RECONCILED (Confirm Bank Settlement & Mark Paid)</option>
                  <option value="MANUAL_REVIEW">MANUAL_REVIEW (Flag for senior auditor)</option>
                  <option value="FAILED">FAILED (Reject unverified observation)</option>
                </select>
              </div>

              {newStatus === 'RECONCILED' && (
                <div>
                  <label className="text-slate-300 font-medium block mb-1">
                    Bank Statement Reference / UTR Number <span className="text-emerald-400">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 12-digit UTR from bank statement"
                    value={settlementRef}
                    onChange={(e) => setSettlementRef(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 font-mono"
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">
                    Settlement reference is verified against corporate bank feed.
                  </span>
                </div>
              )}

              <div>
                <label className="text-slate-300 font-medium block mb-1">Audit Notes</label>
                <textarea
                  rows={2}
                  placeholder="Reasoning for this reconciliation update..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
                />
              </div>

              <div>
                <label className="text-slate-300 font-medium block mb-1">
                  Confirm Admin Password
                </label>
                <input
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password to authorize reconciliation"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                onClick={() => setReconcileTarget(null)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
              >
                Cancel
              </button>
              <button
                disabled={submitting}
                onClick={handleExecuteReconcile}
                className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium disabled:opacity-50"
              >
                {submitting ? 'Updating...' : 'Commit Reconciliation Decision'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
