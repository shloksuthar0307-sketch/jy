import React, { useEffect, useState } from 'react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { WebhookDeliveryItem } from '../../../types/paymentAdmin';
import {
  Webhook,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RotateCcw,
  Search,
  Filter,
  RefreshCw,
  Copy,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  ShieldAlert,
  Layers,
  X,
  Clock
} from 'lucide-react';

export const WebhooksPage: React.FC = () => {
  const [webhooks, setWebhooks] = useState<WebhookDeliveryItem[]>([]);
  const [metrics, setMetrics] = useState<any>(null);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [eventFilter, setEventFilter] = useState('');
  const [signatureFilter, setSignatureFilter] = useState<string>('');
  const [processedFilter, setProcessedFilter] = useState<string>('');

  // Selected for Inspect modal
  const [selectedWebhook, setSelectedWebhook] = useState<WebhookDeliveryItem | null>(null);

  // Retry modal
  const [retryTarget, setRetryTarget] = useState<WebhookDeliveryItem | null>(null);
  const [retryReason, setRetryReason] = useState('');
  const [retrying, setRetrying] = useState(false);
  const [actionSuccessMsg, setActionSuccessMsg] = useState<string | null>(null);
  const [actionErrorMsg, setActionErrorMsg] = useState<string | null>(null);

  const fetchWebhooks = async () => {
    setLoading(true);
    try {
      const res = await paymentAdminApi.getWebhooks({
        search: search || undefined,
        event: eventFilter || undefined,
        signature_verified: signatureFilter !== '' ? signatureFilter === 'true' : undefined,
        processed: processedFilter !== '' ? processedFilter === 'true' : undefined,
        page,
        page_size: pageSize,
      });
      setWebhooks(res.data.results);
      setMetrics(res.data.metrics);
      setTotalCount(res.data.count);
      setTotalPages(res.data.total_pages);
    } catch (err) {
      console.error('Failed to load webhooks:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWebhooks();
  }, [page, pageSize, eventFilter, signatureFilter, processedFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchWebhooks();
  };

  const handleExecuteRetry = async () => {
    if (!retryTarget) return;
    setRetrying(true);
    setActionSuccessMsg(null);
    setActionErrorMsg(null);

    try {
      await paymentAdminApi.retryWebhook(retryTarget.delivery_id, retryReason);
      setActionSuccessMsg(`Delivery ${retryTarget.delivery_id} successfully reprocessed.`);
      setRetryTarget(null);
      setRetryReason('');
      fetchWebhooks();
    } catch (err: any) {
      setActionErrorMsg(err?.response?.data?.error || 'Failed to retry webhook.');
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Title */}
      <div>
        <h1 className="text-xl font-bold text-white tracking-tight">Webhook Telemetry & Monitoring</h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Server-to-server gateway deliveries, HMAC cryptographic validation, and replay attack defenses.
        </p>
      </div>

      {actionSuccessMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} />
            <span>{actionSuccessMsg}</span>
          </div>
          <button onClick={() => setActionSuccessMsg(null)} className="text-emerald-400 hover:text-white">
            <X size={14} />
          </button>
        </div>
      )}

      {actionErrorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} />
            <span>{actionErrorMsg}</span>
          </div>
          <button onClick={() => setActionErrorMsg(null)} className="text-rose-400 hover:text-white">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Metrics Row */}
      {metrics && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800">
            <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider flex items-center justify-between">
              <span>Total Deliveries</span>
              <Webhook size={16} className="text-blue-400" />
            </div>
            <div className="text-xl font-bold text-white mt-1">{metrics.total_webhooks}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">All received payloads</div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800">
            <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider flex items-center justify-between">
              <span>Verified Signatures</span>
              <ShieldCheck size={16} className="text-emerald-400" />
            </div>
            <div className="text-xl font-bold text-emerald-400 mt-1">{metrics.verified_webhooks}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">HMAC-SHA256 authenticated</div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800">
            <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider flex items-center justify-between">
              <span>Signature Failures</span>
              <ShieldAlert size={16} className="text-rose-400" />
            </div>
            <div className="text-xl font-bold text-rose-400 mt-1">{metrics.unverified_webhooks}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Rejected unauthorized</div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800">
            <div className="text-[11px] font-medium text-slate-400 uppercase tracking-wider flex items-center justify-between">
              <span>Failed / Unprocessed</span>
              <AlertTriangle size={16} className="text-yellow-400" />
            </div>
            <div className="text-xl font-bold text-yellow-400 mt-1">{metrics.failed_events}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Eligible for safe retry</div>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <form onSubmit={handleSearchSubmit} className="flex-1 max-w-md relative">
          <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search by Delivery ID, Order #, or Payment ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 placeholder-slate-500 text-xs focus:outline-none"
          />
        </form>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={eventFilter}
            onChange={(e) => {
              setEventFilter(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 text-xs focus:outline-none"
          >
            <option value="">All Events</option>
            <option value="RECONCILED">RECONCILED</option>
            <option value="OBSERVED_SUCCESS">OBSERVED_SUCCESS</option>
            <option value="FAILED">FAILED</option>
            <option value="EXPIRED">EXPIRED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>

          <select
            value={signatureFilter}
            onChange={(e) => {
              setSignatureFilter(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 text-xs focus:outline-none"
          >
            <option value="">All Signatures</option>
            <option value="true">Verified Only</option>
            <option value="false">Unverified / Invalid</option>
          </select>

          <button
            onClick={() => {
              setSearch('');
              setEventFilter('');
              setSignatureFilter('');
              setProcessedFilter('');
              setPage(1);
            }}
            className="px-2.5 py-1.5 text-slate-400 hover:text-white"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Webhook Deliveries Table */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold tracking-wider uppercase text-[11px]">
                <th className="py-3 px-4">Event Type</th>
                <th className="py-3 px-4">Delivery ID</th>
                <th className="py-3 px-4">Order / Payment ID</th>
                <th className="py-3 px-4">Signature Status</th>
                <th className="py-3 px-4">Processing State</th>
                <th className="py-3 px-4">Retries</th>
                <th className="py-3 px-4">Received At</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                      <span>Loading webhook telemetry...</span>
                    </div>
                  </td>
                </tr>
              ) : webhooks.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    No webhook deliveries found matching criteria.
                  </td>
                </tr>
              ) : (
                webhooks.map((wh) => (
                  <tr key={wh.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                          wh.event === 'RECONCILED'
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : wh.event === 'OBSERVED_SUCCESS'
                            ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {wh.event}
                      </span>
                    </td>

                    <td className="py-3 px-4 font-mono text-[11px] text-slate-300">
                      {wh.delivery_id}
                    </td>

                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-200">{wh.order_id || '—'}</div>
                      <div className="text-[10px] font-mono text-slate-500">{wh.payment_id}</div>
                    </td>

                    <td className="py-3 px-4">
                      {wh.signature_verified ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                          <CheckCircle2 size={11} /> Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">
                          <XCircle size={11} /> Invalid Signature
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      {wh.processed ? (
                        <span className="text-[10px] font-mono text-slate-300">Processed</span>
                      ) : (
                        <span className="text-[10px] font-mono text-yellow-400 font-semibold">Pending Retry</span>
                      )}
                      {wh.error_message && (
                        <div className="text-[10px] text-rose-400 truncate max-w-[150px]">
                          {wh.error_message}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 font-mono text-slate-400 text-[11px]">
                      {wh.retry_count}
                    </td>

                    <td className="py-3 px-4 text-slate-400 text-[11px] whitespace-nowrap">
                      {new Date(wh.received_at).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>

                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        onClick={() => setSelectedWebhook(wh)}
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium"
                      >
                        Inspect
                      </button>

                      {wh.signature_verified && (
                        <button
                          onClick={() => setRetryTarget(wh)}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-emerald-600/30 text-emerald-400 text-xs font-medium border border-slate-700"
                        >
                          Safe Retry
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/40 flex items-center justify-between text-xs text-slate-400">
          <div>
            Showing <span className="text-slate-200 font-semibold">{webhooks.length}</span> of{' '}
            <span className="text-slate-200 font-semibold">{totalCount}</span> webhook deliveries
          </div>

          <div className="flex items-center gap-1">
            <button
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
              className="p-1.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-40"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="px-2">Page {page} of {totalPages || 1}</span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
              className="p-1.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-40"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Inspect Webhook Payload Modal */}
      {selectedWebhook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden max-h-[90vh]">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950">
              <div className="flex items-center gap-2">
                <Webhook size={18} className="text-emerald-400" />
                <h3 className="text-sm font-bold text-white">
                  Webhook Payload: {selectedWebhook.delivery_id}
                </h3>
              </div>
              <button onClick={() => setSelectedWebhook(null)} className="text-slate-400 hover:text-white">
                <X size={18} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs font-mono">
              <div className="grid grid-cols-2 gap-3 text-slate-300">
                <div>
                  <span className="text-slate-500">Event:</span> {selectedWebhook.event}
                </div>
                <div>
                  <span className="text-slate-500">Signature:</span>{' '}
                  {selectedWebhook.signature_verified ? 'Verified (Valid HMAC)' : 'FAILED SIGNATURE'}
                </div>
                <div>
                  <span className="text-slate-500">Order ID:</span> {selectedWebhook.order_id || 'N/A'}
                </div>
                <div>
                  <span className="text-slate-500">Received:</span> {selectedWebhook.received_at}
                </div>
              </div>

              <div>
                <div className="text-slate-400 mb-1 font-sans text-xs font-semibold">Raw JSON Payload:</div>
                <pre className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-emerald-400 overflow-x-auto text-[11px] leading-relaxed">
                  {JSON.stringify(selectedWebhook.payload, null, 2)}
                </pre>
              </div>
            </div>

            <div className="p-4 border-t border-slate-800 bg-slate-950 flex items-center justify-end">
              <button
                onClick={() => setSelectedWebhook(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Safe Retry Confirmation Dialog */}
      {retryTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 flex items-center justify-center">
                <RotateCcw size={20} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Execute Idempotent Webhook Retry</h3>
                <p className="text-[11px] text-slate-400">Delivery ID: {retryTarget.delivery_id}</p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              This action will re-evaluate order status and bank reconciliation rules for{' '}
              <span className="font-semibold text-white">{retryTarget.order_id}</span> without bypassing signature
              checks.
            </p>

            <div className="space-y-1.5">
              <label className="text-xs text-slate-400 font-medium">Audit Reason (Required)</label>
              <input
                type="text"
                placeholder="e.g. Gateway callback missed order confirmation"
                value={retryReason}
                onChange={(e) => setRetryReason(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => {
                  setRetryTarget(null);
                  setRetryReason('');
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
              >
                Cancel
              </button>
              <button
                disabled={retrying}
                onClick={handleExecuteRetry}
                className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium disabled:opacity-50"
              >
                {retrying ? 'Retrying...' : 'Confirm Safe Retry'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
