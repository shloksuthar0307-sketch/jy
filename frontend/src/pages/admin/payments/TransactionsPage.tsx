import React, { useEffect, useState } from 'react';
import { paymentAdminApi, downloadCsvExport } from '../../../services/paymentAdminApi';
import { PaymentTransaction, PaymentTransactionDetail } from '../../../types/paymentAdmin';
import {
  Search,
  Filter,
  Download,
  Calendar,
  Layers,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  RotateCcw,
  X,
  FileSpreadsheet,
  FileText,
  User,
  ShieldAlert,
  ArrowRight
} from 'lucide-react';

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

  // Filters
  const [search, setSearch] = useState('');
  const [provider, setProvider] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [settlementFilter, setSettlementFilter] = useState('');
  const [sortBy, setSortBy] = useState('-created_at');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Selected Transaction for Detail Modal
  const [selectedTx, setSelectedTx] = useState<PaymentTransactionDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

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
    } catch (err) {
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
      {/* Header & Export controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Payment Transactions</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Complete transaction ledger across UPI Sovereign Gateway and Cash on Delivery.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => handleExport('csv')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors"
          >
            <Download size={14} />
            <span>Export CSV / Excel</span>
          </button>
        </div>
      </div>

      {/* Advanced Filter Toolbar */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
        <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {/* Search box */}
          <div className="relative md:col-span-2">
            <Search size={15} className="absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search by Transaction ID, Order #, Customer, UTR..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-200 placeholder-slate-500 text-xs focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Provider Filter */}
          <div>
            <select
              value={provider}
              onChange={(e) => {
                setProvider(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 text-xs focus:outline-none focus:border-emerald-500"
            >
              <option value="">All Providers</option>
              <option value="YOUPI_UPI">YouPI UPI Sovereign</option>
              <option value="COD">Cash on Delivery (COD)</option>
              <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
            </select>
          </div>

          {/* Status Filter */}
          <div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 text-xs focus:outline-none focus:border-emerald-500"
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
          </div>
        </form>

        {/* Secondary filters row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            {/* Settlement filter */}
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400 text-[11px]">Settlement:</span>
              <select
                value={settlementFilter}
                onChange={(e) => {
                  setSettlementFilter(e.target.value);
                  setPage(1);
                }}
                className="bg-slate-950 border border-slate-800 text-slate-300 px-2 py-1 rounded text-xs focus:outline-none"
              >
                <option value="">All States</option>
                <option value="RECONCILED">RECONCILED</option>
                <option value="UNSETTLED">UNSETTLED</option>
                <option value="NOT_RECONCILED">NOT_RECONCILED</option>
                <option value="TAMPERING_DETECTED">TAMPERING_DETECTED</option>
                <option value="MANUAL_REVIEW">MANUAL_REVIEW</option>
              </select>
            </div>

            {/* Date range */}
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400 text-[11px]">Date:</span>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="bg-slate-950 border border-slate-800 text-slate-300 px-2 py-1 rounded text-xs"
              />
              <span className="text-slate-500">to</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="bg-slate-950 border border-slate-800 text-slate-300 px-2 py-1 rounded text-xs"
              />
            </div>

            {/* Sort by */}
            <div className="flex items-center gap-1.5">
              <ArrowUpDown size={13} className="text-slate-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-slate-950 border border-slate-800 text-slate-300 px-2 py-1 rounded text-xs focus:outline-none"
              >
                <option value="-created_at">Date: Newest First</option>
                <option value="created_at">Date: Oldest First</option>
                <option value="-amount">Amount: High to Low</option>
                <option value="amount">Amount: Low to High</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleSearchSubmit}
              className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium transition-colors"
            >
              Apply Filter
            </button>
            <button
              onClick={handleResetFilters}
              className="px-2 py-1 text-slate-400 hover:text-slate-200 transition-colors"
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Transactions Data Table */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 font-semibold tracking-wider uppercase text-[11px]">
                <th className="py-3 px-4">Transaction / Order</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Provider</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Settlement State</th>
                <th className="py-3 px-4">UTR / Bank Ref</th>
                <th className="py-3 px-4">Created Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
                      <span>Loading transactions...</span>
                    </div>
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500">
                    No transactions match the selected filters.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-slate-800/40 transition-colors cursor-pointer group"
                    onClick={() => handleOpenDetail(tx.id)}
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-100 group-hover:text-emerald-400 transition-colors">
                        {tx.order_number}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 truncate max-w-[120px]">
                        {tx.gateway_payment_id || tx.id}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="text-slate-200 font-medium truncate max-w-[150px]">
                        {tx.customer_name}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate max-w-[150px]">
                        {tx.customer_email}
                      </div>
                    </td>

                    <td className="py-3 px-4 font-mono font-semibold text-slate-100 whitespace-nowrap">
                      {formatINR(tx.amount)}
                    </td>

                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700">
                        {tx.provider}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-medium ${
                          tx.status === 'SUCCESS'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : tx.status === 'FAILED'
                            ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                            : tx.status === 'OBSERVED_SUCCESS'
                            ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                            : tx.status === 'REFUNDED'
                            ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                            : 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                        }`}
                      >
                        {tx.status}
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                          tx.settlement_state === 'RECONCILED'
                            ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-600/30'
                            : tx.settlement_state === 'TAMPERING_DETECTED'
                            ? 'bg-rose-950/60 text-rose-300 border border-rose-600/30 font-bold'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {tx.settlement_state}
                      </span>
                    </td>

                    <td className="py-3 px-4 font-mono text-[11px] text-slate-300">
                      {tx.utr_number || tx.settlement_reference || (
                        <span className="text-slate-600">—</span>
                      )}
                    </td>

                    <td className="py-3 px-4 text-slate-400 text-[11px] whitespace-nowrap">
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
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors"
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
        <div className="p-4 border-t border-slate-800 bg-slate-950/40 flex items-center justify-between text-xs text-slate-400">
          <div>
            Showing <span className="text-slate-200 font-semibold">{transactions.length}</span> of{' '}
            <span className="text-slate-200 font-semibold">{totalCount}</span> transactions
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              <span>Per page:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="bg-slate-900 border border-slate-800 rounded px-1.5 py-0.5 text-slate-300"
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
                className="p-1.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="px-2">
                Page {page} of {totalPages || 1}
              </span>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
                className="p-1.5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Transaction Detail Slide-Over / Modal */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/70 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full sm:max-w-2xl h-full sm:h-auto sm:max-h-[92vh] bg-slate-900 border border-slate-800 rounded-none sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-200">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                  ₹
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <span>{selectedTx.order_number}</span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded font-mono ${
                        selectedTx.status === 'SUCCESS'
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/30'
                      }`}
                    >
                      {selectedTx.status}
                    </span>
                  </h3>
                  <div className="text-[11px] font-mono text-slate-400">
                    ID: {selectedTx.id}
                  </div>
                </div>
              </div>

              <button
                onClick={() => setSelectedTx(null)}
                className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 text-xs">
              {/* Financial Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[10px] text-slate-400 uppercase">Gross Amount</div>
                  <div className="text-base font-bold text-white mt-1 font-mono">
                    {formatINR(selectedTx.amount)}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[10px] text-slate-400 uppercase">Settlement State</div>
                  <div className="text-sm font-bold text-emerald-400 mt-1 font-mono truncate">
                    {selectedTx.settlement_state}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[10px] text-slate-400 uppercase">Provider / Method</div>
                  <div className="text-sm font-semibold text-slate-200 mt-1">
                    {selectedTx.provider}
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-[10px] text-slate-400 uppercase">UTR Number</div>
                  <div className="text-xs font-mono font-semibold text-slate-300 mt-1 truncate">
                    {selectedTx.utr_number || selectedTx.settlement_reference || 'N/A'}
                  </div>
                </div>
              </div>

              {/* Order Breakdown */}
              <div className="space-y-3 p-4 rounded-xl bg-slate-950/70 border border-slate-800">
                <h4 className="font-semibold text-slate-200 text-xs flex items-center justify-between">
                  <span>Order Items & Customer Information</span>
                  <span className="font-mono text-slate-400 font-normal">
                    {selectedTx.order_details?.items?.length || 0} items
                  </span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-300 pb-2 border-b border-slate-800/80">
                  <div>
                    <span className="text-slate-500">Customer:</span>{' '}
                    <span className="font-medium text-slate-200">{selectedTx.customer_name}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Email:</span>{' '}
                    <span className="font-mono text-slate-300">{selectedTx.customer_email}</span>
                  </div>
                  {selectedTx.order_details?.shipping_address && (
                    <div className="sm:col-span-2 text-slate-400 text-[11px]">
                      <span className="text-slate-500">Delivery Address:</span>{' '}
                      {selectedTx.order_details.shipping_address.city},{' '}
                      {selectedTx.order_details.shipping_address.state} -{' '}
                      {selectedTx.order_details.shipping_address.postal_code}
                    </div>
                  )}
                </div>

                {/* Line items list */}
                <div className="space-y-1.5 pt-1">
                  {selectedTx.order_details?.items?.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between py-1 px-2 rounded bg-slate-900 border border-slate-800/60"
                    >
                      <div className="truncate max-w-[280px]">
                        <span className="font-medium text-slate-200">{item.product_title}</span>
                        <span className="text-slate-500 text-[11px]"> x{item.quantity}</span>
                      </div>
                      <div className="font-mono font-medium text-slate-300">
                        {formatINR(item.total_price)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Lifecycle Audit Events Timeline */}
              <div className="space-y-3">
                <h4 className="font-semibold text-slate-200 text-xs tracking-wide">
                  Payment Lifecycle & Verification History
                </h4>

                <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-800">
                  {selectedTx.lifecycle_events && selectedTx.lifecycle_events.length > 0 ? (
                    selectedTx.lifecycle_events.map((event) => (
                      <div key={event.id} className="relative group">
                        <div className="absolute -left-[23px] top-1 w-3 h-3 rounded-full bg-emerald-500 border-2 border-slate-900" />
                        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-slate-200 text-[11px]">
                              {event.action}
                            </span>
                            <span className="text-[10px] text-slate-500 font-mono">
                              {new Date(event.timestamp).toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {event.notes || `Transitioned to ${event.to_status}`}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            Actor: {event.actor}
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-slate-500 text-xs py-2">No lifecycle events recorded yet.</div>
                  )}
                </div>
              </div>

              {/* Webhook Deliveries matching this order */}
              {selectedTx.webhook_deliveries && selectedTx.webhook_deliveries.length > 0 && (
                <div className="space-y-3">
                  <h4 className="font-semibold text-slate-200 text-xs tracking-wide">
                    Associated Webhook Deliveries ({selectedTx.webhook_deliveries.length})
                  </h4>
                  <div className="space-y-2">
                    {selectedTx.webhook_deliveries.map((wh) => (
                      <div key={wh.id} className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-emerald-400 font-bold">{wh.event}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                              wh.signature_verified ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {wh.signature_verified ? 'HMAC Verified' : 'Invalid Signature'}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">Delivery ID: {wh.delivery_id}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-800 bg-slate-950 flex items-center justify-end">
              <button
                onClick={() => setSelectedTx(null)}
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium transition-colors"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
