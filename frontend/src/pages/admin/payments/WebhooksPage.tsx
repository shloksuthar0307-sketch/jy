import React, { useEffect, useState } from 'react';
import { paymentAdminApi } from '../../../services/paymentAdminApi';
import { WebhookDeliveryItem } from '../../../types/paymentAdmin';
import { TextureCard, LuxuryButton, luxuryInputClassName } from '../../../components/cult';
import {
  Webhook,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RotateCcw,
  Search,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  ShieldAlert,
  X,
} from 'lucide-react';

export const WebhooksPage: React.FC = () => {
  const [webhooks, setWebhooks] = useState<WebhookDeliveryItem[]>([]);
  const [metrics, setMetrics] = useState<any>(null);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [eventFilter, setEventFilter] = useState('');
  const [signatureFilter, setSignatureFilter] = useState<string>('');
  const [processedFilter, setProcessedFilter] = useState<string>('');

  const [selectedWebhook, setSelectedWebhook] = useState<WebhookDeliveryItem | null>(null);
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
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl text-[#F8F4EE] font-normal">
          Webhook Telemetry &amp; Monitoring
        </h1>
        <p className="text-xs text-[#B9AD9D] mt-0.5 font-light">
          Server-to-server gateway deliveries, HMAC cryptographic validation, and replay attack defenses.
        </p>
      </div>

      {actionSuccessMsg && (
        <div className="p-3.5 rounded-sm bg-[#1C1916] border border-[#DCC7A1]/50 text-[#DCC7A1] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} />
            <span>{actionSuccessMsg}</span>
          </div>
          <button onClick={() => setActionSuccessMsg(null)} className="hover:text-[#F8F4EE]">
            <X size={14} />
          </button>
        </div>
      )}

      {actionErrorMsg && (
        <div className="p-3.5 rounded-sm bg-[#6F4E37]/25 border border-[#6F4E37] text-[#F8F4EE] text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="text-[#DCC7A1]" />
            <span>{actionErrorMsg}</span>
          </div>
          <button onClick={() => setActionErrorMsg(null)} className="hover:text-[#E7D5B5]">
            <X size={14} />
          </button>
        </div>
      )}

      {metrics && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <TextureCard className="p-4">
            <div className="text-[10px] font-medium text-[#B9AD9D] uppercase tracking-wider flex items-center justify-between">
              <span>Total Deliveries</span>
              <Webhook size={15} className="text-[#DCC7A1]" />
            </div>
            <div className="text-2xl font-serif text-[#F8F4EE] mt-1.5">{metrics.total_webhooks}</div>
            <div className="text-[10px] text-[#B9AD9D] mt-0.5">All received payloads</div>
          </TextureCard>

          <TextureCard className="p-4">
            <div className="text-[10px] font-medium text-[#B9AD9D] uppercase tracking-wider flex items-center justify-between">
              <span>Verified Signatures</span>
              <ShieldCheck size={15} className="text-[#DCC7A1]" />
            </div>
            <div className="text-2xl font-serif text-[#DCC7A1] mt-1.5">{metrics.verified_webhooks}</div>
            <div className="text-[10px] text-[#B9AD9D] mt-0.5">HMAC-SHA256 authenticated</div>
          </TextureCard>

          <TextureCard className="p-4">
            <div className="text-[10px] font-medium text-[#B9AD9D] uppercase tracking-wider flex items-center justify-between">
              <span>Signature Failures</span>
              <ShieldAlert size={15} className="text-[#6F4E37]" />
            </div>
            <div className="text-2xl font-serif text-[#E7D5B5] mt-1.5">{metrics.unverified_webhooks}</div>
            <div className="text-[10px] text-[#B9AD9D] mt-0.5">Rejected unauthorized</div>
          </TextureCard>

          <TextureCard className="p-4">
            <div className="text-[10px] font-medium text-[#B9AD9D] uppercase tracking-wider flex items-center justify-between">
              <span>Failed / Unprocessed</span>
              <AlertTriangle size={15} className="text-[#DCC7A1]" />
            </div>
            <div className="text-2xl font-serif text-[#DCC7A1] mt-1.5">{metrics.failed_events}</div>
            <div className="text-[10px] text-[#B9AD9D] mt-0.5">Eligible for safe retry</div>
          </TextureCard>
        </div>
      )}

      <TextureCard className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <form onSubmit={handleSearchSubmit} className="flex-1 max-w-md relative">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#B9AD9D]" />
          <input
            type="text"
            placeholder="Search by Delivery ID, Order #, or Payment ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={`${luxuryInputClassName} pl-10`}
          />
        </form>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={eventFilter}
            onChange={(e) => {
              setEventFilter(e.target.value);
              setPage(1);
            }}
            className={`${luxuryInputClassName} w-auto min-w-[160px]`}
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
            className={`${luxuryInputClassName} w-auto min-w-[165px]`}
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
            className="px-2.5 py-1.5 text-[#B9AD9D] hover:text-[#F8F4EE]"
          >
            Reset
          </button>
        </div>
      </TextureCard>

      <TextureCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#3B3027] bg-[#11100E] text-[#DCC7A1] font-medium tracking-[0.15em] uppercase text-[10px]">
                <th className="py-3.5 px-4">Event Type</th>
                <th className="py-3.5 px-4">Delivery ID</th>
                <th className="py-3.5 px-4">Order / Payment ID</th>
                <th className="py-3.5 px-4">Signature Status</th>
                <th className="py-3.5 px-4">Processing State</th>
                <th className="py-3.5 px-4">Retries</th>
                <th className="py-3.5 px-4">Received At</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#3B3027]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#B9AD9D]">
                    Loading webhook telemetry...
                  </td>
                </tr>
              ) : webhooks.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#B9AD9D]">
                    No webhook deliveries found matching criteria.
                  </td>
                </tr>
              ) : (
                webhooks.map((wh) => (
                  <tr key={wh.id} className="hover:bg-[#11100E]/50 transition-colors">
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-sm text-[10px] font-mono border ${
                          wh.event === 'RECONCILED'
                            ? 'bg-[#DCC7A1]/15 text-[#DCC7A1] border-[#DCC7A1]/40'
                            : 'bg-[#11100E] text-[#F8F4EE] border-[#3B3027]'
                        }`}
                      >
                        {wh.event}
                      </span>
                    </td>

                    <td className="py-3 px-4 font-mono text-[11px] text-[#F8F4EE]">{wh.delivery_id}</td>

                    <td className="py-3 px-4">
                      <div className="font-medium text-[#F8F4EE]">{wh.order_id || '—'}</div>
                      <div className="text-[10px] font-mono text-[#B9AD9D]/70">{wh.payment_id}</div>
                    </td>

                    <td className="py-3 px-4">
                      {wh.signature_verified ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#DCC7A1] bg-[#DCC7A1]/10 px-2 py-0.5 rounded-sm border border-[#DCC7A1]/30">
                          <CheckCircle2 size={11} /> Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#E7D5B5] bg-[#6F4E37]/25 px-2 py-0.5 rounded-sm border border-[#6F4E37]">
                          <XCircle size={11} /> Invalid Signature
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4">
                      {wh.processed ? (
                        <span className="text-[10px] font-mono text-[#F8F4EE]">Processed</span>
                      ) : (
                        <span className="text-[10px] font-mono text-[#DCC7A1] font-medium">
                          Pending Retry
                        </span>
                      )}
                      {wh.error_message && (
                        <div className="text-[10px] text-[#E7D5B5] truncate max-w-[150px]">
                          {wh.error_message}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 font-mono text-[#B9AD9D] text-[11px]">{wh.retry_count}</td>

                    <td className="py-3 px-4 text-[#B9AD9D] text-[11px] whitespace-nowrap">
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
                        className="px-2.5 py-1 rounded-sm bg-[#11100E] border border-[#3B3027] hover:border-[#DCC7A1] text-[#F8F4EE] text-xs font-medium"
                      >
                        Inspect
                      </button>

                      {wh.signature_verified && (
                        <button
                          onClick={() => setRetryTarget(wh)}
                          className="px-2.5 py-1 rounded-sm bg-[#11100E] hover:border-[#DCC7A1] text-[#DCC7A1] text-xs font-medium border border-[#6F4E37]"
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

        <div className="p-4 border-t border-[#3B3027] bg-[#11100E]/60 flex items-center justify-between text-xs text-[#B9AD9D]">
          <div>
            Showing <span className="text-[#F8F4EE] font-medium">{webhooks.length}</span> of{' '}
            <span className="text-[#F8F4EE] font-medium">{totalCount}</span> webhook deliveries
          </div>

          <div className="flex items-center gap-1">
            <button
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
              className="p-1.5 rounded-sm bg-[#1C1916] border border-[#3B3027] text-[#F8F4EE] hover:border-[#DCC7A1] disabled:opacity-40"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="px-2">
              Page {page} of {totalPages || 1}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
              className="p-1.5 rounded-sm bg-[#1C1916] border border-[#3B3027] text-[#F8F4EE] hover:border-[#DCC7A1] disabled:opacity-40"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </TextureCard>

      {/* Inspect Modal */}
      {selectedWebhook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#11100E]/85 backdrop-blur-sm p-4">
          <TextureCard className="w-full max-w-2xl flex flex-col overflow-hidden max-h-[90vh]">
            <div className="p-5 border-b border-[#3B3027] flex items-center justify-between bg-[#11100E]">
              <div className="flex items-center gap-2">
                <Webhook size={18} className="text-[#DCC7A1]" />
                <h3 className="font-serif text-lg text-[#F8F4EE]">
                  Webhook Payload: {selectedWebhook.delivery_id}
                </h3>
              </div>
              <button onClick={() => setSelectedWebhook(null)} className="text-[#B9AD9D] hover:text-[#F8F4EE]">
                <X size={18} />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs font-mono">
              <div className="grid grid-cols-2 gap-3 text-[#F8F4EE]">
                <div>
                  <span className="text-[#B9AD9D]">Event:</span> {selectedWebhook.event}
                </div>
                <div>
                  <span className="text-[#B9AD9D]">Signature:</span>{' '}
                  {selectedWebhook.signature_verified ? 'Verified (Valid HMAC)' : 'FAILED SIGNATURE'}
                </div>
                <div>
                  <span className="text-[#B9AD9D]">Order ID:</span> {selectedWebhook.order_id || 'N/A'}
                </div>
                <div>
                  <span className="text-[#B9AD9D]">Received:</span> {selectedWebhook.received_at}
                </div>
              </div>

              <div>
                <div className="text-[#B9AD9D] mb-1.5 font-sans text-xs font-medium">Raw JSON Payload:</div>
                <pre className="p-4 rounded-sm bg-[#11100E] border border-[#3B3027] text-[#DCC7A1] overflow-x-auto text-[11px] leading-relaxed">
                  {JSON.stringify(selectedWebhook.payload, null, 2)}
                </pre>
              </div>
            </div>

            <div className="p-4 border-t border-[#3B3027] bg-[#11100E] flex items-center justify-end">
              <LuxuryButton variant="subtle" size="sm" onClick={() => setSelectedWebhook(null)}>
                Close
              </LuxuryButton>
            </div>
          </TextureCard>
        </div>
      )}

      {/* Safe Retry Dialog */}
      {retryTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#11100E]/85 backdrop-blur-sm p-4">
          <TextureCard className="w-full max-w-md p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-sm bg-[#11100E] text-[#DCC7A1] border border-[#3B3027] flex items-center justify-center">
                <RotateCcw size={18} />
              </div>
              <div>
                <h3 className="font-serif text-lg text-[#F8F4EE]">Execute Idempotent Webhook Retry</h3>
                <p className="text-[11px] text-[#B9AD9D]">Delivery ID: {retryTarget.delivery_id}</p>
              </div>
            </div>

            <p className="text-xs text-[#B9AD9D] leading-relaxed font-light">
              This action will re-evaluate order status and bank reconciliation rules for{' '}
              <span className="font-medium text-[#F8F4EE]">{retryTarget.order_id}</span> without bypassing signature checks.
            </p>

            <div className="space-y-1.5">
              <label className="text-[11px] uppercase tracking-[0.16em] text-[#B9AD9D] font-medium block">
                Audit Reason (Required)
              </label>
              <input
                type="text"
                placeholder="e.g. Gateway callback missed order confirmation"
                value={retryReason}
                onChange={(e) => setRetryReason(e.target.value)}
                className={luxuryInputClassName}
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <LuxuryButton
                variant="subtle"
                size="sm"
                onClick={() => {
                  setRetryTarget(null);
                  setRetryReason('');
                }}
              >
                Cancel
              </LuxuryButton>
              <LuxuryButton
                variant="primary"
                size="sm"
                disabled={retrying}
                onClick={handleExecuteRetry}
              >
                {retrying ? 'Retrying...' : 'Confirm Safe Retry'}
              </LuxuryButton>
            </div>
          </TextureCard>
        </div>
      )}
    </div>
  );
};
