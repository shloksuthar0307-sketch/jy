import React, { useEffect, useState } from 'react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { PaymentTransaction } from '../../../types/paymentAdmin';
import {
  TextureCard,
  LuxuryButton,
  LuxuryInput,
  LuxuryTextarea,
  LuxurySelect,
} from '../../../components/cult';
import { Scale, CheckCircle2, AlertTriangle, X } from 'lucide-react';

export const ReconciliationPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>('all');
  const [summary, setSummary] = useState<any>(null);
  const [items, setItems] = useState<PaymentTransaction[]>([]);
  const [loading, setLoading] = useState(true);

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
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl text-[#F8F4EE] font-normal">
          Payment Reconciliation Hub
        </h1>
        <p className="text-xs text-[#B9AD9D] mt-0.5 font-light">
          Match and verify sovereign payment observations against authoritative bank statements.
        </p>
      </div>

      {actionSuccess && (
        <div className="p-3.5 rounded-sm bg-[#1C1916] border border-[#DCC7A1]/50 text-[#DCC7A1] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} />
            <span>{actionSuccess}</span>
          </div>
          <button onClick={() => setActionSuccess(null)} className="hover:text-[#F8F4EE]">
            <X size={14} />
          </button>
        </div>
      )}

      {actionError && (
        <div className="p-3.5 rounded-sm bg-[#6F4E37]/25 border border-[#6F4E37] text-[#F8F4EE] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="text-[#DCC7A1]" />
            <span>{actionError}</span>
          </div>
          <button onClick={() => setActionError(null)} className="hover:text-[#E7D5B5]">
            <X size={14} />
          </button>
        </div>
      )}

      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
          {[
            { label: 'Matched', val: summary.matched_count, accent: 'text-[#DCC7A1]' },
            { label: 'Observed', val: summary.observed_count, accent: 'text-[#F8F4EE]' },
            { label: 'Mismatches', val: summary.mismatch_count, accent: 'text-[#E7D5B5]' },
            { label: 'Manual Review', val: summary.manual_review_count, accent: 'text-[#DCC7A1]' },
            { label: 'Stale Unmatched', val: summary.unmatched_stale_count, accent: 'text-[#DCC7A1]' },
            { label: 'Duplicates', val: summary.duplicate_count, accent: 'text-[#B9AD9D]' },
            { label: 'Pending', val: summary.pending_count, accent: 'text-[#B9AD9D]' },
          ].map((k) => (
            <TextureCard key={k.label} className="p-3.5">
              <div className="text-[10px] text-[#B9AD9D] uppercase tracking-wider">{k.label}</div>
              <div className={`text-xl font-serif mt-1 ${k.accent}`}>{k.val}</div>
            </TextureCard>
          ))}
        </div>
      )}

      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-[#3B3027] text-xs custom-scrollbar">
        {RECON_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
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

      <TextureCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#3B3027] bg-[#11100E] text-[#DCC7A1] font-medium tracking-[0.15em] uppercase text-[10px]">
                <th className="py-3.5 px-4">Order / ID</th>
                <th className="py-3.5 px-4">Amount</th>
                <th className="py-3.5 px-4">Observed State</th>
                <th className="py-3.5 px-4">Reconciliation Status</th>
                <th className="py-3.5 px-4">UTR / Ref</th>
                <th className="py-3.5 px-4">Created Date</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#3B3027]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#B9AD9D]">
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-4 h-4 border-2 border-[#DCC7A1] border-t-transparent rounded-full animate-spin" />
                      <span>Checking reconciliation records...</span>
                    </div>
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#B9AD9D]">
                    No items in this reconciliation category.
                  </td>
                </tr>
              ) : (
                items.map((p) => (
                  <tr key={p.id} className="hover:bg-[#11100E]/50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#F8F4EE]">{p.order_number}</div>
                      <div className="text-[10px] font-mono text-[#B9AD9D]/70">
                        {p.gateway_payment_id || p.id}
                      </div>
                    </td>

                    <td className="py-3 px-4 font-mono font-medium text-[#DCC7A1]">
                      {formatINR(p.amount)}
                    </td>

                    <td className="py-3 px-4">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm bg-[#11100E] border border-[#3B3027] text-[#F8F4EE]">
                        {p.status}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded-sm border ${
                          p.reconciliation_status === 'RECONCILED'
                            ? 'bg-[#DCC7A1]/15 text-[#DCC7A1] border-[#DCC7A1]/40'
                            : p.reconciliation_status === 'FAILED'
                            ? 'bg-[#6F4E37]/25 text-[#E7D5B5] border-[#6F4E37]'
                            : 'bg-[#11100E] text-[#B9AD9D] border-[#3B3027]'
                        }`}
                      >
                        {p.reconciliation_status}
                      </span>
                    </td>

                    <td className="py-3 px-4 font-mono text-[11px] text-[#F8F4EE]">
                      {p.utr_number || p.settlement_reference || (
                        <span className="text-[#B9AD9D]/50">—</span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-[#B9AD9D] text-[11px] whitespace-nowrap">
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
                        className="px-3 py-1 rounded-sm bg-[#11100E] hover:border-[#DCC7A1] text-[#DCC7A1] text-xs font-medium border border-[#3B3027] transition-all"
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
      </TextureCard>

      {/* Manual Reconciliation Modal */}
      {reconcileTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#11100E]/85 backdrop-blur-sm p-4">
          <TextureCard className="w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#3B3027] pb-3">
              <div className="flex items-center gap-2">
                <Scale size={18} className="text-[#DCC7A1]" />
                <h3 className="font-serif text-lg text-[#F8F4EE]">Manual Bank Reconciliation</h3>
              </div>
              <button onClick={() => setReconcileTarget(null)} className="text-[#B9AD9D] hover:text-[#F8F4EE]">
                <X size={16} />
              </button>
            </div>

            <div className="p-3.5 rounded-sm bg-[#11100E] border border-[#3B3027] space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#B9AD9D]">Target Order:</span>
                <span className="font-medium text-[#F8F4EE]">{reconcileTarget.order_number}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#B9AD9D]">Payment Amount:</span>
                <span className="font-mono font-medium text-[#DCC7A1]">
                  {formatINR(reconcileTarget.amount)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#B9AD9D]">Current State:</span>
                <span className="font-mono text-[#F8F4EE]">
                  {reconcileTarget.status} [{reconcileTarget.settlement_state}]
                </span>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <LuxurySelect
                label="Target Decision Status"
                value={newStatus}
                onChange={(e: any) => setNewStatus(e.target.value)}
              >
                <option value="RECONCILED">RECONCILED (Confirm Bank Settlement &amp; Mark Paid)</option>
                <option value="MANUAL_REVIEW">MANUAL_REVIEW (Flag for senior auditor)</option>
                <option value="FAILED">FAILED (Reject unverified observation)</option>
              </LuxurySelect>

              {newStatus === 'RECONCILED' && (
                <div>
                  <LuxuryInput
                    label="Bank Statement Reference / UTR Number *"
                    type="text"
                    placeholder="e.g. 12-digit UTR from bank statement"
                    value={settlementRef}
                    onChange={(e) => setSettlementRef(e.target.value)}
                    className="font-mono"
                  />
                  <span className="text-[10px] text-[#B9AD9D] mt-1 block">
                    Settlement reference is verified against corporate bank feed.
                  </span>
                </div>
              )}

              <LuxuryTextarea
                label="Audit Notes"
                rows={2}
                placeholder="Reasoning for this reconciliation update..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />

              <LuxuryInput
                label="Confirm Admin Password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password to authorize reconciliation"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#3B3027]">
              <LuxuryButton variant="subtle" size="sm" onClick={() => setReconcileTarget(null)}>
                Cancel
              </LuxuryButton>
              <LuxuryButton
                variant="primary"
                size="sm"
                disabled={submitting}
                onClick={handleExecuteReconcile}
              >
                {submitting ? 'Updating...' : 'Commit Reconciliation Decision'}
              </LuxuryButton>
            </div>
          </TextureCard>
        </div>
      )}
    </div>
  );
};
