import React, { useEffect, useState } from 'react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { RefundRecordItem } from '../../../types/paymentAdmin';
import {
  TextureCard,
  LuxuryButton,
  LuxuryInput,
  LuxuryTextarea,
  LuxurySelect,
  luxuryInputClassName,
} from '../../../components/cult';
import { RotateCcw, CheckCircle2, AlertTriangle, Search, Plus, X, Info } from 'lucide-react';

export const RefundsPage: React.FC = () => {
  const [refunds, setRefunds] = useState<RefundRecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newPaymentId, setNewPaymentId] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newReason, setNewReason] = useState('');
  const [creating, setCreating] = useState(false);

  const [actionTarget, setActionTarget] = useState<RefundRecordItem | null>(null);
  const [actionType, setActionType] = useState<'APPROVE' | 'REJECT' | 'PROCESS' | 'COMPLETE'>('APPROVE');
  const [refundRef, setRefundRef] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchRefunds = async () => {
    setLoading(true);
    try {
      const res = await paymentAdminApi.getRefunds({
        status: statusFilter || undefined,
        search: search || undefined,
      });
      setRefunds(res.data.results);
    } catch (err) {
      console.error('Failed to load refunds:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRefunds();
  }, [statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchRefunds();
  };

  const handleCreateRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPaymentId || !newAmount || !newReason) return;

    setCreating(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      await paymentAdminApi.createRefund({
        payment_id: newPaymentId.trim(),
        amount: newAmount,
        reason: newReason.trim(),
      });
      setSuccessMsg('Refund request created successfully and queued for administrative review.');
      setShowCreateModal(false);
      setNewPaymentId('');
      setNewAmount('');
      setNewReason('');
      fetchRefunds();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.error || 'Failed to create refund request.');
    } finally {
      setCreating(false);
    }
  };

  const handleExecuteAction = async () => {
    if (!actionTarget) return;
    if (actionType === 'COMPLETE' && !refundRef.trim()) {
      setErrorMsg('Bank disbursement reference / UTR is mandatory to complete refund.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      await paymentAdminApi.actionRefund(actionTarget.id, {
        action: actionType,
        refund_reference: refundRef.trim(),
        review_notes: notes.trim(),
        ...((actionType === 'APPROVE' || actionType === 'COMPLETE') && confirmPassword
          ? { confirm_password: confirmPassword }
          : {}),
      });
      setSuccessMsg(`Refund ${actionTarget.id} successfully updated to ${actionType}.`);
      setActionTarget(null);
      setRefundRef('');
      setNotes('');
      setConfirmPassword('');
      fetchRefunds();
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.error || 'Failed to process refund action.');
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-[#F8F4EE] font-normal">
            Refund Management Ledger
          </h1>
          <p className="text-xs text-[#B9AD9D] mt-0.5 font-light">
            Audit-tracked manual reconciliation &amp; disbursement workflow for JyotiMirrors payments.
          </p>
        </div>

        <LuxuryButton variant="primary" size="sm" onClick={() => setShowCreateModal(true)}>
          <Plus size={14} />
          <span>New Refund Request</span>
        </LuxuryButton>
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-sm bg-[#1C1916] border border-[#DCC7A1]/50 text-[#DCC7A1] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="hover:text-[#F8F4EE]">
            <X size={14} />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-sm bg-[#6F4E37]/25 border border-[#6F4E37] text-[#F8F4EE] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="text-[#DCC7A1]" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="hover:text-[#E7D5B5]">
            <X size={14} />
          </button>
        </div>
      )}

      <TextureCard className="p-4 text-xs flex items-start gap-3">
        <Info size={18} className="text-[#DCC7A1] shrink-0 mt-0.5" />
        <div className="text-[#B9AD9D] space-y-1 font-light">
          <div className="font-medium text-[#F8F4EE]">Manual Reconciliation &amp; Audit Trail Rule</div>
          <p className="text-[11px] leading-relaxed">
            Because YouPI-PG operates as an open-source sovereign UPI observer without automated bank debit capabilities,
            all customer refunds follow this documented audit-trailed workflow: Request → Review → Approval → Bank NEFT Disbursement → Reference Capture.
          </p>
        </div>
      </TextureCard>

      <TextureCard className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <form onSubmit={handleSearchSubmit} className="flex-1 max-w-md relative">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#B9AD9D]" />
          <input
            type="text"
            placeholder="Search by Order #, Reference, or Reason..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${luxuryInputClassName} pl-10`}
          />
        </form>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`${luxuryInputClassName} w-auto min-w-[180px]`}
        >
          <option value="">All Statuses</option>
          <option value="REQUESTED">REQUESTED</option>
          <option value="UNDER_REVIEW">UNDER_REVIEW</option>
          <option value="APPROVED">APPROVED</option>
          <option value="PROCESSING">PROCESSING</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="REJECTED">REJECTED</option>
        </select>
      </TextureCard>

      <TextureCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#3B3027] bg-[#11100E] text-[#DCC7A1] font-medium tracking-[0.15em] uppercase text-[10px]">
                <th className="py-3.5 px-4">Order / Refund ID</th>
                <th className="py-3.5 px-4">Customer</th>
                <th className="py-3.5 px-4">Refund Amount</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Bank Reference</th>
                <th className="py-3.5 px-4">Reason</th>
                <th className="py-3.5 px-4">Requested Date</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#3B3027]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#B9AD9D]">
                    Loading refund records...
                  </td>
                </tr>
              ) : refunds.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#B9AD9D]">
                    No refund requests found.
                  </td>
                </tr>
              ) : (
                refunds.map((r) => (
                  <tr key={r.id} className="hover:bg-[#11100E]/50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#F8F4EE]">{r.order_number}</div>
                      <div className="text-[10px] font-mono text-[#B9AD9D]/70 truncate max-w-[120px]">
                        {r.id}
                      </div>
                    </td>

                    <td className="py-3 px-4 text-[#B9AD9D]">{r.customer_email}</td>

                    <td className="py-3 px-4 font-mono font-medium text-[#DCC7A1]">
                      {formatINR(r.amount)}
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-sm text-[10px] font-mono border ${
                          r.status === 'COMPLETED'
                            ? 'bg-[#DCC7A1]/15 text-[#DCC7A1] border-[#DCC7A1]/40'
                            : r.status === 'REJECTED'
                            ? 'bg-[#6F4E37]/25 text-[#E7D5B5] border-[#6F4E37]'
                            : 'bg-[#11100E] text-[#B9AD9D] border-[#3B3027]'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>

                    <td className="py-3 px-4 font-mono text-[11px] text-[#F8F4EE]">
                      {r.refund_reference || <span className="text-[#B9AD9D]/50">—</span>}
                    </td>

                    <td className="py-3 px-4 text-[#B9AD9D] max-w-[180px] truncate" title={r.reason}>
                      {r.reason}
                    </td>

                    <td className="py-3 px-4 text-[#B9AD9D] text-[11px] whitespace-nowrap">
                      {new Date(r.created_at).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>

                    <td className="py-3 px-4 text-right">
                      {r.status !== 'COMPLETED' && r.status !== 'REJECTED' ? (
                        <button
                          onClick={() => {
                            setActionTarget(r);
                            setActionType(r.status === 'APPROVED' ? 'COMPLETE' : 'APPROVE');
                            setRefundRef(r.refund_reference || '');
                            setNotes('');
                            setConfirmPassword('');
                          }}
                          className="px-2.5 py-1 rounded-sm bg-[#11100E] hover:border-[#DCC7A1] text-[#DCC7A1] text-xs font-medium border border-[#3B3027] transition-colors"
                        >
                          Review &amp; Action
                        </button>
                      ) : (
                        <span className="text-[10px] font-mono text-[#B9AD9D]/60">Archived</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </TextureCard>

      {/* Create Refund Request Dialog */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#11100E]/85 backdrop-blur-sm p-4">
          <TextureCard className="w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#3B3027] pb-3">
              <h3 className="font-serif text-lg text-[#F8F4EE] flex items-center gap-2">
                <RotateCcw size={16} className="text-[#DCC7A1]" />
                <span>Initialize Refund Request</span>
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="text-[#B9AD9D] hover:text-[#F8F4EE]">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateRefund} className="space-y-4 text-xs">
              <LuxuryInput
                label="Payment / Transaction ID *"
                type="text"
                placeholder="UUID or Gateway Payment ID"
                value={newPaymentId}
                onChange={(e) => setNewPaymentId(e.target.value)}
                className="font-mono"
                required
              />

              <LuxuryInput
                label="Refund Amount (INR) *"
                type="number"
                step="0.01"
                placeholder="e.g. 500.00"
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                className="font-mono"
                required
              />

              <LuxuryTextarea
                label="Refund Justification / Reason *"
                rows={3}
                placeholder="Detailed reasoning for refund request..."
                value={newReason}
                onChange={(e) => setNewReason(e.target.value)}
                required
              />

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#3B3027]">
                <LuxuryButton
                  type="button"
                  variant="subtle"
                  size="sm"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </LuxuryButton>
                <LuxuryButton type="submit" variant="primary" size="sm" disabled={creating}>
                  {creating ? 'Submitting...' : 'Queue Refund'}
                </LuxuryButton>
              </div>
            </form>
          </TextureCard>
        </div>
      )}

      {/* Action Dialog */}
      {actionTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#11100E]/85 backdrop-blur-sm p-4">
          <TextureCard className="w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#3B3027] pb-3">
              <h3 className="font-serif text-lg text-[#F8F4EE]">Execute Refund Decision</h3>
              <button onClick={() => setActionTarget(null)} className="text-[#B9AD9D] hover:text-[#F8F4EE]">
                <X size={16} />
              </button>
            </div>

            <div className="p-3.5 rounded-sm bg-[#11100E] border border-[#3B3027] text-xs space-y-1.5">
              <div className="flex justify-between text-[#B9AD9D]">
                <span>Order:</span> <span className="text-[#F8F4EE] font-medium">{actionTarget.order_number}</span>
              </div>
              <div className="flex justify-between text-[#B9AD9D]">
                <span>Refund Amount:</span>{' '}
                <span className="text-[#DCC7A1] font-medium font-mono">{formatINR(actionTarget.amount)}</span>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <LuxurySelect
                label="Status Action"
                value={actionType}
                onChange={(e: any) => setActionType(e.target.value)}
              >
                <option value="APPROVE">APPROVE (Authorize disbursement)</option>
                <option value="PROCESS">PROCESS (Mark in banking queue)</option>
                <option value="COMPLETE">COMPLETE (Disbursed with Bank Reference)</option>
                <option value="REJECT">REJECT (Decline request)</option>
              </LuxurySelect>

              {actionType === 'COMPLETE' && (
                <LuxuryInput
                  label="Bank Reference / UTR Number *"
                  type="text"
                  placeholder="e.g. NEFT/IMPS UTR from corporate bank portal"
                  value={refundRef}
                  onChange={(e) => setRefundRef(e.target.value)}
                  className="font-mono"
                  required
                />
              )}

              <LuxuryTextarea
                label="Audit Trail Notes"
                rows={2}
                placeholder="Review notes or approval authority..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />

              {(actionType === 'APPROVE' || actionType === 'COMPLETE') && (
                <LuxuryInput
                  label="Confirm Admin Password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password to authorize this refund decision"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#3B3027]">
              <LuxuryButton variant="subtle" size="sm" onClick={() => setActionTarget(null)}>
                Cancel
              </LuxuryButton>
              <LuxuryButton
                variant="primary"
                size="sm"
                disabled={submitting}
                onClick={handleExecuteAction}
              >
                {submitting ? 'Updating...' : 'Commit Decision'}
              </LuxuryButton>
            </div>
          </TextureCard>
        </div>
      )}
    </div>
  );
};
