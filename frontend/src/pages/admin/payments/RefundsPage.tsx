import React, { useEffect, useState } from 'react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { RefundRecordItem, PaymentTransaction } from '../../../types/paymentAdmin';
import {
  RotateCcw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Search,
  Filter,
  Plus,
  ShieldCheck,
  Clock,
  X,
  IndianRupee,
  Layers,
  Info
} from 'lucide-react';

export const RefundsPage: React.FC = () => {
  const [refunds, setRefunds] = useState<RefundRecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  // New Refund Request Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newPaymentId, setNewPaymentId] = useState('');
  const [newAmount, setNewAmount] = useState('');
  const [newReason, setNewReason] = useState('');
  const [creating, setCreating] = useState(false);

  // Action Dialog (Approve, Reject, Complete)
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
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Refund Management Ledger</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Audit-tracked manual reconciliation & disbursement workflow for Jyoti Engineering payments.
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-colors"
        >
          <Plus size={14} />
          <span>New Refund Request</span>
        </button>
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="hover:text-white">
            <X size={14} />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="hover:text-white">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Official Architecture Notice */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 text-xs flex items-start gap-3">
        <Info size={18} className="text-emerald-400 shrink-0 mt-0.5" />
        <div className="text-slate-300 space-y-1">
          <div className="font-semibold text-white">Manual Reconciliation & Audit Trail Rule</div>
          <p className="text-slate-400 text-[11px] leading-relaxed">
            Because YouPI-PG operates as an open-source sovereign UPI observer without automated bank debit capabilities,
            all customer refunds must follow this documented audit-trailed workflow: Request → Review → Approval → Bank NEFT Disbursement → Reference Capture.
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <form onSubmit={handleSearchSubmit} className="flex-1 max-w-md relative">
          <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search by Order #, Reference, or Reason..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 placeholder-slate-500 text-xs focus:outline-none"
          />
        </form>

        <div className="flex items-center gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 text-xs focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="REQUESTED">REQUESTED</option>
            <option value="UNDER_REVIEW">UNDER_REVIEW</option>
            <option value="APPROVED">APPROVED</option>
            <option value="PROCESSING">PROCESSING</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="REJECTED">REJECTED</option>
          </select>
        </div>
      </div>

      {/* Refunds Table */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold tracking-wider uppercase text-[11px]">
                <th className="py-3 px-4">Order / Refund ID</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Refund Amount</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Bank Reference</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4">Requested Date</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Loading refund records...
                  </td>
                </tr>
              ) : refunds.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    No refund requests found.
                  </td>
                </tr>
              ) : (
                refunds.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-100">{r.order_number}</div>
                      <div className="text-[10px] font-mono text-slate-500 truncate max-w-[120px]">{r.id}</div>
                    </td>

                    <td className="py-3 px-4 text-slate-300">
                      {r.customer_email}
                    </td>

                    <td className="py-3 px-4 font-mono font-bold text-rose-300">
                      {formatINR(r.amount)}
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                          r.status === 'COMPLETED'
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : r.status === 'REJECTED'
                            ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                            : r.status === 'APPROVED'
                            ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                            : 'bg-yellow-500/15 text-yellow-400 border border-yellow-500/30'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>

                    <td className="py-3 px-4 font-mono text-[11px] text-slate-300">
                      {r.refund_reference || <span className="text-slate-600">—</span>}
                    </td>

                    <td className="py-3 px-4 text-slate-400 max-w-[180px] truncate" title={r.reason}>
                      {r.reason}
                    </td>

                    <td className="py-3 px-4 text-slate-400 text-[11px] whitespace-nowrap">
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
                          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-emerald-400 text-xs font-medium border border-slate-700"
                        >
                          Review & Action
                        </button>
                      ) : (
                        <span className="text-[10px] font-mono text-slate-500">Archived</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Refund Request Dialog */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <RotateCcw size={16} className="text-emerald-400" />
                <span>Initialize Refund Request</span>
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-white">
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateRefund} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-medium block mb-1">
                  Payment / Transaction ID <span className="text-emerald-400">*</span>
                </label>
                <input
                  type="text"
                  placeholder="UUID or Gateway Payment ID"
                  value={newPaymentId}
                  onChange={(e) => setNewPaymentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 font-mono"
                  required
                />
              </div>

              <div>
                <label className="text-slate-300 font-medium block mb-1">
                  Refund Amount (INR) <span className="text-emerald-400">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="e.g. 500.00"
                  value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 font-mono"
                  required
                />
              </div>

              <div>
                <label className="text-slate-300 font-medium block mb-1">
                  Refund Justification / Reason <span className="text-emerald-400">*</span>
                </label>
                <textarea
                  rows={3}
                  placeholder="Detailed reasoning for refund request..."
                  value={newReason}
                  onChange={(e) => setNewReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium disabled:opacity-50"
                >
                  {creating ? 'Submitting...' : 'Queue Refund'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Action Dialog (Approve, Reject, Complete) */}
      {actionTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white">Execute Refund Decision</h3>
              <button onClick={() => setActionTarget(null)} className="text-slate-400 hover:text-white">
                <X size={16} />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs space-y-1">
              <div className="flex justify-between text-slate-400">
                <span>Order:</span> <span className="text-white font-medium">{actionTarget.order_number}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Refund Amount:</span>{' '}
                <span className="text-rose-300 font-bold font-mono">{formatINR(actionTarget.amount)}</span>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-medium block mb-1">Status Action</label>
                <select
                  value={actionType}
                  onChange={(e: any) => setActionType(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
                >
                  <option value="APPROVE">APPROVE (Authorize disbursement)</option>
                  <option value="PROCESS">PROCESS (Mark in banking queue)</option>
                  <option value="COMPLETE">COMPLETE (Disbursed with Bank Reference)</option>
                  <option value="REJECT">REJECT (Decline request)</option>
                </select>
              </div>

              {actionType === 'COMPLETE' && (
                <div>
                  <label className="text-slate-300 font-medium block mb-1">
                    Bank Reference / UTR Number <span className="text-emerald-400">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. NEFT/IMPS UTR from corporate bank portal"
                    value={refundRef}
                    onChange={(e) => setRefundRef(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 font-mono"
                    required
                  />
                </div>
              )}

              <div>
                <label className="text-slate-300 font-medium block mb-1">Audit Trail Notes</label>
                <textarea
                  rows={2}
                  placeholder="Review notes or approval authority..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
                />
              </div>

              {(actionType === 'APPROVE' || actionType === 'COMPLETE') && (
                <div>
                  <label className="text-slate-300 font-medium block mb-1">
                    Confirm Admin Password
                  </label>
                  <input
                    type="password"
                    autoComplete="current-password"
                    placeholder="Enter your password to authorize this refund decision"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                onClick={() => setActionTarget(null)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
              >
                Cancel
              </button>
              <button
                disabled={submitting}
                onClick={handleExecuteAction}
                className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium disabled:opacity-50"
              >
                {submitting ? 'Updating...' : 'Commit Decision'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
