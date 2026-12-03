import React, { useEffect, useState } from 'react';
import { paymentAdminApi, downloadCsvExport } from '../../../services/paymentAdminApi';
import { PaymentTransaction, PaymentTransactionDetail } from '../../../types/paymentAdmin';
import { TextureCard, LuxuryButton, luxuryInputClassName } from '../../../components/cult';
import { Search, Download, ArrowUpDown, ChevronLeft, ChevronRight, X } from 'lucide-react';

interface TransactionsPageProps {
  initialTransactionId?: string | null;
  onClearInitialId?: () => void;
}

export const TransactionsPage: React.FC<TransactionsPageProps> = ({
  initialTransactionId,
  onClearInitialId,
}) => {
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [provider, setProvider] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [settlementFilter, setSettlementFilter] = useState('');
  const [sortBy, setSortBy] = useState('-created_at');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [selectedTx, setSelectedTx] = useState<PaymentTransactionDetail | null>(null);
  const [, setLoadingDetail] = useState(false);

  const fetchTransactions = async () => {
    setLoading(true);
    try {
      const res = await paymentAdminApi.getTransactions({
        search: search || undefined,
        provider: provider || undefined,
        status: statusFilter || undefined,
        settlement_status: settlementFilter || undefined,
        sort_by: sortBy,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        page,
        page_size: pageSize,
      });
      setTransactions(res.data.results);
      setTotalCount(res.data.count);
      setTotalPages(res.data.total_pages);
    } catch (err) {
      console.error('Failed to load transactions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, [page, pageSize, sortBy, provider, statusFilter, settlementFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchTransactions();
  };

  const handleResetFilters = () => {
    setSearch('');
    setProvider('');
    setStatusFilter('');
    setSettlementFilter('');
    setSortBy('-created_at');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const handleOpenDetail = async (txId: string) => {
    setLoadingDetail(true);
    try {
      const res = await paymentAdminApi.getTransactionDetail(txId);
      setSelectedTx(res.data);
    } catch {
      alert('Failed to load transaction details.');
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    if (initialTransactionId) {
      handleOpenDetail(initialTransactionId);
      onClearInitialId?.();
    }
  }, [initialTransactionId]);

  const handleExport = async (_type: 'csv') => {
    try {
      await downloadCsvExport(
        '/admin/payments/transactions/',
        {
          search: search || undefined,
          provider: provider || undefined,
          status: statusFilter || undefined,
          settlement_status: settlementFilter || undefined,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
        },
        'transactions.csv'
      );
    } catch (err) {
      console.error('Failed to export transactions CSV:', err);
      alert('Failed to export transactions CSV.');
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
            Payment Transactions
          </h1>
          <p className="text-xs text-[#B9AD9D] mt-0.5 font-light">
            Complete transaction ledger across UPI Sovereign Gateway and Cash on Delivery.
          </p>
        </div>

        <LuxuryButton variant="subtle" size="sm" onClick={() => handleExport('csv')}>
          <Download size={14} />
          <span>Export CSV / Excel</span>
        </LuxuryButton>
      </div>

      {/* Advanced Filter Toolbar */}
      <TextureCard className="p-4 sm:p-5 space-y-3">
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="relative md:col-span-2">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#B9AD9D]" />
            <input
              type="text"
              placeholder="Search by Transaction ID, Order #, Customer, UTR..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={`${luxuryInputClassName} pl-10`}
            />
          </div>

          <select
            value={provider}
            onChange={(e) => {
              setProvider(e.target.value);
              setPage(1);
            }}
            className={luxuryInputClassName}
          >
            <option value="">All Providers</option>
            <option value="YOUPI_UPI">YouPI UPI Sovereign</option>
            <option value="COD">Cash on Delivery (COD)</option>
            <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className={luxuryInputClassName}
          >
            <option value="">All Statuses</option>
            <option value="SUCCESS">SUCCESS (Settled)</option>
            <option value="INITIATED">INITIATED</option>
            <option value="PENDING_VERIFICATION">PENDING_VERIFICATION</option>
            <option value="OBSERVED_SUCCESS">OBSERVED_SUCCESS</option>
            <option value="FAILED">FAILED</option>
            <option value="EXPIRED">EXPIRED</option>
            <option value="CANCELLED">CANCELLED</option>
            <option value="REFUNDED">REFUNDED</option>
          </select>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#3B3027] text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-[#B9AD9D] text-[11px]">Settlement:</span>
              <select
                value={settlementFilter}
                onChange={(e) => {
                  setSettlementFilter(e.target.value);
                  setPage(1);
                }}
                className="bg-[#11100E] border border-[#3B3027] text-[#F8F4EE] px-2.5 py-1 rounded-sm text-xs focus:outline-none focus:border-[#DCC7A1]"
              >
                <option value="">All States</option>
                <option value="RECONCILED">RECONCILED</option>
                <option value="UNSETTLED">UNSETTLED</option>
                <option value="NOT_RECONCILED">NOT_RECONCILED</option>
                <option value="TAMPERING_DETECTED">TAMPERING_DETECTED</option>
                <option value="MANUAL_REVIEW">MANUAL_REVIEW</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[#B9AD9D] text-[11px]">Date:</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="bg-[#11100E] border border-[#3B3027] text-[#F8F4EE] px-2 py-1 rounded-sm text-xs"
              />
              <span className="text-[#B9AD9D]">to</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="bg-[#11100E] border border-[#3B3027] text-[#F8F4EE] px-2 py-1 rounded-sm text-xs"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <ArrowUpDown size={13} className="text-[#B9AD9D]" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-[#11100E] border border-[#3B3027] text-[#F8F4EE] px-2.5 py-1 rounded-sm text-xs focus:outline-none focus:border-[#DCC7A1]"
              >
                <option value="-created_at">Date: Newest First</option>
                <option value="created_at">Date: Oldest First</option>
                <option value="-amount">Amount: High to Low</option>
                <option value="amount">Amount: Low to High</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <LuxuryButton variant="primary" size="sm" onClick={handleSearchSubmit} className="py-1.5 px-3">
              Apply Filter
            </LuxuryButton>
            <button
              onClick={handleResetFilters}
              className="px-2.5 py-1 text-[#B9AD9D] hover:text-[#F8F4EE] transition-colors"
            >
              Reset
            </button>
          </div>
        </div>
      </TextureCard>

      {/* Transactions Data Table */}
      <TextureCard className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#3B3027] bg-[#11100E] text-[#DCC7A1] font-medium tracking-[0.15em] uppercase text-[10px]">
                <th className="py-3.5 px-4">Transaction / Order</th>
                <th className="py-3.5 px-4">Customer</th>
                <th className="py-3.5 px-4">Amount</th>
                <th className="py-3.5 px-4">Provider</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Settlement State</th>
                <th className="py-3.5 px-4">UTR / Bank Ref</th>
                <th className="py-3.5 px-4">Created Date</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#3B3027]">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[#B9AD9D]">
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-4 h-4 border-2 border-[#DCC7A1] border-t-transparent rounded-full animate-spin" />
                      <span>Loading transactions...</span>
                    </div>
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[#B9AD9D]">
                    No transactions match the selected filters.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-[#11100E]/50 transition-colors cursor-pointer group"
                    onClick={() => handleOpenDetail(tx.id)}
                  >
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#F8F4EE] group-hover:text-[#DCC7A1] transition-colors">
                        {tx.order_number}
                      </div>
                      <div className="text-[10px] font-mono text-[#B9AD9D]/70 truncate max-w-[120px]">
                        {tx.gateway_payment_id || tx.id}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="text-[#F8F4EE] font-medium truncate max-w-[150px]">
                        {tx.customer_name}
                      </div>
                      <div className="text-[11px] text-[#B9AD9D] truncate max-w-[150px]">
                        {tx.customer_email}
                      </div>
                    </td>

                    <td className="py-3 px-4 font-mono font-medium text-[#DCC7A1] whitespace-nowrap">
                      {formatINR(tx.amount)}
                    </td>

                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-sm text-[10px] font-mono bg-[#11100E] text-[#B9AD9D] border border-[#3B3027]">
                        {tx.provider}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-mono border ${
                          tx.status === 'SUCCESS'
                            ? 'bg-[#DCC7A1]/15 text-[#DCC7A1] border-[#DCC7A1]/40'
                            : tx.status === 'FAILED'
                            ? 'bg-[#6F4E37]/25 text-[#E7D5B5] border-[#6F4E37]'
                            : 'bg-[#11100E] text-[#B9AD9D] border-[#3B3027]'
                        }`}
                      >
                        {tx.status}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded-sm border ${
                          tx.settlement_state === 'RECONCILED'
                            ? 'bg-[#DCC7A1]/15 text-[#DCC7A1] border-[#DCC7A1]/40'
                            : tx.settlement_state === 'TAMPERING_DETECTED'
                            ? 'bg-[#6F4E37]/40 text-[#F8F4EE] border-[#6F4E37] font-semibold'
                            : 'bg-[#11100E] text-[#B9AD9D] border-[#3B3027]'
                        }`}
                      >
                        {tx.settlement_state}
                      </span>
                    </td>

                    <td className="py-3 px-4 font-mono text-[11px] text-[#F8F4EE]">
                      {tx.utr_number || tx.settlement_reference || (
                        <span className="text-[#B9AD9D]/50">—</span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-[#B9AD9D] text-[11px] whitespace-nowrap">
                      {new Date(tx.created_at).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>

                    <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => handleOpenDetail(tx.id)}
                        className="px-2.5 py-1 rounded-sm bg-[#11100E] border border-[#3B3027] hover:border-[#DCC7A1] text-[#F8F4EE] text-xs font-medium transition-colors"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-4 border-t border-[#3B3027] bg-[#11100E]/60 flex items-center justify-between text-xs text-[#B9AD9D]">
          <div>
            Showing <span className="text-[#F8F4EE] font-medium">{transactions.length}</span> of{' '}
            <span className="text-[#F8F4EE] font-medium">{totalCount}</span> transactions
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span>Per page:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="bg-[#1C1916] border border-[#3B3027] rounded-sm px-2 py-0.5 text-[#F8F4EE]"
              >
                <option value={15}>15</option>
                <option value={30}>30</option>
                <option value={50}>50</option>
              </select>
            </div>

            <div className="flex items-center gap-1">
              <button
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="p-1.5 rounded-sm bg-[#1C1916] border border-[#3B3027] text-[#F8F4EE] hover:border-[#DCC7A1] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="px-2">
                Page {page} of {totalPages || 1}
              </span>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
                className="p-1.5 rounded-sm bg-[#1C1916] border border-[#3B3027] text-[#F8F4EE] hover:border-[#DCC7A1] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </TextureCard>

      {/* Transaction Detail Slide-Over */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-[#11100E]/80 backdrop-blur-sm p-0 sm:p-4">
          <TextureCard className="w-full sm:max-w-2xl h-full sm:h-auto sm:max-h-[92vh] flex flex-col overflow-hidden">
            <div className="p-5 border-b border-[#3B3027] flex items-center justify-between bg-[#11100E]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-sm bg-[#1C1916] border border-[#6F4E37] text-[#DCC7A1] flex items-center justify-center font-serif">
                  ₹
                </div>
                <div>
                  <h3 className="font-serif text-lg text-[#F8F4EE] flex items-center gap-2">
                    <span>{selectedTx.order_number}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-sm font-mono bg-[#1C1916] text-[#DCC7A1] border border-[#3B3027]">
                      {selectedTx.status}
                    </span>
                  </h3>
                  <div className="text-[11px] font-mono text-[#B9AD9D]">ID: {selectedTx.id}</div>
                </div>
              </div>

              <button
                onClick={() => setSelectedTx(null)}
                className="p-2 text-[#B9AD9D] hover:text-[#F8F4EE] rounded-sm hover:bg-[#1C1916] transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-sm bg-[#11100E] border border-[#3B3027]">
                  <div className="text-[10px] text-[#B9AD9D] uppercase">Gross Amount</div>
                  <div className="text-base font-serif text-[#F8F4EE] mt-1">
                    {formatINR(selectedTx.amount)}
                  </div>
                </div>
                <div className="p-3 rounded-sm bg-[#11100E] border border-[#3B3027]">
                  <div className="text-[10px] text-[#B9AD9D] uppercase">Settlement State</div>
                  <div className="text-xs font-mono text-[#DCC7A1] mt-1.5 truncate">
                    {selectedTx.settlement_state}
                  </div>
                </div>
                <div className="p-3 rounded-sm bg-[#11100E] border border-[#3B3027]">
                  <div className="text-[10px] text-[#B9AD9D] uppercase">Provider / Method</div>
                  <div className="text-xs font-medium text-[#F8F4EE] mt-1.5">{selectedTx.provider}</div>
                </div>
                <div className="p-3 rounded-sm bg-[#11100E] border border-[#3B3027]">
                  <div className="text-[10px] text-[#B9AD9D] uppercase">UTR Number</div>
                  <div className="text-xs font-mono text-[#DCC7A1] mt-1.5 truncate">
                    {selectedTx.utr_number || selectedTx.settlement_reference || 'N/A'}
                  </div>
                </div>
              </div>

              <div className="space-y-3 p-4 rounded-sm bg-[#11100E] border border-[#3B3027]">
                <h4 className="font-medium text-[#DCC7A1] text-xs flex items-center justify-between uppercase tracking-wider">
                  <span>Order Items &amp; Customer Information</span>
                  <span className="font-mono text-[#B9AD9D] font-normal">
                    {selectedTx.order_details?.items?.length || 0} items
                  </span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[#B9AD9D] pb-2 border-b border-[#3B3027]">
                  <div>
                    <span>Customer:</span>{' '}
                    <span className="font-medium text-[#F8F4EE]">{selectedTx.customer_name}</span>
                  </div>
                  <div>
                    <span>Email:</span>{' '}
                    <span className="font-mono text-[#F8F4EE]">{selectedTx.customer_email}</span>
                  </div>
                  {selectedTx.order_details?.shipping_address && (
                    <div className="sm:col-span-2 text-[#B9AD9D] text-[11px]">
                      <span>Delivery Address:</span>{' '}
                      {selectedTx.order_details.shipping_address.city},{' '}
                      {selectedTx.order_details.shipping_address.state} -{' '}
                      {selectedTx.order_details.shipping_address.postal_code}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 pt-1">
                  {selectedTx.order_details?.items?.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between py-1.5 px-2.5 rounded-sm bg-[#1C1916] border border-[#3B3027]"
                    >
                      <div className="truncate max-w-[280px]">
                        <span className="font-medium text-[#F8F4EE]">{item.product_title}</span>
                        <span className="text-[#B9AD9D] text-[11px]"> x{item.quantity}</span>
                      </div>
                      <div className="font-mono font-medium text-[#DCC7A1]">
                        {formatINR(item.total_price)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-medium text-[#DCC7A1] text-xs uppercase tracking-wider">
                  Payment Lifecycle &amp; Verification History
                </h4>

                <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-px before:bg-[#3B3027]">
                  {selectedTx.lifecycle_events && selectedTx.lifecycle_events.length > 0 ? (
                    selectedTx.lifecycle_events.map((event) => (
                      <div key={event.id} className="relative">
                        <div className="absolute -left-[22px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#DCC7A1] border border-[#11100E]" />
                        <div className="p-3 rounded-sm bg-[#11100E] border border-[#3B3027] space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-medium text-[#F8F4EE] text-[11px]">
                              {event.action}
                            </span>
                            <span className="text-[10px] text-[#B9AD9D] font-mono">
                              {new Date(event.timestamp).toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#B9AD9D]">
                            {event.notes || `Transitioned to ${event.to_status}`}
                          </div>
                          <div className="text-[10px] text-[#DCC7A1]/80 font-mono">
                            Actor: {event.actor}
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-[#B9AD9D] text-xs py-2">No lifecycle events recorded yet.</div>
                  )}
                </div>
              </div>

              {selectedTx.webhook_deliveries && selectedTx.webhook_deliveries.length > 0 && (
                <div className="space-y-3">
                  <h4 className="font-medium text-[#DCC7A1] text-xs uppercase tracking-wider">
                    Associated Webhook Deliveries ({selectedTx.webhook_deliveries.length})
                  </h4>
                  <div className="space-y-2">
                    {selectedTx.webhook_deliveries.map((wh) => (
                      <div key={wh.id} className="p-3 rounded-sm bg-[#11100E] border border-[#3B3027] space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[#DCC7A1] font-medium">{wh.event}</span>
                          <span
                            className={`px-2 py-0.5 rounded-sm text-[10px] font-mono border ${
                              wh.signature_verified
                                ? 'bg-[#DCC7A1]/15 text-[#DCC7A1] border-[#DCC7A1]/40'
                                : 'bg-[#6F4E37]/25 text-[#E7D5B5] border-[#6F4E37]'
                            }`}
                          >
                            {wh.signature_verified ? 'HMAC Verified' : 'Invalid Signature'}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#B9AD9D] font-mono">
                          Delivery ID: {wh.delivery_id}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 border-t border-[#3B3027] bg-[#11100E] flex items-center justify-end">
              <LuxuryButton variant="subtle" size="sm" onClick={() => setSelectedTx(null)}>
                Close Details
              </LuxuryButton>
            </div>
          </TextureCard>
        </div>
      )}
    </div>
  );
};
